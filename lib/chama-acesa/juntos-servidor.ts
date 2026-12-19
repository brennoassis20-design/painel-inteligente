// Devocional juntos: lado do servidor (chave de serviço, sempre a partir do usuário logado). Regras em juntos.ts.
import { supabaseRest } from "@/lib/panel-server";
import { pushParaUsuarios } from "@/lib/membros-avisos";
import { nomeCurto, relacaoCom } from "./amigos";
import { carregarRelacoes, perfilPorCodigo, perfisPorIds } from "./amigos-servidor";
import {
  DIAS_PARA_ENTREGAR_BAU, MAX_CONVITES_DIA, TEXTO_MOTIVO, paresParaEntregar, podeChamar, podeLembrar, textoCompleto, textoConvite, textoLembrar,
  type ConviteJuntos, type PainelJuntos, type ParJuntos,
} from "./juntos";

const UUID = /^[0-9a-f-]{36}$/i;
const CAMPOS = "id,de,para,dia,lembrado_em,completo_em";

class ErroJuntos extends Error {}
export { ErroJuntos };

async function convitesDoDia(eu: string, areaId: number, dia: string): Promise<ConviteJuntos[]> {
  return supabaseRest<ConviteJuntos[]>(`/chama_juntos?area_id=eq.${areaId}&dia=eq.${dia}&or=(de.eq.${eu},para.eq.${eu})&select=${CAMPOS}&order=criado.asc&limit=50`);
}

/** Quem (entre os ids) concluiu algum dia da jornada na data `dia`. */
async function quemFezNoDia(ids: string[], dia: string): Promise<Set<string>> {
  const lim = [...new Set(ids)].filter((i) => UUID.test(i));
  if (!lim.length) return new Set();
  const l = await supabaseRest<{ user_id: string }[]>(`/chama_dias?user_id=in.(${lim.join(",")})&concluido_em=eq.${dia}&select=user_id&limit=500`);
  return new Set(l.map((x) => x.user_id));
}

export async function painelJuntos(eu: string, area: { id: number }, hoje: string, agora = Date.now()): Promise<PainelJuntos> {
  const convites = await convitesDoDia(eu, area.id, hoje);
  const outros = convites.map((c) => (c.de === eu ? c.para : c.de));
  const [perfis, fez] = await Promise.all([perfisPorIds(outros, area.id), quemFezNoDia([eu, ...outros], hoje)]);
  // Os dois fizeram, mas o par não foi fechado (concluíram ao mesmo tempo): fecha agora, sem aviso; o baú sai no próximo carregamento.
  await Promise.all(convites.filter((c) => !c.completo_em && fez.has(c.de) && fez.has(c.para)).map((c) =>
    supabaseRest(`/chama_juntos?id=eq.${c.id}&completo_em=is.null`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ completo_em: new Date(agora).toISOString() }) }).catch(() => undefined)));
  const pares: ParJuntos[] = [];
  for (const c of convites) {
    const outro = c.de === eu ? c.para : c.de;
    const p = perfis.get(outro);
    if (!p?.codigo) continue;
    const outroFez = fez.has(outro);
    pares.push({
      id: c.id,
      com: { codigo: p.codigo, nome: nomeCurto(p.nome_exibicao || p.nome), foto: p.foto_url },
      euChamei: c.de === eu,
      euFiz: fez.has(eu),
      outroFez,
      completo: Boolean(c.completo_em) || (fez.has(eu) && outroFez),
      podeLembrar: podeLembrar(outroFez, c.lembrado_em, agora),
    });
  }
  return { hoje, pares, restantes: Math.max(0, MAX_CONVITES_DIA - convites.filter((c) => c.de === eu).length) };
}

export async function chamarAmigo(eu: string, area: { id: number }, urlApp: string, codigo: string, hoje: string): Promise<PainelJuntos> {
  const p = await perfilPorCodigo(codigo, area.id);
  if (!p) throw new ErroJuntos("Não encontramos essa pessoa.");
  const [r, convites] = await Promise.all([carregarRelacoes(eu), convitesDoDia(eu, area.id, hoje)]);
  const ok = podeChamar(eu, p.user_id, relacaoCom(eu, p.user_id, r) === "amigos", convites);
  if (!ok.ok) throw new ErroJuntos(TEXTO_MOTIVO[ok.motivo]);
  const novo = await supabaseRest<unknown[]>(`/chama_juntos?on_conflict=area_id,dia,de,para`, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify({ area_id: area.id, de: eu, para: p.user_id, dia: hoje }) });
  if (Array.isArray(novo) && novo.length) {
    const meu = (await perfisPorIds([eu], area.id)).get(eu);
    const msg = textoConvite(nomeCurto(meu?.nome_exibicao || meu?.nome));
    await pushParaUsuarios(area.id, [p.user_id], { title: msg.titulo, body: msg.corpo, url: `${urlApp}/?app=1`, tag: `chama-juntos-${hoje}-${eu}` }).catch((e) => console.error("chama-juntos-push", e instanceof Error ? e.message.slice(0, 200) : e));
  }
  return painelJuntos(eu, area, hoje);
}

