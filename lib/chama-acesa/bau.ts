// Baú surpresa (estilo Duolingo). Regras PURAS: quando um baú aparece e o que ele tem dentro.
// O sorteio chega pronto do servidor (números de 0 a 1); o prêmio é decidido e GRAVADO no servidor ao abrir (ação "abrirBau"),
// com idempotência: o baú sai da lista de pendentes e o prêmio fica guardado em `abertos`, então recarregar ou tocar duas vezes nunca paga duas vezes.
import type { Extras } from "./extras.ts";

export type OrigemBau = "dia" | "passo" | "meta" | "juntos";
export interface Bau { id: string; origem: OrigemBau; /** Data (AAAA-MM-DD) em que apareceu. */ dia: string }
export interface PremioBau { talentos: number; brasa: boolean }
export interface EstadoBaus {
  /** Baús que ainda não foram abertos (ficam salvos; abrem na cena ou no Tesouro). */
  pendentes: Bau[];
  /** Últimos baús abertos com o prêmio (para devolver o mesmo prêmio se o pedido se repetir). */
  abertos: { id: string; premio: PremioBau }[];
  /** Ids já concedidos (um baú com o mesmo id nunca é concedido duas vezes). */
  concedidos: string[];
  /** Data do último baú concedido (regra: nunca mais de 3 dias sem um). */
  ultimo: string | null;
}

export const CHANCE_BAU_PASSO = 0.25;
export const MAX_DIAS_SEM_BAU = 3;
export const TAMANHO_HISTORICO_BAU = 40;
export const TOQUES_PARA_ABRIR = 3;
const MAX_PENDENTES = 20;

export const baus = (e: Extras | undefined | null): EstadoBaus => ({ pendentes: [], abertos: [], concedidos: [], ultimo: null, ...(e?.baus ?? {}) });

const utc = (d: string) => { const [a, m, x] = d.split("-").map(Number); return Date.UTC(a, m - 1, x); };
const diffDias = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86_400_000);

/** Regra: pelo menos um baú a cada 3 dias. */
export const precisaDeBauPorSorte = (ultimo: string | null, hoje: string) => !ultimo || diffDias(ultimo, hoje) >= MAX_DIAS_SEM_BAU;

export interface EventoBau {
  hoje: string;
  /** Ação que fez o dia ficar completo (ganha sempre um baú). */
  completouDia?: boolean;
  /** Um passo (ler/orar/missão) acabou de ser marcado sem completar o dia: pode surgir um baú (1 em 4, ou garantido pela regra dos 3 dias). */
  passo?: boolean;
  /** Dia de meta (7, 30, 100...) batida agora. */
  meta?: number | null;
  /** Número de 0 a 1 para o sorteio do baú do passo. */
  sorteio?: number;
}

/** Concede os baús do evento. Devolve os extras novos e os baús que acabaram de aparecer. Idempotente pelos ids. */
export function concederBaus(extras: Extras | undefined | null, ev: EventoBau): { extras: Extras; novos: Bau[] } {
  const b = baus(extras);
  const novos: Bau[] = [];
  const tentar = (id: string, origem: OrigemBau) => {
    if (b.concedidos.includes(id) || b.pendentes.some((x) => x.id === id) || b.abertos.some((x) => x.id === id)) return;
    novos.push({ id, origem, dia: ev.hoje });
  };
  if (ev.completouDia) tentar(`dia:${ev.hoje}`, "dia");
  if (ev.meta) tentar(`meta:${ev.meta}`, "meta");
  if (ev.passo && !ev.completouDia && (precisaDeBauPorSorte(b.ultimo, ev.hoje) || (ev.sorteio ?? 1) < CHANCE_BAU_PASSO)) tentar(`passo:${ev.hoje}`, "passo");
  if (!novos.length) return { extras: { ...(extras ?? {}) }, novos };
  const prox: EstadoBaus = {
    pendentes: [...b.pendentes, ...novos].slice(-MAX_PENDENTES),
    abertos: b.abertos,
    concedidos: [...b.concedidos, ...novos.map((n) => n.id)].slice(-TAMANHO_HISTORICO_BAU),
    ultimo: ev.hoje,
  };
  return { extras: { ...(extras ?? {}), baus: prox }, novos };
}

/** Baú avulso com id próprio (ex.: "juntos:<id>" do Devocional juntos). Idempotente pelo id, como concederBaus. */
export function concederBauAvulso(extras: Extras | undefined | null, id: string, origem: OrigemBau, hoje: string): { extras: Extras; novos: Bau[] } {
  const b = baus(extras);
  if (b.concedidos.includes(id) || b.pendentes.some((x) => x.id === id) || b.abertos.some((x) => x.id === id)) return { extras: { ...(extras ?? {}) }, novos: [] };
  const novo: Bau = { id, origem, dia: hoje };
  const prox: EstadoBaus = { pendentes: [...b.pendentes, novo].slice(-MAX_PENDENTES), abertos: b.abertos, concedidos: [...b.concedidos, id].slice(-TAMANHO_HISTORICO_BAU), ultimo: b.ultimo };
  return { extras: { ...(extras ?? {}), baus: prox }, novos: [novo] };
}

/** Prêmio do baú: 10 a 30 talentos; 1 vez em 5 vem também uma brasa (se as brasas estiverem cheias, a brasa vira +20 talentos). */
export function sortearPremioBau(rs: readonly number[], brasasCheias = false): PremioBau {
  const r = (i: number) => Math.min(0.999999, Math.max(0, rs[i] ?? 0.5));
  let talentos = 10 + Math.floor(r(0) * 21);
  let brasa = r(1) < 0.2;
  if (brasa && brasasCheias) { talentos += 20; brasa = false; }
  return { talentos, brasa };
}

export interface ResultadoAbrirBau { extras: Extras; premio: PremioBau | null; /** true = já tinha sido aberto: devolve o mesmo prêmio e NÃO paga de novo. */ repetido: boolean; erro?: string }

/** Abre um baú pendente. Pedido repetido (recarregou, tocou duas vezes) devolve o mesmo prêmio sem pagar. */
export function abrirBauPendente(extras: Extras | undefined | null, id: string, rs: readonly number[], brasasCheias: boolean): ResultadoAbrirBau {
  const b = baus(extras);
  const ja = b.abertos.find((x) => x.id === id);
  if (ja) return { extras: { ...(extras ?? {}) }, premio: ja.premio, repetido: true };
  if (!b.pendentes.some((x) => x.id === id)) return { extras: { ...(extras ?? {}) }, premio: null, repetido: false, erro: "Este baú não existe mais." };
  const premio = sortearPremioBau(rs, brasasCheias);
  const prox: EstadoBaus = { ...b, pendentes: b.pendentes.filter((x) => x.id !== id), abertos: [...b.abertos, { id, premio }].slice(-TAMANHO_HISTORICO_BAU) };
  return { extras: { ...(extras ?? {}), baus: prox }, premio, repetido: false };
}

/** Quantos baús esperam (Tesouro: "1 baú para abrir"). */
export const contarBaus = (e: Extras | undefined | null): number => baus(e).pendentes.length;
export const textoBausParaAbrir = (n: number): string => (n === 1 ? "1 baú para abrir" : `${n} baús para abrir`);
