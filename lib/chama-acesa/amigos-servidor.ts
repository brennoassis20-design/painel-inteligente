// Lado do servidor dos amigos e do feed: tudo pela chave de serviço, sempre conferindo o usuário logado. Nunca devolve e-mail de ninguém.
import { findAuthAccount, supabaseRest } from "@/lib/panel-server";
import { MAIN_AREA_ID } from "@/lib/membros";
import { pushParaUsuarios } from "@/lib/membros-avisos";
import {
  TAMANHO_FEED, buscasRestantes, decidirPushReacao, eventoPlano, eventoVersos, filtrarFeedGlobal, nomeCurto, podeReagirGlobal, podeSeguir, podeVerComentario, podeVerFeedDe, podeVerPerfilCompleto, relacaoCom, textoDoFeed, textoPushAmizade, textoPushComentario,
  type Comentario, type EventoFeed, type ItemFeed, type ListaAmigos, type PaginaFeed, type PerfilAmigo, type PessoaAmigo, type Reator, type Relacoes, type ResultadoBusca, type TipoReacao,
} from "./amigos";
import { ehAvatar3, normalizarAvatar3 } from "./avatar3d";
import { MOTIVOS_DENUNCIA, diaSP, type MotivoDenuncia } from "./chat-regra";
import { DECISOES, DENUNCIAS_PARA_ESCONDER, FRASE_LIVRE, LIMITE_LIVRES_POR_DIA, validarComentario, type DecisaoDenuncia, type DenunciaFila } from "./comentario-livre";
import { podeUsarFrase, textoDaFrase } from "./frases";
import { MARCOS_VERSOS } from "./versos-lidos";

const enc = encodeURIComponent;
const UUID = /^[0-9a-f-]{36}$/i;

interface LinhaPerfil { user_id: string; codigo: string | null; nome: string | null; nome_exibicao: string | null; foto_url: string | null; mostrar_no_ranking: boolean | null; chama_atual: number | null; maior_chama: number | null; dias_feitos: number | null; medalhas: string[] | null; ultima_data?: string | null; avatar?: unknown }
const CAMPOS = "user_id,codigo,nome,nome_exibicao,foto_url,mostrar_no_ranking,chama_atual,maior_chama,dias_feitos,medalhas,ultima_data,avatar:extras->avatar";

const nomeDe = (p: LinhaPerfil | undefined) => nomeCurto(p?.nome_exibicao || p?.nome);
const mostra = (p: LinhaPerfil | undefined) => p?.mostrar_no_ranking !== false;

export async function perfisPorIds(ids: string[], areaId: number): Promise<Map<string, LinhaPerfil>> {
  const lim = [...new Set(ids)].filter((i) => UUID.test(i)).slice(0, 300);
  const mapa = new Map<string, LinhaPerfil>();
  if (!lim.length) return mapa;
  const l = await supabaseRest<LinhaPerfil[]>(`/chama_perfil?area_id=eq.${areaId}&user_id=in.(${lim.join(",")})&select=${CAMPOS}`);
  for (const p of l) mapa.set(p.user_id, p);
  return mapa;
}

export async function perfilPorCodigo(codigo: string, areaId: number): Promise<LinhaPerfil | null> {
  const l = await supabaseRest<LinhaPerfil[]>(`/chama_perfil?area_id=eq.${areaId}&codigo=eq.${enc(codigo)}&select=${CAMPOS}&limit=1`);
  return l[0] ?? null;
}

/** Relações da pessoa: quem ela segue, quem a segue, bloqueios nas duas direções. */
export async function carregarRelacoes(eu: string): Promise<Relacoes> {
  const [seg, segue, bl, blPor] = await Promise.all([
    supabaseRest<{ seguido: string }[]>(`/chama_seguindo?seguidor=eq.${eu}&select=seguido&limit=2000`),
    supabaseRest<{ seguidor: string }[]>(`/chama_seguindo?seguido=eq.${eu}&select=seguidor&limit=2000`),
    supabaseRest<{ bloqueado: string }[]>(`/chama_bloqueios?quem=eq.${eu}&select=bloqueado&limit=2000`),
    supabaseRest<{ quem: string }[]>(`/chama_bloqueios?bloqueado=eq.${eu}&select=quem&limit=2000`),
  ]);
  return { seguindo: new Set(seg.map((x) => x.seguido)), seguidores: new Set(segue.map((x) => x.seguidor)), bloqueei: new Set(bl.map((x) => x.bloqueado)), bloqueadoPor: new Set(blPor.map((x) => x.quem)) };
}

function pessoa(eu: string, p: LinhaPerfil, r: Relacoes): PessoaAmigo {
  return { codigo: p.codigo ?? "", nome: nomeDe(p), foto: p.foto_url ?? null, chama: p.chama_atual ?? 0, relacao: relacaoCom(eu, p.user_id, r), acendeuHoje: p.ultima_data === diaSP(Date.now()) };
}

