// Lado do servidor do chat 1 a 1: tudo pela chave de serviço, sempre conferindo o usuário logado, a amizade mútua e o bloqueio.
// Nunca devolve e-mail nem id de outra pessoa (só o código público da conta).
import { supabaseRest } from "@/lib/panel-server";
import { pushParaUsuarios } from "@/lib/membros-avisos";
import { carregarRelacoes, perfilPorCodigo, perfisPorIds } from "./amigos-servidor";
import { nomeCurto, relacaoCom } from "./amigos";
import {
  MENSAGEM_SEM_CHAT, MOTIVOS_DENUNCIA, REGRA_CHAT, checarLimiteEnvio, decidirPushChat, parOrdenado, podeConversar, podeEnviarPorPremium, podeIniciarConversa, previaTexto, situacaoLimite, textoPushChat, validarTexto,
  type MotivoDenuncia,
} from "./chat-regra";
import { MAX_BASE64, checarLimiteMidia, caminhoMidia, podeEnviarMidia, previaMidia, textoPushMidia, caminhoDenuncia, validarMidia, type TipoMidia } from "./chat-midia";
import { apagarArquivos, assinar, copiarArquivo, enviarArquivo } from "./chat-storage";
import { inicioDiaSP } from "./chat-regra";
import { contarNaoLidas, conversaExcluida, corteExclusao, ordenarConversas, totalNaoLidas, type ConversaResumo, type ListaConversas, type MensagemChat, type PaginaMensagens, type PessoaChat } from "./chat";

const enc = encodeURIComponent;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGINA = 40;

interface Conversa { id: string; user_a: string; user_b: string; criada_por: string; criada_premium: boolean; criado: string; ultima_msg: string | null; ultima_em: string | null; ultima_autor: string | null; push_a: string | null; push_b: string | null }
interface Linha { id: string; conversa_id: string; autor: string; texto: string; criado: string; apagada: boolean; tipo?: string | null; midia_path?: string | null; midia_mime?: string | null; duracao_s?: number | null; largura?: number | null; altura?: number | null; expirada?: boolean | null }
const CAMPOS_CONV = "id,user_a,user_b,criada_por,criada_premium,criado,ultima_msg,ultima_em,ultima_autor,push_a,push_b";
const CAMPOS_MSG = "id,conversa_id,autor,texto,criado,apagada,tipo,midia_path,midia_mime,duracao_s,largura,altura,expirada";

export interface Quem { id: string; premium: boolean }
type AreaChat = { id: number; slug?: string };

const tipoDe = (l: Linha): "texto" | "foto" | "audio" => (l.tipo === "foto" || l.tipo === "audio" ? l.tipo : "texto");
/** `urls` = URLs assinadas dos caminhos desta página (ver assinarPagina). Mensagem apagada ou expirada nunca leva URL. */
const aMsg = (l: Linha, eu: string, urls?: Map<string, string>): MensagemChat => {
  const tipo = tipoDe(l);
  const base: MensagemChat = { id: l.id, minha: l.autor === eu, texto: l.apagada ? "" : l.texto, criado: l.criado, apagada: l.apagada };
  if (tipo === "texto") return base;
  const url = !l.apagada && l.midia_path ? urls?.get(l.midia_path) : undefined;
  return { ...base, tipo, ...(l.expirada ? { expirada: true } : {}), ...(url ? { midia: { tipo, url, mime: l.midia_mime ?? "", duracao: l.duracao_s ?? null, largura: l.largura ?? null, altura: l.altura ?? null } } : {}) };
};
const assinarPagina = (ls: Linha[]) => assinar([...new Set(ls.filter((l) => !l.apagada && l.midia_path).map((l) => l.midia_path as string))]).catch(() => new Map<string, string>());
const pessoaDe = (p: { codigo: string | null; nome: string | null; nome_exibicao: string | null; foto_url: string | null }): PessoaChat => ({ codigo: p.codigo ?? "", nome: nomeCurto(p.nome_exibicao || p.nome), foto: p.foto_url ?? null });

async function conversaDoPar(x: string, y: string): Promise<Conversa | null> {
  const [a, b] = parOrdenado(x, y);
  return (await supabaseRest<Conversa[]>(`/chama_conversas?user_a=eq.${a}&user_b=eq.${b}&select=${CAMPOS_CONV}&limit=1`))[0] ?? null;
}

