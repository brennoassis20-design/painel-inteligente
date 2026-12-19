// Baú surpresa (estilo Duolingo). Regras PURAS: quando um baú aparece e o que ele tem dentro.
// O sorteio chega pronto do servidor (números de 0 a 1); o prêmio é decidido e GRAVADO no servidor ao abrir (ação "abrirBau"),
// com idempotência: o baú sai da lista de pendentes e o prêmio fica guardado em `abertos`, então recarregar ou tocar duas vezes nunca paga duas vezes.
import type { Extras } from "./extras.ts";

export type OrigemBau = "dia" | "passo" | "meta" | "juntos";
/** Raridade do baú (19/12): Comum, Bronze, Prata e Ouro. Baús antigos sem nível valem Comum. */
export type NivelBau = "comum" | "bronze" | "prata" | "ouro";
export const NIVEIS_BAU: readonly NivelBau[] = ["comum", "bronze", "prata", "ouro"];
export interface Bau { id: string; origem: OrigemBau; /** Data (AAAA-MM-DD) em que apareceu. */ dia: string; nivel?: NivelBau }
export interface PremioBau { talentos: number; brasa: boolean; nivel?: NivelBau }

/** Prêmio por nível: faixa de talentos e chance de brasa. */
export const PREMIO_NIVEL: Record<NivelBau, { min: number; max: number; brasa: number; nome: string }> = {
  comum: { min: 3, max: 6, brasa: 0, nome: "Comum" },
  bronze: { min: 8, max: 12, brasa: 0, nome: "Bronze" },
  prata: { min: 15, max: 25, brasa: 0.3, nome: "Prata" },
  ouro: { min: 40, max: 60, brasa: 1, nome: "Ouro" },
};
/** Brasa sorteada com as brasas cheias vira talentos. */
export const TALENTOS_NO_LUGAR_DA_BRASA_BAU = 10;

/** Sorteio do nível do baú do dia/passo: Comum 70%, Bronze 20%, Prata 8%, Ouro 2%. */
export function sortearNivelBau(r: number): NivelBau {
  const x = Math.min(0.999999, Math.max(0, r));
  return x < 0.7 ? "comum" : x < 0.9 ? "bronze" : x < 0.98 ? "prata" : "ouro";
}
/** Nível do baú pela origem: meta e devocional juntos valem Prata no mínimo; meta de 30 dias ou mais vale Ouro. */
export function nivelDoBau(origem: OrigemBau, r: number, meta?: number | null): NivelBau {
  if (origem === "meta") return (meta ?? 0) >= 30 ? "ouro" : "prata";
  const n = sortearNivelBau(r);
  if (origem === "juntos") return n === "ouro" ? "ouro" : "prata";
  return n;
}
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
/** Maior id de baú aceito ("juntos:<uuid>" tem 43). Era 40 e cortava o id do Devocional juntos (bug de 19/12). */
export const TAMANHO_MAX_ID_BAU = 80;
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
  /** Números de 0 a 1 para o nível do baú do dia e do passo. */
  sorteioNivel?: [number, number];
}