// ---------------------------------------------------------------- busca

/** Procura por código ou e-mail exato. Conta a busca no limite de 30/hora. Bloqueado (nas duas direções) e a própria pessoa não aparecem. */
export async function buscar(eu: string, areaId: number, busca: { tipo: "codigo" | "email"; valor: string }): Promise<ResultadoBusca> {
  const agora = Date.now();
  const antes = await supabaseRest<{ criado: string }[]>(`/chama_buscas?user_id=eq.${eu}&criado=gte.${enc(new Date(agora - 3600_000).toISOString())}&select=criado&limit=100`);
  const restantes = buscasRestantes(antes.map((b) => Date.parse(b.criado)), agora);
  if (restantes <= 0) throw new Error("Muitas buscas seguidas. Tente de novo daqui a pouco.");
  await supabaseRest(`/chama_buscas`, { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ user_id: eu }) });
  // Faxina: busca com mais de 1 dia não serve para nada.
  void supabaseRest(`/chama_buscas?user_id=eq.${eu}&criado=lt.${enc(new Date(agora - 86400_000).toISOString())}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }).catch(() => undefined);

  let alvo: LinhaPerfil | null = null;
  if (busca.tipo === "codigo") alvo = await perfilPorCodigo(busca.valor, areaId);
  else {
    const conta = await findAuthAccount(busca.valor).catch(() => null);
    if (conta?.id) alvo = (await perfisPorIds([conta.id], areaId)).get(conta.id) ?? null;
  }
  const depois = restantes - 1;
  if (!alvo || alvo.user_id === eu) return { pessoa: null, restantes: depois };
  const r = await carregarRelacoes(eu);
  if (relacaoCom(eu, alvo.user_id, r) === "bloqueado") return { pessoa: null, restantes: depois };
  return { pessoa: pessoa(eu, alvo, r), restantes: depois };
}

// ---------------------------------------------------------------- listas e perfil

export async function listar(eu: string, areaId: number): Promise<ListaAmigos> {
  const r = await carregarRelacoes(eu);
  const ids = [...r.seguindo, ...r.seguidores].filter((i) => !r.bloqueei.has(i) && !r.bloqueadoPor.has(i));
  const perfis = await perfisPorIds(ids, areaId);
  const mk = (s: ReadonlySet<string>) => [...s].map((i) => perfis.get(i)).filter((p): p is LinhaPerfil => Boolean(p?.codigo) && !r.bloqueei.has(p!.user_id) && !r.bloqueadoPor.has(p!.user_id)).map((p) => pessoa(eu, p, r)).sort((a, b) => b.chama - a.chama);
  return { seguindo: mk(r.seguindo), seguidores: mk(r.seguidores) };
}

export async function perfilDe(eu: string, areaId: number, codigo: string): Promise<PerfilAmigo | null> {
  const p = await perfilPorCodigo(codigo, areaId);
  if (!p) return null;
  const r = await carregarRelacoes(eu);
  const rel = relacaoCom(eu, p.user_id, r);
  if (rel === "bloqueado") return null;
  const base = pessoa(eu, p, r);
  if (!podeVerPerfilCompleto(eu, p.user_id, mostra(p), r)) return { ...base, completo: false };
  return { ...base, completo: true, maiorChama: p.maior_chama ?? 0, diasFeitos: p.dias_feitos ?? 0, medalhas: p.medalhas ?? [] };
}

// ---------------------------------------------------------------- ações de seguir / bloquear

async function alvoPorCodigo(areaId: number, codigo: string) {
  const p = await perfilPorCodigo(codigo, areaId);
  if (!p) throw new Error("Não encontramos essa pessoa.");
  return p;
}

/** Adicionar amigo (pedido) ou aceitar (seguir de volta). Linha nova = avisa a outra pessoa por push. */
export async function seguir(eu: string, area: { id: number }, urlApp: string, codigo: string) {
  const p = await alvoPorCodigo(area.id, codigo);
  const r = await carregarRelacoes(eu);
  const ok = podeSeguir(eu, p.user_id, r);
  if (!ok.ok) throw new Error(ok.motivo === "limite" ? "Você já tem o máximo de amigos." : ok.motivo === "si-mesmo" ? "Esse é o seu próprio código." : "Não foi possível adicionar essa pessoa.");
  const novo = await supabaseRest<unknown[]>(`/chama_seguindo?on_conflict=seguidor,seguido`, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify({ seguidor: eu, seguido: p.user_id }) });
  const rel = relacaoCom(eu, p.user_id, { ...r, seguindo: new Set([...r.seguindo, p.user_id]) });
  if (Array.isArray(novo) && novo.length) await avisarAmizade(eu, p.user_id, area, urlApp, rel).catch((e) => console.error("chama-amizade-push", e instanceof Error ? e.message.slice(0, 200) : e));
  return rel;
}

async function avisarAmizade(eu: string, outro: string, area: { id: number }, urlApp: string, rel: ReturnType<typeof relacaoCom>) {
  const meu = (await perfisPorIds([eu], area.id)).get(eu);
  const msg = textoPushAmizade(nomeDe(meu), rel);
  if (!msg) return;
  const url = msg.tipo === "pedido" ? `${urlApp}/?app=1&pedidos=1` : `${urlApp}/?app=1&perfil=${meu?.codigo ?? ""}`;
  // Mesma tag por par: pedir/cancelar/pedir de novo substitui o aviso no celular em vez de empilhar.
  await pushParaUsuarios(area.id, [outro], { title: msg.titulo, body: msg.corpo, url, tag: `chama-amizade-${eu}-${outro}` });
}

/** Desfazer amizade: tira as duas direções (sem aviso). */
export async function desfazerAmizade(eu: string, areaId: number, codigo: string) {
  const p = await alvoPorCodigo(areaId, codigo);
  await Promise.all([
    supabaseRest(`/chama_seguindo?seguidor=eq.${eu}&seguido=eq.${p.user_id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }),
    supabaseRest(`/chama_seguindo?seguidor=eq.${p.user_id}&seguido=eq.${eu}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }),
  ]);
  return relacaoCom(eu, p.user_id, await carregarRelacoes(eu));
}

/** Pedidos de amizade esperando resposta (quem me segue e eu não sigo de volta, sem bloqueio). */
export async function contarPedidos(eu: string): Promise<number> {
  const r = await carregarRelacoes(eu);
  return [...r.seguidores].filter((x) => relacaoCom(eu, x, r) === "seguidor").length;
}

export async function deixarDeSeguir(eu: string, areaId: number, codigo: string) {
  const p = await alvoPorCodigo(areaId, codigo);
  await supabaseRest(`/chama_seguindo?seguidor=eq.${eu}&seguido=eq.${p.user_id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  const r = await carregarRelacoes(eu);
  return relacaoCom(eu, p.user_id, r);
}

export async function removerSeguidor(eu: string, areaId: number, codigo: string) {
  const p = await alvoPorCodigo(areaId, codigo);
  await supabaseRest(`/chama_seguindo?seguidor=eq.${p.user_id}&seguido=eq.${eu}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  const r = await carregarRelacoes(eu);
  return relacaoCom(eu, p.user_id, r);
}

export async function bloquear(eu: string, areaId: number, codigo: string) {
  const p = await alvoPorCodigo(areaId, codigo);
  if (p.user_id === eu) throw new Error("Esse é o seu próprio código.");
  await supabaseRest(`/chama_bloqueios?on_conflict=quem,bloqueado`, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify({ quem: eu, bloqueado: p.user_id }) });
  // Desfaz as duas direções.
  await Promise.all([
    supabaseRest(`/chama_seguindo?seguidor=eq.${eu}&seguido=eq.${p.user_id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }),
    supabaseRest(`/chama_seguindo?seguidor=eq.${p.user_id}&seguido=eq.${eu}`, { method: "DELETE", headers: { Prefer: "return=minimal" } }),
  ]);
  return "bloqueado" as const;
}