/** Instantes (ms) das minhas mensagens nas últimas 48 h (todas as conversas): base dos limites de envio. */
async function minhasEnviadas(eu: string): Promise<number[]> {
  const l = await supabaseRest<{ criado: string }[]>(`/chama_mensagens?autor=eq.${eu}&criado=gte.${enc(new Date(Date.now() - 48 * 3600_000).toISOString())}&select=criado&order=criado.desc&limit=600`);
  return l.map((x) => Date.parse(x.criado));
}

const ehGratis = (q: Quem) => REGRA_CHAT === "premium_inicia" && !q.premium;

/** A pessoa do código existe, é amiga mútua e não há bloqueio. Erro com mensagem amigável se não. */
async function exigirAmigo(eu: string, areaId: number, codigo: string) {
  const alvo = await perfilPorCodigo(codigo, areaId);
  if (!alvo) throw new Error("Não encontramos essa pessoa.");
  const r = await carregarRelacoes(eu);
  const ok = podeConversar(eu, alvo.user_id, r);
  if (!ok.ok) throw new Error(MENSAGEM_SEM_CHAT[ok.motivo]);
  return alvo;
}

const situacaoEnvio = (q: Quem, conv: Conversa | null) => ({ premium: q.premium, conversaExiste: Boolean(conv), criadaPorMim: conv?.criada_por === q.id, criadaPremium: conv?.criada_premium ?? false });
function situacaoPremium(q: Quem, conv: Conversa | null) {
  return podeEnviarPorPremium(REGRA_CHAT, situacaoEnvio(q, conv));
}

// ---------------------------------------------------------------- lista e não lidas

async function resumos(eu: string, areaId: number, comPerfis: boolean): Promise<ConversaResumo[]> {
  const convs = await supabaseRest<Conversa[]>(`/chama_conversas?or=(user_a.eq.${eu},user_b.eq.${eu})&select=${CAMPOS_CONV}&order=ultima_em.desc.nullslast&limit=200`);
  if (!convs.length) return [];
  const r = await carregarRelacoes(eu);
  const outroDe = (c: Conversa) => (c.user_a === eu ? c.user_b : c.user_a);
  // Só conversas com amigo mútuo sem bloqueio: bloquear (ou deixar de seguir) tira a conversa da lista na hora.
  const vivas = convs.filter((c) => relacaoCom(eu, outroDe(c), r) === "amigos");
  if (!vivas.length) return [];
  const ids = vivas.map((c) => c.id).join(",");
  const [lidas, outras, perfis] = await Promise.all([
    supabaseRest<{ conversa_id: string; lida_ate: string; limpa_ate: string | null }[]>(`/chama_chat_lidas?user_id=eq.${eu}&conversa_id=in.(${ids})&select=conversa_id,lida_ate,limpa_ate`),
    supabaseRest<{ conversa_id: string; autor: string; criado: string; apagada: boolean }[]>(`/chama_mensagens?conversa_id=in.(${ids})&autor=neq.${eu}&apagada=eq.false&select=conversa_id,autor,criado,apagada&order=criado.desc&limit=3000`),
    comPerfis ? perfisPorIds(vivas.map(outroDe), areaId) : Promise.resolve(new Map()),
  ]);
  const lidaAte = new Map(lidas.map((l) => [l.conversa_id, l.lida_ate]));
  const limpaAte = new Map(lidas.map((l) => [l.conversa_id, l.limpa_ate]));
  return ordenarConversas(vivas.flatMap((c) => {
    const p = perfis.get(outroDe(c));
    if (comPerfis && !p) return [];
    if (conversaExcluida(c.ultima_em, limpaAte.get(c.id))) return []; // excluída por mim e sem mensagem nova
    const nao = contarNaoLidas(outras.filter((m) => m.conversa_id === c.id), eu, lidaAte.get(c.id));
    return [{ id: c.id, com: p ? pessoaDe(p) : { codigo: "", nome: "", foto: null }, ultima: c.ultima_msg ? previaTexto(c.ultima_msg) : null, ultimaEm: c.ultima_em, ultimaMinha: c.ultima_autor === eu, naoLidas: Math.min(99, nao) }];
  }));
}

export async function conversas(q: Quem, areaId: number): Promise<ListaConversas> {
  const itens = await resumos(q.id, areaId, true);
  return { itens, naoLidasTotal: totalNaoLidas(itens), podeIniciar: podeIniciarConversa(REGRA_CHAT, q.premium) };
}

export async function naoLidas(eu: string, areaId: number): Promise<number> {
  return totalNaoLidas(await resumos(eu, areaId, false));
}

