// Ofensiva com amigos: lado do servidor (chave de serviço, sempre a partir do usuário logado). Regras em ofensiva-amigos.ts.
// SQL: supabase/migrations/20261222_chama_ofensiva_amigos.sql.
import { supabaseRest } from "@/lib/panel-server";
import { pushParaUsuarios } from "@/lib/membros-avisos";
import { nomeCurto } from "./amigos";
import { perfisPorIds } from "./amigos-servidor";
import { amigosParaBrasa } from "./persistencia";
import {
  MAX_OFENSIVAS, TEXTO_MOTIVO, avancar, cartao, ocupaVaga, outroDoPar, parOrdenado, podeConvidar, podeLembrar, textoAceito, textoConvite, textoDiaJuntos, textoLembrar, textoMarco,
  type CartaoOfensiva, type ConviteOfensiva, type OfensivaAmigos, type PainelOfensivas, type PessoaOfensiva,
} from "./ofensiva-amigos";

const UUID = /^[0-9a-f-]{36}$/i;
const CAMPOS = "id,a,b,convidou,status,dias,ultimo_dia,recorde,marcos,lembretes";
const T = "/chama_ofensiva_amigos";

class ErroOfensiva extends Error {}
export { ErroOfensiva };

const logPush = (e: unknown) => console.error("chama-ofensiva-push", e instanceof Error ? e.message.slice(0, 200) : e);

/** Ofensivas vivas (pendentes e ativas) de uma pessoa. */
export async function ofensivasVivas(eu: string, areaId: number): Promise<OfensivaAmigos[]> {
  if (!UUID.test(eu)) return [];
  const l = await supabaseRest<OfensivaAmigos[]>(`${T}?area_id=eq.${areaId}&status=in.(pendente,ativa)&or=(a.eq.${eu},b.eq.${eu})&select=${CAMPOS}&order=criado.asc&limit=20`);
  return l.map((o) => ({ ...o, marcos: o.marcos ?? [], lembretes: o.lembretes ?? {} }));
}

/** Quem (entre os ids) concluiu algum dia da jornada na data `dia`. */
async function quemFezNoDia(ids: string[], dia: string): Promise<Set<string>> {
  const lim = [...new Set(ids)].filter((i) => UUID.test(i));
  if (!lim.length) return new Set();
  const l = await supabaseRest<{ user_id: string }[]>(`/chama_dias?user_id=in.(${lim.join(",")})&concluido_em=eq.${dia}&select=user_id&limit=500`);
  return new Set(l.map((x) => x.user_id));
}

async function pessoas(ids: string[], areaId: number): Promise<Map<string, PessoaOfensiva>> {
  const perfis = await perfisPorIds(ids, areaId);
  const m = new Map<string, PessoaOfensiva>();
  for (const [id, p] of perfis) if (p.codigo) m.set(id, { codigo: p.codigo, nome: nomeCurto(p.nome_exibicao || p.nome), foto: p.foto_url });
  return m;
}

async function meuNome(eu: string, areaId: number): Promise<string> {
  const p = (await perfisPorIds([eu], areaId)).get(eu);
  return nomeCurto(p?.nome_exibicao || p?.nome);
}

/**
 * Soma o dia nas ofensivas em que os dois já fizeram hoje (só uma chamada ganha a corrida: PATCH condicionado a
 * `ultimo_dia` antigo). Quem ganha avisa o outro (dia juntos / marco). Devolve as ofensivas já atualizadas.
 */