// ---------------------------------------------------------------- feed

/** Grava um evento do próprio usuário (idempotente pela chave). Erro aqui nunca derruba a ação principal. */
export async function registrarEventos(userId: string, eventos: EventoFeed[]) {
  if (!eventos.length) return;
  try {
    await supabaseRest(`/chama_feed?on_conflict=user_id,chave`, {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(eventos.map((e) => ({ user_id: userId, tipo: e.tipo, dados: e.dados, chave: e.chave }))),
    });
  } catch (e) {
    // Antes de aplicar a migração a tabela não existe: o app segue normal.
    console.error("chama-feed", e instanceof Error ? e.message.slice(0, 200) : e);
  }
}

export async function registrarPlano(userId: string, planoId: string, nome: string, concluido: boolean) {
  const e = eventoPlano(planoId, nome, concluido);
  if (e) await registrarEventos(userId, [e]);
}

export async function registrarMarcoVersos(userId: string, n: unknown) {
  const e = eventoVersos(n, MARCOS_VERSOS);
  if (!e) throw new Error("Marco inválido.");
  await registrarEventos(userId, [e]);
}

async function agregarReacoes(ids: string[], eu: string) {
  const cont = new Map<string, Record<TipoReacao, number>>();
  const minhas = new Map<string, TipoReacao[]>();
  if (!ids.length) return { cont, minhas };
  const l = await supabaseRest<{ feed_id: string; user_id: string; tipo: TipoReacao }[]>(`/chama_reacoes?feed_id=in.(${ids.join(",")})&select=feed_id,user_id,tipo&limit=5000`);
  for (const x of l) {
    const c = cont.get(x.feed_id) ?? { aquecer: 0, amem: 0 };
    c[x.tipo] += 1;
    cont.set(x.feed_id, c);
    if (x.user_id === eu) minhas.set(x.feed_id, [...(minhas.get(x.feed_id) ?? []), x.tipo]);
  }
  return { cont, minhas };
}