// ---------------------------------------------------------------- mensagens

export async function mensagens(q: Quem, areaId: number, p: { codigo: string; depois?: string | null; antes?: string | null }): Promise<PaginaMensagens> {
  const alvo = await exigirAmigo(q.id, areaId, p.codigo);
  const conv = await conversaDoPar(q.id, alvo.user_id);
  const ok = situacaoPremium(q, conv);
  const base = { com: pessoaDe(alvo), conversa: conv?.id ?? null, podeEnviar: ok.ok, podeMidia: podeEnviarMidia(REGRA_CHAT, situacaoEnvio(q, conv)).ok, ...(ok.ok ? {} : { motivo: ok.motivo }), ...(ehGratis(q) ? { limite: situacaoLimite(await minhasEnviadas(q.id), Date.now(), true) } : {}) };
  if (!conv) return { ...base, itens: [], cursor: p.depois ?? null, maisAntigas: false };
  const valido = (t?: string | null) => (t && !Number.isNaN(Date.parse(t)) ? t : null);
  // Excluí a conversa: só o que chegou depois disso existe para mim.
  const limpa = (await supabaseRest<{ limpa_ate: string | null }[]>(`/chama_chat_lidas?conversa_id=eq.${conv.id}&user_id=eq.${q.id}&select=limpa_ate`))[0]?.limpa_ate;
  const soNovas = limpa ? `&criado=gt.${enc(limpa)}` : "";
  const depois = valido(p.depois);
  const antes = valido(p.antes);
  const filtro = depois ? `&criado=gt.${enc(depois)}&order=criado.asc&limit=100` : `${antes ? `&criado=lt.${enc(antes)}` : ""}&order=criado.desc&limit=${PAGINA + 1}`;
  const linhas = await supabaseRest<Linha[]>(`/chama_mensagens?conversa_id=eq.${conv.id}&select=${CAMPOS_MSG}${soNovas}${filtro}`);
  const maisAntigas = !depois && linhas.length > PAGINA;
  const pagina = depois ? linhas : linhas.slice(0, PAGINA).reverse();
  const urls = await assinarPagina(pagina);
  const itens = pagina.map((l) => aMsg(l, q.id, urls));
  return { ...base, itens, cursor: itens.length ? itens[itens.length - 1].criado : depois, maisAntigas };
}