/** Concede os baús do evento. Devolve os extras novos e os baús que acabaram de aparecer. Idempotente pelos ids. */
export function concederBaus(extras: Extras | undefined | null, ev: EventoBau): { extras: Extras; novos: Bau[] } {
  const b = baus(extras);
  const novos: Bau[] = [];
  const tentar = (id: string, origem: OrigemBau, r: number) => {
    if (b.concedidos.includes(id) || b.pendentes.some((x) => x.id === id) || b.abertos.some((x) => x.id === id)) return;
    novos.push({ id, origem, dia: ev.hoje, nivel: nivelDoBau(origem, r, ev.meta) });
  };
  const [rDia, rPasso] = ev.sorteioNivel ?? [Math.random(), Math.random()];
  if (ev.completouDia) tentar(`dia:${ev.hoje}`, "dia", rDia);
  if (ev.meta) tentar(`meta:${ev.meta}`, "meta", 0);
  if (ev.passo && !ev.completouDia && (precisaDeBauPorSorte(b.ultimo, ev.hoje) || (ev.sorteio ?? 1) < CHANCE_BAU_PASSO)) tentar(`passo:${ev.hoje}`, "passo", rPasso);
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
export function concederBauAvulso(extras: Extras | undefined | null, id: string, origem: OrigemBau, hoje: string, sorteioNivel: number = Math.random()): { extras: Extras; novos: Bau[] } {
  const b = baus(extras);
  if (b.concedidos.includes(id) || b.pendentes.some((x) => x.id === id) || b.abertos.some((x) => x.id === id)) return { extras: { ...(extras ?? {}) }, novos: [] };
  const novo: Bau = { id, origem, dia: hoje, nivel: nivelDoBau(origem, sorteioNivel) };
  const prox: EstadoBaus = { pendentes: [...b.pendentes, novo].slice(-MAX_PENDENTES), abertos: b.abertos, concedidos: [...b.concedidos, id].slice(-TAMANHO_HISTORICO_BAU), ultimo: b.ultimo };
  return { extras: { ...(extras ?? {}), baus: prox }, novos: [novo] };
}

/** Prêmio do baú pelo nível (PREMIO_NIVEL). Brasa só no Prata (30%) e no Ouro (sempre); com as brasas cheias vira +10 talentos. */
export function sortearPremioBau(rs: readonly number[], brasasCheias = false, nivel: NivelBau = "comum"): PremioBau {
  const r = (i: number) => Math.min(0.999999, Math.max(0, rs[i] ?? 0.5));
  const f = PREMIO_NIVEL[nivel] ?? PREMIO_NIVEL.comum;
  let talentos = f.min + Math.floor(r(0) * (f.max - f.min + 1));
  let brasa = r(1) < f.brasa;
  if (brasa && brasasCheias) { talentos += TALENTOS_NO_LUGAR_DA_BRASA_BAU; brasa = false; }
  return { talentos, brasa, nivel };
}

export interface ResultadoAbrirBau { extras: Extras; premio: PremioBau | null; /** true = já tinha sido aberto: devolve o mesmo prêmio e NÃO paga de novo. */ repetido: boolean; erro?: string }

/** Abre um baú pendente. Pedido repetido (recarregou, tocou duas vezes) devolve o mesmo prêmio sem pagar. */
export function abrirBauPendente(extras: Extras | undefined | null, id: string, rs: readonly number[], brasasCheias: boolean): ResultadoAbrirBau {
  const b = baus(extras);
  const ja = b.abertos.find((x) => x.id === id);
  if (ja) return { extras: { ...(extras ?? {}) }, premio: ja.premio, repetido: true };
  const bau = b.pendentes.find((x) => x.id === id);
  if (!bau) return { extras: { ...(extras ?? {}) }, premio: null, repetido: false, erro: "Este baú não existe mais." };
  // Baús criados antes dos níveis: meta e juntos valem Prata (como os novos), o resto Comum.
  const nivel = bau.nivel ?? (bau.origem === "meta" || bau.origem === "juntos" ? "prata" : "comum");
  const premio = sortearPremioBau(rs, brasasCheias, nivel);
  const prox: EstadoBaus = { ...b, pendentes: b.pendentes.filter((x) => x.id !== id), abertos: [...b.abertos, { id, premio }].slice(-TAMANHO_HISTORICO_BAU) };
  return { extras: { ...(extras ?? {}), baus: prox }, premio, repetido: false };
}

/** Quantos baús esperam (Tesouro: "1 baú para abrir"). */
export const contarBaus = (e: Extras | undefined | null): number => baus(e).pendentes.length;
export const textoBausParaAbrir = (n: number): string => (n === 1 ? "1 baú para abrir" : `${n} baús para abrir`);