/** Feed: eventos de quem eu sigo (respeitando privacidade e bloqueio) + os meus, mais novos primeiro, 20 por página. `cursor` = data do último item. */
export async function feed(eu: string, areaId: number, cursor?: string | null): Promise<PaginaFeed> {
  const r = await carregarRelacoes(eu);
  const perfis = await perfisPorIds([eu, ...r.seguindo], areaId);
  const autores = [eu, ...[...r.seguindo].filter((i) => podeVerFeedDe(eu, i, mostra(perfis.get(i)), r) && perfis.has(i))].slice(0, 300);
  const filtroCursor = cursor && !Number.isNaN(Date.parse(cursor)) ? `&criado=lt.${enc(new Date(cursor).toISOString())}` : "";
  const linhas = await supabaseRest<{ id: string; user_id: string; tipo: string; dados: Record<string, unknown>; criado: string }[]>(
    `/chama_feed?user_id=in.(${autores.join(",")})${filtroCursor}&select=id,user_id,tipo,dados,criado&order=criado.desc&limit=${TAMANHO_FEED + 1}`,
  );
  const pagina = linhas.slice(0, TAMANHO_FEED);
  const itens = await montarItens(pagina, perfis, areaId, eu, r);
  return { itens, proximo: linhas.length > TAMANHO_FEED ? pagina[pagina.length - 1].criado : null };
}

type LinhaFeed = { id: string; user_id: string; tipo: string; dados: Record<string, unknown>; criado: string };

async function montarItens(pagina: LinhaFeed[], perfis: Map<string, LinhaPerfil>, areaId: number, eu: string, r: Relacoes): Promise<ItemFeed[]> {
  const [{ cont, minhas }, coment] = await Promise.all([agregarReacoes(pagina.map((x) => x.id), eu), agregarComentarios(pagina, areaId, eu, r)]);
  return pagina.map((x) => {
    const p = perfis.get(x.user_id);
    const voce = x.user_id === eu;
    const nome = voce ? "Você" : nomeDe(p);
    return {
      id: x.id, tipo: x.tipo, dados: x.dados ?? {}, criado: x.criado,
      quem: { codigo: p?.codigo ?? "", nome, foto: p?.foto_url ?? null, voce, avatar: ehAvatar3(p?.avatar) ? normalizarAvatar3(p?.avatar) : null },
      texto: textoDoFeed(nome, x.tipo, x.dados),
      reacoes: cont.get(x.id) ?? { aquecer: 0, amem: 0 },
      minhas: minhas.get(x.id) ?? [],
      comentarios: coment.get(x.id) ?? [],
      relacao: relacaoCom(eu, x.user_id, r),
    };
  });
}

const LOTE_GLOBAL = 60;
const VOLTAS_GLOBAL = 5;

/**
 * Feed global ("Todos"): as conquistas mais recentes de TODAS as pessoas da área, 20 por vez.
 * Fica de fora quem escondeu o nome do ranking (a não ser amigo mútuo) e qualquer bloqueio, nas duas direções.
 * Lê o banco em lotes e filtra aqui (a regra é a mesma de lib/chama-acesa/amigos.ts, testada).
 */
export async function feedGlobal(eu: string, areaId: number, cursor?: string | null): Promise<PaginaFeed> {
  const r = await carregarRelacoes(eu);
  const perfis = new Map<string, LinhaPerfil>();
  const aceitos: LinhaFeed[] = [];
  let ate = cursor && !Number.isNaN(Date.parse(cursor)) ? new Date(cursor).toISOString() : null;
  let esgotou = false;
  for (let volta = 0; volta < VOLTAS_GLOBAL && aceitos.length <= TAMANHO_FEED && !esgotou; volta += 1) {
    const filtro = ate ? `&criado=lt.${enc(ate)}` : "";
    const linhas = await supabaseRest<LinhaFeed[]>(`/chama_feed?select=id,user_id,tipo,dados,criado&order=criado.desc&limit=${LOTE_GLOBAL}${filtro}`);
    if (linhas.length < LOTE_GLOBAL) esgotou = true;
    if (!linhas.length) break;
    const faltam = linhas.map((l) => l.user_id).filter((id) => !perfis.has(id));
    for (const [id, p] of await perfisPorIds(faltam, areaId)) perfis.set(id, p);
    aceitos.push(...filtrarFeedGlobal(linhas, eu, (id) => (perfis.has(id) ? mostra(perfis.get(id)) : undefined), r));
    ate = linhas[linhas.length - 1].criado;
  }
  const pagina = aceitos.slice(0, TAMANHO_FEED);
  const itens = await montarItens(pagina, perfis, areaId, eu, r);
  const proximo = aceitos.length > TAMANHO_FEED ? pagina[pagina.length - 1].criado : esgotou ? null : ate;
  return { itens, proximo };
}