export async function enviar(q: Quem, area: AreaChat, urlApp: string, p: { codigo: string; texto: unknown; cid: unknown }) {
  const t = validarTexto(p.texto);
  if (!t.ok) throw new Error(t.erro);
  const cid = String(p.cid ?? "");
  if (!UUID.test(cid)) throw new Error("Mensagem inválida. Tente de novo.");
  const alvo = await exigirAmigo(q.id, area.id, p.codigo);

  let conv = await conversaDoPar(q.id, alvo.user_id);
  // Reenvio da mesma mensagem (cid igual): devolve a que já está gravada, sem duplicar nem contar de novo.
  const ja = (await supabaseRest<Linha[]>(`/chama_mensagens?id=eq.${cid}&select=${CAMPOS_MSG}&limit=1`))[0];
  if (ja) {
    if (ja.autor !== q.id || !conv || ja.conversa_id !== conv.id) throw new Error("Mensagem inválida. Tente de novo.");
    return { mensagem: aMsg(ja, q.id), podeEnviar: true };
  }

  const ok = situacaoPremium(q, conv);
  if (!ok.ok) throw new Error("Assine o Premium para enviar mensagens.");
  // Limites NO SERVIDOR (a tela só mostra): Premium 20/min e 200/dia; sem Premium (premium_inicia) 1/min e 10/dia de Brasília.
  const enviadas = await minhasEnviadas(q.id);
  const lim = checarLimiteEnvio(enviadas, Date.now(), ehGratis(q));
  if (!lim.ok) throw new Error(lim.erro);

  if (!conv) {
    const [a, b] = parOrdenado(q.id, alvo.user_id);
    const criada = await supabaseRest<Conversa[]>(`/chama_conversas?on_conflict=user_a,user_b&select=${CAMPOS_CONV}`, {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
      body: JSON.stringify({ user_a: a, user_b: b, criada_por: q.id, criada_premium: q.premium }),
    });
    conv = criada[0] ?? (await conversaDoPar(q.id, alvo.user_id));
    if (!conv) throw new Error("Não deu certo agora. Tente de novo.");
  }
  const gravada = await supabaseRest<Linha[]>(`/chama_mensagens?select=${CAMPOS_MSG}`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ id: cid, conversa_id: conv.id, autor: q.id, texto: t.texto }) });
  const msg = gravada[0];
  if (!msg) throw new Error("Não deu certo agora. Tente de novo.");
  await Promise.all([
    supabaseRest(`/chama_conversas?id=eq.${conv.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ultima_msg: previaTexto(t.texto, 200), ultima_em: msg.criado, ultima_autor: q.id }) }),
    supabaseRest(`/chama_chat_lidas?on_conflict=conversa_id,user_id`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ conversa_id: conv.id, user_id: q.id, lida_ate: msg.criado }) }),
  ]);
  await avisarDestinatario(conv, q.id, alvo.user_id, area, urlApp, t.texto).catch((e) => console.error("chama-chat-push", e instanceof Error ? e.message.slice(0, 200) : e));
  return { mensagem: aMsg(msg, q.id), podeEnviar: true, ...(ehGratis(q) ? { limite: situacaoLimite([...enviadas, Date.parse(msg.criado)], Date.now(), true) } : {}) };
}

/** No máximo 1 aviso por conversa a cada 2 min por destinatário: reserva o envio primeiro (só uma chamada ganha a corrida). */
async function avisarDestinatario(conv: Conversa, eu: string, outro: string, area: AreaChat, urlApp: string, texto: string, midia?: TipoMidia) {
  const coluna = conv.user_a === outro ? "push_a" : "push_b";
  const ultimo = conv[coluna];
  const agora = Date.now();
  if (!decidirPushChat(ultimo, agora)) return;
  const marca = ultimo ? `${coluna}=eq.${enc(ultimo)}` : `${coluna}=is.null`;
  const r = await supabaseRest<{ id: string }[]>(`/chama_conversas?id=eq.${conv.id}&${marca}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ [coluna]: new Date(agora).toISOString() }) });
  if (!Array.isArray(r) || !r.length) return;
  const meu = (await perfisPorIds([eu], area.id)).get(eu);
  const nomeEu = nomeCurto(meu?.nome_exibicao || meu?.nome);
  const msg = midia ? textoPushMidia(nomeEu, midia) : textoPushChat(nomeEu, texto);
  await pushParaUsuarios(area.id, [outro], { title: msg.titulo, body: msg.corpo, url: `${urlApp}/?app=1&chat=${meu?.codigo ?? ""}`, tag: `chama-chat-${conv.id}` });
}

export async function marcarLida(eu: string, areaId: number, codigo: string) {
  const alvo = await perfilPorCodigo(codigo, areaId);
  if (!alvo) return;
  const conv = await conversaDoPar(eu, alvo.user_id);
  if (!conv) return;
  await supabaseRest(`/chama_chat_lidas?on_conflict=conversa_id,user_id`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ conversa_id: conv.id, user_id: eu, lida_ate: new Date().toISOString() }) });
}

export async function denunciar(eu: string, areaId: number, p: { codigo: string; mensagem?: string; motivo: unknown }) {
  const motivo = (MOTIVOS_DENUNCIA as readonly string[]).includes(String(p.motivo)) ? (p.motivo as MotivoDenuncia) : null;
  if (!motivo) throw new Error("Escolha o motivo da denúncia.");
  const alvo = await perfilPorCodigo(p.codigo, areaId);
  if (!alvo || alvo.user_id === eu) throw new Error("Não encontramos essa pessoa.");
  const conv = await conversaDoPar(eu, alvo.user_id);
  if (!conv) throw new Error("Não encontramos essa conversa.");
  let mensagemId: string | null = null;
  let midia: { path: string | null; mime: string | null } | null = null;
  if (p.mensagem) {
    if (!UUID.test(p.mensagem)) throw new Error("Mensagem não encontrada.");
    const m = (await supabaseRest<{ id: string; midia_path: string | null; midia_mime: string | null }[]>(`/chama_mensagens?id=eq.${p.mensagem}&conversa_id=eq.${conv.id}&select=id,midia_path,midia_mime&limit=1`))[0];
    if (!m) throw new Error("Mensagem não encontrada.");
    mensagemId = m.id;
    midia = { path: m.midia_path, mime: m.midia_mime };
  }
  const hoje = await supabaseRest<{ id: string }[]>(`/chama_denuncias?quem=eq.${eu}&criado=gte.${enc(new Date(Date.now() - 86400_000).toISOString())}&select=id&limit=30`);
  if (hoje.length >= 20) throw new Error("Você já enviou muitas denúncias hoje.");
  const criada = await supabaseRest<{ id: string }[]>(`/chama_denuncias?select=id`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ quem: eu, alvo_user: alvo.user_id, conversa_id: conv.id, mensagem_id: mensagemId, motivo }) });
  // Foto/áudio denunciado: copia o arquivo para denuncias/<id_denuncia>.<ext> (guardado 7 dias para o admin avaliar; a limpeza diária apaga).
  // O caminho é sempre este (id da denúncia + tipo da mensagem): não precisa de coluna. Falhar a cópia nunca derruba a denúncia.
  const destino = criada?.[0]?.id && midia?.path && midia.mime ? caminhoDenuncia(criada[0].id, midia.mime) : null;
  if (destino && midia?.path) await copiarArquivo(midia.path, destino).catch((e) => console.error("chama-chat-denuncia-copia", e instanceof Error ? e.message.slice(0, 200) : e));
}