async function avancarOndeDer(eu: string, area: { id: number }, urlApp: string, hoje: string, ofs: OfensivaAmigos[], fez: Set<string>, avisar: boolean): Promise<OfensivaAmigos[]> {
  const nome = avisar ? await meuNome(eu, area.id).catch(() => "Seu amigo") : "";
  return Promise.all(ofs.map(async (o) => {
    const r = avancar(o, hoje, fez.has(o.a), fez.has(o.b));
    if (!r) return o;
    const cond = o.ultimo_dia ? `ultimo_dia=eq.${o.ultimo_dia}` : "ultimo_dia=is.null";
    const g = await supabaseRest<unknown[]>(`${T}?id=eq.${o.id}&${cond}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ dias: r.ofensiva.dias, ultimo_dia: hoje, recorde: r.ofensiva.recorde, marcos: r.ofensiva.marcos }) }).catch(() => []);
    if (!Array.isArray(g) || !g.length) return o; // outra chamada já contou o dia
    if (avisar) {
      const outro = outroDoPar(o, eu);
      const marco = r.marcosNovos.length ? Math.max(...r.marcosNovos) : 0;
      const msg = marco ? textoMarco(nome, marco) : textoDiaJuntos(nome, r.ofensiva.dias);
      await pushParaUsuarios(area.id, [outro], { title: msg.titulo, body: msg.corpo, url: `${urlApp}/?app=1`, tag: `chama-ofensiva-${o.id}` }).catch(logPush);
    }
    return r.ofensiva;
  }));
}

export async function painelOfensivas(eu: string, area: { id: number }, urlApp: string, hoje: string, agora = Date.now()): Promise<PainelOfensivas> {
  let ofs = await ofensivasVivas(eu, area.id);
  const outros = ofs.map((o) => outroDoPar(o, eu));
  const [ps, fez] = await Promise.all([pessoas(outros, area.id), quemFezNoDia([eu, ...outros.filter((_, i) => ofs[i].status === "ativa")], hoje)]);
  // Os dois fizeram, mas ninguém contou (concluíram juntos): conta agora, sem aviso.
  ofs = await avancarOndeDer(eu, area, urlApp, hoje, ofs.filter((o) => o.status === "ativa"), fez, false).then((at) => ofs.map((o) => at.find((x) => x.id === o.id) ?? o));
  const ofensivas: CartaoOfensiva[] = [];
  const recebidos: ConviteOfensiva[] = [];
  const enviados: ConviteOfensiva[] = [];
  for (const o of ofs) {
    const com = ps.get(outroDoPar(o, eu));
    if (!com) continue;
    if (o.status === "ativa") ofensivas.push(cartao(o, eu, com, hoje, fez, agora));
    else (o.convidou === eu ? enviados : recebidos).push({ id: o.id, com });
  }
  ofensivas.sort((x, y) => y.dias - x.dias);
  return { hoje, ofensivas, recebidos, enviados, vagas: Math.max(0, MAX_OFENSIVAS - ofs.filter(ocupaVaga).length) };
}

export async function convidarAmigo(eu: string, area: { id: number }, urlApp: string, codigo: string, hoje: string): Promise<PainelOfensivas> {
  const [amigos, minhas] = await Promise.all([amigosParaBrasa(eu), ofensivasVivas(eu, area.id)]);
  const amigo = amigos.find((x) => x.codigo === codigo);
  if (!amigo) throw new ErroOfensiva(TEXTO_MOTIVO["nao-amigo"]);
  const dele = await ofensivasVivas(amigo.userId, area.id);
  const ok = podeConvidar(eu, amigo.userId, true, minhas, dele.filter(ocupaVaga).length);
  if (!ok.ok) throw new ErroOfensiva(TEXTO_MOTIVO[ok.motivo]);
  const novo = await supabaseRest<unknown[]>(T, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ area_id: area.id, ...parOrdenado(eu, amigo.userId), convidou: eu, status: "pendente" }) })
    .catch((e) => { if (e instanceof Error && /duplicate|23505|unique/i.test(e.message)) throw new ErroOfensiva(TEXTO_MOTIVO["ja-existe"]); throw e; });
  if (Array.isArray(novo) && novo.length) {
    const msg = textoConvite(await meuNome(eu, area.id));
    await pushParaUsuarios(area.id, [amigo.userId], { title: msg.titulo, body: msg.corpo, url: `${urlApp}/?app=1`, tag: `chama-ofensiva-convite-${eu}` }).catch(logPush);
  }
  return painelOfensivas(eu, area, urlApp, hoje);
}

async function minhaOfensiva(eu: string, areaId: number, id: string): Promise<OfensivaAmigos> {
  if (!UUID.test(id)) throw new ErroOfensiva("Ofensiva não encontrada.");
  const o = (await ofensivasVivas(eu, areaId)).find((x) => x.id === id);
  if (!o) throw new ErroOfensiva("Ofensiva não encontrada.");
  return o;
}

export async function responderConvite(eu: string, area: { id: number }, urlApp: string, id: string, aceitar: boolean, hoje: string): Promise<PainelOfensivas> {
  const o = await minhaOfensiva(eu, area.id, id);
  if (o.status !== "pendente" || o.convidou === eu) throw new ErroOfensiva("Esse convite não está esperando sua resposta.");
  if (aceitar) {
    const vivas = (await ofensivasVivas(eu, area.id)).filter((x) => x.status === "ativa");
    if (vivas.length >= MAX_OFENSIVAS) throw new ErroOfensiva(TEXTO_MOTIVO.limite);
  }
  const agora = new Date().toISOString();
  const r = await supabaseRest<unknown[]>(`${T}?id=eq.${o.id}&status=eq.pendente`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(aceitar ? { status: "ativa", aceito_em: agora } : { status: "recusada", encerrado_em: agora }) });
  if (aceitar && Array.isArray(r) && r.length) {
    const msg = textoAceito(await meuNome(eu, area.id));
    await pushParaUsuarios(area.id, [o.convidou], { title: msg.titulo, body: msg.corpo, url: `${urlApp}/?app=1`, tag: `chama-ofensiva-${o.id}` }).catch(logPush);
  }
  return painelOfensivas(eu, area, urlApp, hoje);
}

export async function lembrarNaOfensiva(eu: string, area: { id: number }, urlApp: string, id: string, hoje: string, agora = Date.now()): Promise<PainelOfensivas> {
  const o = await minhaOfensiva(eu, area.id, id);
  if (o.status !== "ativa") throw new ErroOfensiva("Essa ofensiva ainda não começou.");
  const outro = outroDoPar(o, eu);
  const fez = await quemFezNoDia([outro], hoje);
  const meu = o.lembretes?.[eu];
  if (!podeLembrar(fez.has(outro), meu, agora)) throw new ErroOfensiva(fez.has(outro) ? "Seu amigo já fez o devocional de hoje." : "Você já lembrou há pouco. Tente mais tarde.");
  // Reserva o lembrete (só uma chamada ganha a corrida): grava se o jsonb ainda é o que foi lido.
  const lembretes = { ...(o.lembretes ?? {}), [eu]: new Date(agora).toISOString() };
  const cond = `lembretes=eq.${encodeURIComponent(JSON.stringify(o.lembretes ?? {}))}`;
  const r = await supabaseRest<unknown[]>(`${T}?id=eq.${o.id}&${cond}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ lembretes }) }).catch(() => []);
  if (Array.isArray(r) && r.length) {
    const msg = textoLembrar(await meuNome(eu, area.id), o.ultimo_dia ? o.dias : 0);
    await pushParaUsuarios(area.id, [outro], { title: msg.titulo, body: msg.corpo, url: `${urlApp}/?app=1`, tag: `chama-ofensiva-lembrar-${o.id}` }).catch(logPush);
  }
  return painelOfensivas(eu, area, urlApp, hoje, agora);
}