// ---------------------------------------------------------------- comentários prontos

type Conquista = { id: string; user_id: string };
type ConquistaComPush = Conquista & { ultimo_push: string | null };

type LinhaComentario = { feed_id: string; user_id: string; frase: string; texto: string | null; oculto: boolean };
const textoDoComentario = (x: { frase: string; texto: string | null }) => (x.frase === FRASE_LIVRE ? x.texto : textoDaFrase(x.frase));

/** Comentários de cada conquista, do mais antigo ao mais novo, só os que `eu` pode ver. Falha aqui não derruba o feed. */
async function agregarComentarios(conquistas: readonly Conquista[], areaId: number, eu: string, r: Relacoes): Promise<Map<string, Comentario[]>> {
  const out = new Map<string, Comentario[]>();
  if (!conquistas.length) return out;
  try {
    // Os mais novos primeiro: se passar do limite, o que falta são os antigos.
    const ids = conquistas.map((x) => x.id).join(",");
    const [l, minhasDenuncias] = await Promise.all([
      supabaseRest<LinhaComentario[]>(`/chama_comentarios?feed_id=in.(${ids})&select=feed_id,user_id,frase,texto,oculto&order=criado.desc&limit=1000`),
      supabaseRest<{ feed_id: string; alvo_user: string }[]>(`/chama_denuncias?quem=eq.${eu}&feed_id=in.(${ids})&select=feed_id,alvo_user&limit=200`),
    ]);
    const denunciei = new Set(minhasDenuncias.map((x) => `${x.feed_id}:${x.alvo_user}`));
    const dono = new Map(conquistas.map((x) => [x.id, x.user_id]));
    const perfis = await perfisPorIds(l.map((x) => x.user_id), areaId);
    for (const x of l.reverse()) {
      const p = perfis.get(x.user_id);
      const texto = textoDoComentario(x);
      if (!p || !texto || !podeVerComentario(eu, x.user_id, mostra(p), dono.get(x.feed_id) ?? "", r)) continue;
      const voce = x.user_id === eu;
      // Escondido por denúncias: só o autor ainda vê. Quem denunciou deixa de ver na hora.
      if (!voce && (x.oculto || (x.texto && denunciei.has(`${x.feed_id}:${x.user_id}`)))) continue;
      out.set(x.feed_id, [...(out.get(x.feed_id) ?? []), { codigo: p.codigo ?? "", nome: voce ? "Você" : nomeDe(p), foto: p.foto_url ?? null, texto, frase: x.frase, voce, ...(x.texto ? { livre: true } : {}), ...(x.oculto ? { emAnalise: true } : {}) }]);
    }
  } catch (e) {
    console.error("chama-comentarios", e instanceof Error ? e.message.slice(0, 200) : e);
  }
  return out;
}

async function conquistaPorId(feedId: string) {
  const ev = UUID.test(feedId) ? (await supabaseRest<(ConquistaComPush & { tipo: string })[]>(`/chama_feed?id=eq.${feedId}&select=id,user_id,tipo,ultimo_push&limit=1`))[0] : undefined;
  if (!ev) throw new Error("Conquista não encontrada.");
  return ev;
}

/** O que a pessoa manda: frase pronta (todos) ou texto próprio (só Premium, com as regras aceitas). */
export type EntradaComentario = { frase: string } | { texto: unknown; premium: boolean; aceito: boolean };

/** Comenta (ou troca o que já tinha: trocar não avisa de novo). Vale para tudo a que a pessoa pode reagir. */
export async function comentar(eu: string, area: { id: number }, urlApp: string, feedId: string, entrada: EntradaComentario) {
  const ev = await conquistaPorId(feedId);
  let novo = { frase: FRASE_LIVRE as string, texto: null as string | null };
  if ("frase" in entrada) {
    if (!podeUsarFrase(ev.tipo, entrada.frase)) throw new Error("Escolha uma das frases da lista.");
    novo = { frase: entrada.frase, texto: null };
  } else {
    if (!entrada.premium) throw new Error("Escrever o próprio comentário é do Premium. As frases prontas são de todos.");
    const v = validarComentario(entrada.texto);
    if (!v.ok) throw new Error(v.erro);
    novo.texto = v.texto;
  }
  const [r, perfis, ja] = await Promise.all([carregarRelacoes(eu), perfisPorIds([ev.user_id], area.id), supabaseRest<{ oculto: boolean }[]>(`/chama_comentarios?feed_id=eq.${ev.id}&user_id=eq.${eu}&select=oculto`)]);
  const dono = perfis.get(ev.user_id);
  if (!dono || !podeReagirGlobal(eu, ev.user_id, mostra(dono), r)) throw new Error("Você não pode comentar nesta conquista.");
  // Denunciado e esperando revisão: trocar ou apagar e refazer não pode escapar da análise.
  if (ja[0]?.oculto || (await denunciasAbertas(ev.id, eu)).length >= DENUNCIAS_PARA_ESCONDER) throw new Error("Seu comentário nesta conquista está em análise.");
  if (!("frase" in entrada)) await liberarEscrita(eu, entrada.aceito);
  await supabaseRest(`/chama_comentarios?on_conflict=feed_id,user_id`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ feed_id: ev.id, user_id: eu, ...novo, oculto: false, liberado: false }) });
  if (!ja.length) await avisarDono(ev, area, urlApp).catch((e) => console.error("chama-comentario-push", e instanceof Error ? e.message.slice(0, 200) : e));
  return (await agregarComentarios([ev], area.id, eu, r)).get(ev.id) ?? [];
}