/** Exclui a conversa só para mim. `ate` = última mensagem que eu vi: se chegou outra no meio do caminho, ela não se perde. */
export async function excluirConversa(eu: string, areaId: number, codigo: string, ate: unknown) {
  const alvo = await perfilPorCodigo(codigo, areaId);
  const conv = alvo ? await conversaDoPar(eu, alvo.user_id) : null;
  if (!conv) throw new Error("Não encontramos essa conversa.");
  const corte = corteExclusao(ate, conv.ultima_em) ?? new Date().toISOString();
  await supabaseRest(`/chama_chat_lidas?on_conflict=conversa_id,user_id`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ conversa_id: conv.id, user_id: eu, lida_ate: corte, limpa_ate: corte }) });
}

export async function apagarMinha(eu: string, mensagem: string) {
  if (!UUID.test(mensagem)) throw new Error("Mensagem não encontrada.");
  const r = await supabaseRest<{ id: string; midia_path: string | null }[]>(`/chama_mensagens?id=eq.${mensagem}&autor=eq.${eu}&select=id,midia_path`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ apagada: true, midia_path: null }) });
  if (!Array.isArray(r) || !r.length) throw new Error("Só dá para apagar as suas mensagens.");
  // Apagar a mensagem apaga o arquivo (foto/áudio). Falha aqui não desfaz: a limpeza de órfãos pega depois.
  if (r[0].midia_path) await apagarArquivos([r[0].midia_path]).catch((e) => console.error("chama-chat-apagar-midia", e instanceof Error ? e.message.slice(0, 200) : e));
}

// ---------------------------------------------------------------- foto e áudio (só Premium envia; todos veem e ouvem)

/** Instantes (ms) das mídias que EU enviei hoje (dia de Brasília). */
async function minhasMidiasHoje(eu: string): Promise<number[]> {
  const l = await supabaseRest<{ criado: string }[]>(`/chama_mensagens?autor=eq.${eu}&tipo=neq.texto&criado=gte.${enc(new Date(inicioDiaSP(Date.now())).toISOString())}&select=criado&limit=100`);
  return l.map((x) => Date.parse(x.criado));
}

function bytesDeBase64(b64: unknown): Uint8Array {
  if (typeof b64 !== "string" || !b64) throw new Error("Arquivo vazio.");
  if (b64.length > MAX_BASE64) throw new Error("O arquivo é grande demais.");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new Error("Arquivo inválido.");
  return new Uint8Array(Buffer.from(b64, "base64"));
}