/** Encerrar a ofensiva (ou cancelar o convite que mandei): libera a vaga dos dois. */
export async function encerrarOfensiva(eu: string, area: { id: number }, urlApp: string, id: string, hoje: string): Promise<PainelOfensivas> {
  const o = await minhaOfensiva(eu, area.id, id);
  await supabaseRest(`${T}?id=eq.${o.id}&status=in.(pendente,ativa)`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status: "encerrada", encerrado_em: new Date().toISOString() }) });
  return painelOfensivas(eu, area, urlApp, hoje);
}

/**
 * Chamado na rota da jornada. Se `eu` acabou de concluir o dia, soma o dia nas ofensivas em que o amigo já tinha feito
 * (e avisa o amigo). Devolve as ofensivas ativas (já atualizadas) para pagar os marcos a `eu`.
 */
export async function ofensivasParaMarcos(eu: string, area: { id: number }, urlApp: string, hoje: string, concluiuAgora: boolean): Promise<OfensivaAmigos[]> {
  const ativas = (await ofensivasVivas(eu, area.id)).filter((o) => o.status === "ativa");
  if (!ativas.length || !concluiuAgora) return ativas;
  const fez = await quemFezNoDia([eu, ...ativas.map((o) => outroDoPar(o, eu))], hoje);
  fez.add(eu); // acabou de concluir (a linha do dia pode ainda não estar gravada)
  return avancarOndeDer(eu, area, urlApp, hoje, ativas, fez, true);
}