/** Texto próprio: regras aceitas, escrita não suspensa e limite do dia. */
async function liberarEscrita(eu: string, aceito: boolean) {
  const [quem, hoje] = await Promise.all([
    supabaseRest<{ suspenso: boolean }[]>(`/chama_comentaristas?user_id=eq.${eu}&select=suspenso`),
    supabaseRest<unknown[]>(`/chama_comentarios?user_id=eq.${eu}&frase=eq.${FRASE_LIVRE}&criado=gte.${enc(new Date(Date.now() - 86400_000).toISOString())}&select=feed_id&limit=${LIMITE_LIVRES_POR_DIA}`),
  ]);
  if (quem[0]?.suspenso) throw new Error("A escrita livre está desativada na sua conta. As frases prontas continuam.");
  if (hoje.length >= LIMITE_LIVRES_POR_DIA) throw new Error("Você já escreveu bastante hoje. Use uma frase pronta ou volte amanhã.");
  if (quem.length) return;
  if (!aceito) throw new Error("Aceite as regras da Comunidade para comentar.");
  await supabaseRest(`/chama_comentaristas?on_conflict=user_id`, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify({ user_id: eu }) });
}

// ---------------------------------------------------------------- denúncias e revisão

const denunciasAbertas = (feedId: string, autor: string) => supabaseRest<{ quem: string }[]>(`/chama_denuncias?feed_id=eq.${feedId}&alvo_user=eq.${autor}&resolvido=is.null&select=quem&limit=50`);

async function gravarDenuncia(eu: string, alvo: string, motivo: unknown, extra: { feed_id?: string; texto?: string }) {
  if (!(MOTIVOS_DENUNCIA as readonly unknown[]).includes(motivo)) throw new Error("Escolha o motivo da denúncia.");
  const hoje = await supabaseRest<unknown[]>(`/chama_denuncias?quem=eq.${eu}&criado=gte.${enc(new Date(Date.now() - 86400_000).toISOString())}&select=id&limit=20`);
  if (hoje.length >= 20) throw new Error("Você já enviou muitas denúncias hoje.");
  await supabaseRest(`/chama_denuncias`, { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ quem: eu, alvo_user: alvo, motivo: motivo as MotivoDenuncia, ...extra }) });
}

/** Denuncia um comentário escrito. Some na hora para quem denunciou; com 2 pessoas, some para todos até a revisão. */
export async function denunciarComentario(eu: string, area: { id: number }, urlApp: string, feedId: string, codigo: string, motivo: unknown) {
  const [ev, alvo, r] = await Promise.all([conquistaPorId(feedId), alvoPorCodigo(area.id, codigo), carregarRelacoes(eu)]);
  const c = (await supabaseRest<(LinhaComentario & { liberado: boolean })[]>(`/chama_comentarios?feed_id=eq.${ev.id}&user_id=eq.${alvo.user_id}&select=frase,texto,oculto,liberado`))[0];
  if (alvo.user_id === eu || !c?.texto || !podeVerComentario(eu, alvo.user_id, mostra(alvo), ev.user_id, r)) throw new Error("Comentário não encontrado.");
  const antes = await denunciasAbertas(ev.id, alvo.user_id);
  if (!antes.some((x) => x.quem === eu)) {
    await gravarDenuncia(eu, alvo.user_id, motivo, { feed_id: ev.id, texto: c.texto });
    // Conta de novo depois de gravar: duas denúncias ao mesmo tempo também escondem.
    if (!c.liberado && new Set((await denunciasAbertas(ev.id, alvo.user_id)).map((x) => x.quem)).size >= DENUNCIAS_PARA_ESCONDER) {
      await supabaseRest(`/chama_comentarios?feed_id=eq.${ev.id}&user_id=eq.${alvo.user_id}&liberado=eq.false`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ oculto: true }) });
    }
    if (!antes.length) await avisarEquipe(area.id, urlApp);
  }
  return (await agregarComentarios([ev], area.id, eu, r)).get(ev.id) ?? [];
}