export async function enviarMidia(q: Quem, area: AreaChat, urlApp: string, p: { codigo: string; cid: unknown; tipo: unknown; mime: unknown; dados: unknown; legenda?: unknown; duracao?: unknown }) {
  const tipo = p.tipo === "foto" || p.tipo === "audio" ? p.tipo : null;
  if (!tipo) throw new Error("Tipo de arquivo não aceito.");
  const cid = String(p.cid ?? "");
  if (!UUID.test(cid)) throw new Error("Mensagem inválida. Tente de novo.");
  // Legenda opcional: mesma regra do texto.
  let legenda = "";
  if (typeof p.legenda === "string" && p.legenda.trim()) {
    const t = validarTexto(p.legenda);
    if (!t.ok) throw new Error(t.erro);
    legenda = t.texto;
  }
  const alvo = await exigirAmigo(q.id, area.id, p.codigo);
  let conv = await conversaDoPar(q.id, alvo.user_id);
  const ja = (await supabaseRest<Linha[]>(`/chama_mensagens?id=eq.${cid}&select=${CAMPOS_MSG}&limit=1`))[0];
  if (ja) {
    if (ja.autor !== q.id || !conv || ja.conversa_id !== conv.id) throw new Error("Mensagem inválida. Tente de novo.");
    const urls = await assinarPagina([ja]);
    return { mensagem: aMsg(ja, q.id, urls), podeEnviar: true };
  }
  // Premium: só quem é Premium ENVIA foto/áudio (em qualquer modo); o resto da regra da conversa continua valendo.
  if (!podeEnviarMidia(REGRA_CHAT, situacaoEnvio(q, conv)).ok) throw new Error("Foto e áudio estão disponíveis no Premium.");
  const v = validarMidia({ tipo, mime: p.mime, bytes: bytesDeBase64(p.dados), duracao: p.duracao });
  if (!v.ok) throw new Error(v.erro);
  const enviadas = await minhasEnviadas(q.id);
  const lim = checarLimiteEnvio(enviadas, Date.now(), false);
  if (!lim.ok) throw new Error(lim.erro);
  const lm = checarLimiteMidia(await minhasMidiasHoje(q.id), Date.now());
  if (!lm.ok) throw new Error(lm.erro);

  if (!conv) {
    const [a, b] = parOrdenado(q.id, alvo.user_id);
    const criada = await supabaseRest<Conversa[]>(`/chama_conversas?on_conflict=user_a,user_b&select=${CAMPOS_CONV}`, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify({ user_a: a, user_b: b, criada_por: q.id, criada_premium: q.premium }) });
    conv = criada[0] ?? (await conversaDoPar(q.id, alvo.user_id));
    if (!conv) throw new Error("Não deu certo agora. Tente de novo.");
  }
  const caminho = caminhoMidia(conv.id, cid, v.mime);
  if (!caminho) throw new Error("Arquivo inválido.");
  await enviarArquivo(caminho, v.mime, v.bytes);
  let msg: Linha | undefined;
  try {
    const gravada = await supabaseRest<Linha[]>(`/chama_mensagens?select=${CAMPOS_MSG}`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ id: cid, conversa_id: conv.id, autor: q.id, texto: legenda, tipo, midia_path: caminho, midia_mime: v.mime, midia_bytes: v.bytes.length, duracao_s: v.duracao, largura: v.largura, altura: v.altura }) });
    msg = gravada[0];
  } catch (e) {
    await apagarArquivos([caminho]).catch(() => undefined);
    throw e;
  }
  if (!msg) { await apagarArquivos([caminho]).catch(() => undefined); throw new Error("Não deu certo agora. Tente de novo."); }
  await Promise.all([
    supabaseRest(`/chama_conversas?id=eq.${conv.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ ultima_msg: previaMidia(tipo, v.duracao), ultima_em: msg.criado, ultima_autor: q.id }) }),
    supabaseRest(`/chama_chat_lidas?on_conflict=conversa_id,user_id`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ conversa_id: conv.id, user_id: q.id, lida_ate: msg.criado }) }),
  ]);
  await avisarDestinatario(conv, q.id, alvo.user_id, area, urlApp, "", tipo).catch((e) => console.error("chama-chat-push", e instanceof Error ? e.message.slice(0, 200) : e));
  return { mensagem: aMsg(msg, q.id, await assinarPagina([msg])), podeEnviar: true };
}

/** Nova URL assinada (1 h) de uma mensagem, só para os 2 participantes e só com amizade mútua sem bloqueio. */
export async function urlMidia(eu: string, mensagem: string): Promise<{ url: string | null }> {
  if (!UUID.test(mensagem)) throw new Error("Mensagem não encontrada.");
  const m = (await supabaseRest<Linha[]>(`/chama_mensagens?id=eq.${mensagem}&select=${CAMPOS_MSG}&limit=1`))[0];
  if (!m || m.apagada || !m.midia_path) return { url: null };
  const conv = (await supabaseRest<Conversa[]>(`/chama_conversas?id=eq.${m.conversa_id}&select=${CAMPOS_CONV}&limit=1`))[0];
  if (!conv || (conv.user_a !== eu && conv.user_b !== eu)) throw new Error("Mensagem não encontrada.");
  const outro = conv.user_a === eu ? conv.user_b : conv.user_a;
  const ok = podeConversar(eu, outro, await carregarRelacoes(eu));
  if (!ok.ok) throw new Error(MENSAGEM_SEM_CHAT[ok.motivo]);
  return { url: (await assinar([m.midia_path])).get(m.midia_path) ?? null };
}
