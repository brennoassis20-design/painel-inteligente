// Chama Acesa Premium: regras puras (sem banco, sem tela). O núcleo do app é grátis para sempre;
// Premium = sem anúncios, devocional narrado, 3 brasas e selo. Planos pagos: "mensal" e "vitalicio" (e "admin").
import type { PlanoChama } from "./conta.ts";
import { diffDias } from "./regras.ts";

export const NOME_PREMIUM = "Chama Acesa Premium";

export const ehPremium = (plano: PlanoChama | null | undefined): boolean => plano === "mensal" || plano === "vitalicio" || plano === "admin";
/** O áudio do devocional é Premium. */
export const audioLiberado = (plano: PlanoChama | null | undefined): boolean => ehPremium(plano);
/** Selo/ícone Premium no perfil e no feed. */
export const mostrarSelo = ehPremium;

// ---- Convite leve ao Premium: no máximo 1x a cada 3 dias, só depois de completar o dia ----
export const DIAS_ENTRE_CONVITES = 3;
export function podeConvidarPremium(premium: boolean, ultimoConvite: string | null | undefined, hoje: string): boolean {
  if (premium) return false;
  if (!ultimoConvite) return true;
  return diffDias(ultimoConvite, hoje) >= DIAS_ENTRE_CONVITES;
}

// ---- Anúncios (desligados por padrão) ----
export type ModoAnuncio = "off" | "adsense";
export type TelaAnuncio = "dia-concluido" | "liga" | "feed";
export const TELAS_COM_ANUNCIO: readonly TelaAnuncio[] = ["dia-concluido", "liga", "feed"];
/** NEXT_PUBLIC_CHAMA_ADS: qualquer valor diferente de "adsense" vale "off". */
export function modoAnuncio(valor: string | undefined | null): ModoAnuncio {
  return String(valor || "").trim().toLowerCase() === "adsense" ? "adsense" : "off";
}
/** Nunca para Premium; nunca fora das 3 telas (devocional, oração, Palavra, tour e cenas ficam sempre sem anúncio). */
export function podeMostrarAnuncio(o: { premium: boolean; tela: string; modo: ModoAnuncio }): boolean {
  return o.modo !== "off" && !o.premium && (TELAS_COM_ANUNCIO as readonly string[]).includes(o.tela);
}

// ---- "Assista e ganhe" (recompensado): 1 por dia, +1 brasa ou +20 talentos ----
export const ASSISTA_MAX_POR_DIA = 1;
export const ASSISTA_TALENTOS = 20;
export type RecompensaAssista = "brasa" | "talentos";
export function podeAssistirEGanhar(ultimaData: string | null | undefined, hoje: string): boolean {
  return ultimaData !== hoje;
}
export interface EstadoRecompensa { brasas: number; talentos: number }
/** Regra pura: devolve o novo saldo e a data a gravar. Brasa respeita o teto do plano (cheio = não dá). */
export function aplicarAssistaEGanha(s: EstadoRecompensa, ultimaData: string | null | undefined, hoje: string, tipo: RecompensaAssista, maxBrasas: number): { ok: boolean; motivo?: "ja-ganhou-hoje" | "brasas-cheias"; brasas: number; talentos: number; ultimaData: string | null } {
  const manter = { brasas: s.brasas, talentos: s.talentos, ultimaData: ultimaData ?? null };
  if (!podeAssistirEGanhar(ultimaData, hoje)) return { ok: false, motivo: "ja-ganhou-hoje", ...manter };
  if (tipo === "brasa") {
    if (s.brasas >= maxBrasas) return { ok: false, motivo: "brasas-cheias", ...manter };
    return { ok: true, brasas: s.brasas + 1, talentos: s.talentos, ultimaData: hoje };
  }
  return { ok: true, brasas: s.brasas, talentos: s.talentos + ASSISTA_TALENTOS, ultimaData: hoje };
}

// ---- Oferta de gratidão ----
export const VALORES_GRATIDAO = [5, 10, 20] as const;
export interface GratidaoChama { v5: string | null; v10: string | null; v20: string | null }
const https = (v: string | undefined) => (/^https:\/\//i.test((v || "").trim()) ? (v as string).trim() : null);
export function gratidaoDoEnv(env: Record<string, string | undefined>): GratidaoChama {
  return { v5: https(env.CHAMA_GRATIDAO_5_URL), v10: https(env.CHAMA_GRATIDAO_10_URL), v20: https(env.CHAMA_GRATIDAO_20_URL) };
}
/** Opções que têm link; lista vazia = o item "Apoie o Chama Acesa" não aparece. */
export function opcoesGratidao(g: GratidaoChama | null | undefined): { valor: number; url: string }[] {
  if (!g) return [];
  return ([[5, g.v5], [10, g.v10], [20, g.v20]] as const).flatMap(([valor, url]) => (url ? [{ valor, url }] : []));
}