export async function denunciarPessoa(eu: string, area: { id: number }, urlApp: string, codigo: string, motivo: unknown) {
  const alvo = await alvoPorCodigo(area.id, codigo);
  if (alvo.user_id === eu) throw new Error("Não encontramos essa pessoa.");
  await gravarDenuncia(eu, alvo.user_id, motivo, {});
  await avisarEquipe(area.id, urlApp);
}

/** Push para os administradores da área que ligaram os avisos do app. Falhar aqui nunca derruba a denúncia. */
async function avisarEquipe(areaId: number, urlApp: string) {
  try {
    const adm = await supabaseRest<{ email: string }[]>(`/mp_admins?area_id=in.(${[...new Set([areaId, MAIN_AREA_ID])].join(",")})&select=email&limit=10`);
    const contas = await Promise.all([...new Set(adm.map((x) => x.email))].map((e) => findAuthAccount(e).catch(() => null)));
    const ids = contas.flatMap((c) => (c?.id ? [c.id] : []));
    if (ids.length) await pushParaUsuarios(areaId, ids, { title: "🛡️ Denúncia na Comunidade", body: "Abra a Comunidade para revisar.", url: `${urlApp}/?app=1&amigos=1`, tag: "chama-denuncia" });
  } catch (e) { console.error("chama-denuncia-aviso", e instanceof Error ? e.message.slice(0, 200) : e); }
}

type LinhaDenuncia = { id: string; alvo_user: string; conversa_id: string | null; feed_id: string | null; texto: string | null; motivo: string; criado: string };

/** Denúncias abertas, as de um mesmo comentário juntas. A rota só chama para administrador. */
export async function filaDenuncias(areaId: number): Promise<DenunciaFila[]> {
  const l = await supabaseRest<LinhaDenuncia[]>(`/chama_denuncias?resolvido=is.null&select=id,alvo_user,conversa_id,feed_id,texto,motivo,criado&order=criado.asc&limit=200`);
  const feeds = [...new Set(l.flatMap((x) => (x.feed_id ? [x.feed_id] : [])))];
  const [perfis, ocultos] = await Promise.all([
    perfisPorIds(l.map((x) => x.alvo_user), areaId),
    feeds.length ? supabaseRest<{ feed_id: string; user_id: string }[]>(`/chama_comentarios?feed_id=in.(${feeds.join(",")})&oculto=eq.true&select=feed_id,user_id`) : Promise.resolve([]),
  ]);
  const escondido = new Set(ocultos.map((x) => `${x.feed_id}:${x.user_id}`));
  const fila = new Map<string, DenunciaFila>();
  for (const x of l) {
    if (!perfis.has(x.alvo_user)) continue; // de outra área
    const chave = x.feed_id ? `${x.feed_id}:${x.alvo_user}` : x.id;
    const ja = fila.get(chave);
    if (ja) { ja.quantas++; if (!ja.motivos.includes(x.motivo)) ja.motivos.push(x.motivo); ja.texto = x.texto ?? ja.texto; continue; }
    fila.set(chave, { id: x.id, origem: x.texto ? "comentario" : x.conversa_id ? "batepapo" : "perfil", nome: nomeDe(perfis.get(x.alvo_user)), texto: x.texto, motivos: [x.motivo], quantas: 1, oculto: escondido.has(chave), criado: x.criado });
  }
  return [...fila.values()];
}

/** manter = volta a aparecer; apagar = some de vez; suspender = apaga e tira a escrita livre da pessoa. */
export async function revisarDenuncia(areaId: number, id: string, decisao: DecisaoDenuncia): Promise<DenunciaFila[]> {
  if (!DECISOES.includes(decisao)) throw new Error("Decisão inválida.");
  const d = UUID.test(id) ? (await supabaseRest<LinhaDenuncia[]>(`/chama_denuncias?id=eq.${id}&select=id,alvo_user,feed_id&limit=1`))[0] : undefined;
  if (!d || !(await perfisPorIds([d.alvo_user], areaId)).size) throw new Error("Denúncia não encontrada.");
  const min = { Prefer: "return=minimal" };
  if (d.feed_id) {
    const onde = `/chama_comentarios?feed_id=eq.${d.feed_id}&user_id=eq.${d.alvo_user}&frase=eq.${FRASE_LIVRE}`;
    if (decisao === "manter") await supabaseRest(onde, { method: "PATCH", headers: min, body: JSON.stringify({ oculto: false, liberado: true }) });
    else await supabaseRest(onde, { method: "DELETE", headers: min });
  }
  if (decisao === "suspender") await supabaseRest(`/chama_comentaristas?on_conflict=user_id`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ user_id: d.alvo_user, suspenso: true }) });
  await supabaseRest(`/chama_denuncias?${d.feed_id ? `feed_id=eq.${d.feed_id}&alvo_user=eq.${d.alvo_user}&resolvido=is.null` : `id=eq.${d.id}`}`, { method: "PATCH", headers: min, body: JSON.stringify({ resolvido: new Date().toISOString() }) });
  return filaDenuncias(areaId);
}