export async function lembrarAmigo(eu: string, area: { id: number }, urlApp: string, id: string, hoje: string, agora = Date.now()): Promise<PainelJuntos> {
  if (!UUID.test(id)) throw new ErroJuntos("Convite não encontrado.");
  const c = (await convitesDoDia(eu, area.id, hoje)).find((x) => x.id === id);
  if (!c) throw new ErroJuntos("Convite não encontrado.");
  const outro = c.de === eu ? c.para : c.de;
  const fez = await quemFezNoDia([outro], hoje);
  if (!podeLembrar(fez.has(outro), c.lembrado_em, agora)) throw new ErroJuntos(fez.has(outro) ? "Seu amigo já fez o devocional de hoje." : "Você já lembrou há pouco. Tente mais tarde.");
  // Reserva o lembrete (só uma chamada ganha a corrida).
  const marca = c.lembrado_em ? `lembrado_em=eq.${encodeURIComponent(c.lembrado_em)}` : "lembrado_em=is.null";
  const r = await supabaseRest<unknown[]>(`/chama_juntos?id=eq.${c.id}&${marca}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ lembrado_em: new Date(agora).toISOString() }) });
  if (Array.isArray(r) && r.length) {
    const meu = (await perfisPorIds([eu], area.id)).get(eu);
    const msg = textoLembrar(nomeCurto(meu?.nome_exibicao || meu?.nome));
    await pushParaUsuarios(area.id, [outro], { title: msg.titulo, body: msg.corpo, url: `${urlApp}/?app=1`, tag: `chama-juntos-${hoje}-${eu}` }).catch((e) => console.error("chama-juntos-push", e instanceof Error ? e.message.slice(0, 200) : e));
  }
  return painelJuntos(eu, area, hoje, agora);
}

/**
 * Chamado quando `eu` acabou de concluir o dia: os convites de hoje em que o outro já tinha feito viram completos.
 * Marca `completo_em` (uma vez só) e avisa o outro. Devolve os convites completos (o baú de `eu` é dado pela rota).
 */
export async function completarAoConcluir(eu: string, area: { id: number }, urlApp: string, hoje: string): Promise<ConviteJuntos[]> {
  const convites = await convitesDoDia(eu, area.id, hoje);
  if (!convites.length) return [];
  const outros = convites.map((c) => (c.de === eu ? c.para : c.de));
  const fez = await quemFezNoDia(outros, hoje);
  const completos = convites.filter((c) => fez.has(c.de === eu ? c.para : c.de));
  if (!completos.length) return [];
  const meu = (await perfisPorIds([eu], area.id)).get(eu);
  const nome = nomeCurto(meu?.nome_exibicao || meu?.nome);
  for (const c of completos) {
    if (c.completo_em) continue;
    const r = await supabaseRest<unknown[]>(`/chama_juntos?id=eq.${c.id}&completo_em=is.null`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ completo_em: new Date().toISOString() }) });
    if (!Array.isArray(r) || !r.length) continue;
    const outro = c.de === eu ? c.para : c.de;
    const msg = textoCompleto(nome);
    await pushParaUsuarios(area.id, [outro], { title: msg.titulo, body: msg.corpo, url: `${urlApp}/?app=1`, tag: `chama-juntos-ok-${c.id}` }).catch((e) => console.error("chama-juntos-push", e instanceof Error ? e.message.slice(0, 200) : e));
  }
  return completos;
}

/** Pares completos dos últimos dias que envolvem `eu` (para entregar o baú a quem terminou primeiro). */
export async function paresCompletosRecentes(eu: string, areaId: number, hoje: string): Promise<ConviteJuntos[]> {
  const [a, m, d] = hoje.split("-").map(Number);
  const desde = new Date(Date.UTC(a, m - 1, d - DIAS_PARA_ENTREGAR_BAU)).toISOString().slice(0, 10);
  const l = await supabaseRest<ConviteJuntos[]>(`/chama_juntos?area_id=eq.${areaId}&dia=gte.${desde}&completo_em=not.is.null&or=(de.eq.${eu},para.eq.${eu})&select=${CAMPOS}&limit=50`);
  return paresParaEntregar(l, hoje);
}