/** Apaga o meu comentário; com `codigo`, o de outra pessoa (só o dono da conquista). */
export async function apagarComentario(eu: string, areaId: number, feedId: string, codigo: string | null) {
  const ev = await conquistaPorId(feedId);
  let autor = eu;
  if (codigo) {
    autor = (await alvoPorCodigo(areaId, codigo)).user_id;
    if (autor !== eu && ev.user_id !== eu) throw new Error("Você só pode apagar comentários das suas conquistas.");
  }
  await supabaseRest(`/chama_comentarios?feed_id=eq.${ev.id}&user_id=eq.${autor}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  return (await agregarComentarios([ev], areaId, eu, await carregarRelacoes(eu))).get(ev.id) ?? [];
}

// ---------------------------------------------------------------- reações e push

/** Reage (ou desfaz, se já reagiu com o mesmo tipo). Dono recebe push, no máximo 1 a cada 30 min por evento. */
export async function reagir(eu: string, area: { id: number; slug?: string }, urlApp: string, feedId: string, tipo: TipoReacao) {
  if (!UUID.test(feedId)) throw new Error("Conquista não encontrada.");
  const ev = (await supabaseRest<{ id: string; user_id: string; ultimo_push: string | null }[]>(`/chama_feed?id=eq.${feedId}&select=id,user_id,ultimo_push&limit=1`))[0];
  if (!ev) throw new Error("Conquista não encontrada.");
  const r = await carregarRelacoes(eu);
  const dono = (await perfisPorIds([ev.user_id], area.id)).get(ev.user_id);
  if (!dono || !podeReagirGlobal(eu, ev.user_id, mostra(dono), r)) throw new Error("Você não pode reagir a esta conquista.");

  const ja = await supabaseRest<{ tipo: string }[]>(`/chama_reacoes?feed_id=eq.${feedId}&user_id=eq.${eu}&tipo=eq.${tipo}&select=tipo`);
  if (ja.length) {
    await supabaseRest(`/chama_reacoes?feed_id=eq.${feedId}&user_id=eq.${eu}&tipo=eq.${tipo}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
  } else {
    await supabaseRest(`/chama_reacoes?on_conflict=feed_id,user_id,tipo`, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify({ feed_id: feedId, user_id: eu, tipo }) });
    await avisarDono(ev, area, urlApp).catch((e) => console.error("chama-reacao-push", e instanceof Error ? e.message.slice(0, 200) : e));
  }
  const { cont, minhas } = await agregarReacoes([feedId], eu);
  return { reacoes: cont.get(feedId) ?? { aquecer: 0, amem: 0 }, minhas: minhas.get(feedId) ?? [] };
}

/** Avisa o dono da conquista: reações e comentários dividem o mesmo limite (1 aviso a cada 30 min por conquista). */
async function avisarDono(ev: ConquistaComPush, area: { id: number }, urlApp: string) {
  const agora = Date.now();
  if (!decidirPushReacao(ev.ultimo_push, agora)) return;
  // Reserva o envio primeiro (só uma chamada ganha a corrida): PATCH condicionado ao valor que lemos.
  const marca = ev.ultimo_push ? `ultimo_push=eq.${enc(ev.ultimo_push)}` : "ultimo_push=is.null";
  const r = await supabaseRest<{ id: string }[]>(`/chama_feed?id=eq.${ev.id}&${marca}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ ultimo_push: new Date(agora).toISOString() }) });
  if (!Array.isArray(r) || !r.length) return;
  // Quem reagiu ou comentou desde o último aviso (ou todos, se foi o primeiro).
  const desde = ev.ultimo_push ? `&criado=gt.${enc(ev.ultimo_push)}` : "";
  const [reacoes, coment] = await Promise.all([
    supabaseRest<{ user_id: string; tipo: TipoReacao }[]>(`/chama_reacoes?feed_id=eq.${ev.id}${desde}&select=user_id,tipo&order=criado.asc&limit=200`),
    supabaseRest<{ user_id: string; frase: string; texto: string | null }[]>(`/chama_comentarios?feed_id=eq.${ev.id}${desde}&oculto=eq.false&select=user_id,frase,texto&order=criado.asc&limit=200`).catch(() => []),
  ]);
  const perfis = await perfisPorIds([...reacoes, ...coment].map((x) => x.user_id), area.id);
  const reatores: Reator[] = reacoes.map((x) => ({ nome: nomeDe(perfis.get(x.user_id)), tipo: x.tipo }));
  const msg = textoPushComentario(coment.map((x) => ({ nome: nomeDe(perfis.get(x.user_id)), texto: textoDoComentario(x) ?? "comentou sua conquista" })), reatores);
  if (!msg) return;
  await pushParaUsuarios(area.id, [ev.user_id], { title: msg.titulo, body: msg.corpo, url: `${urlApp}/?app=1&amigos=1`, tag: `chama-reacao-${ev.id}` });
}
