// Novidades do sininho: lista em novidades.json (itens novos entram NO TOPO), contagem do que a pessoa ainda não viu.
// Funções puras. O que já foi visto fica no aparelho (localStorage) e no perfil (extras.novidadesVistas).
import LISTA from "./novidades.json" with { type: "json" };

export type DestinoNovidade = "ouvir" | "tesouro" | "metas" | "jornada" | "liga" | "biblia" | "hoje" | "premium" | "irmaos" | "comunidade" | "batepapo" | "perfil" | "duelo";
export interface Novidade {
  id: string;
  /** AAAA-MM-DD em que a novidade saiu. */
  data: string;
  titulo: string;
  texto: string;
  acao?: { rotulo: string; destino: DestinoNovidade };
  /** Só aparece nesta plataforma (sem o campo = todas). */
  plataforma?: "android" | "web";
}

export const NOVIDADES: readonly Novidade[] = LISTA as Novidade[];
/** Novidades que valem para a plataforma (item com `plataforma` aparece só nela; sem o campo = todas). */
export const novidadesDaPlataforma = (itens: readonly Novidade[], plataforma: "web" | "android"): Novidade[] => itens.filter((n) => !n.plataforma || n.plataforma === plataforma);
export const CHAVE_NOVIDADES_VISTAS = "chama-novidades-vistas";

/** Lê a lista de ids vistos (JSON no localStorage); tolera lixo. */
export function lerNovidadesVistas(bruto: string | null): string[] {
  try {
    const v = JSON.parse(bruto ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** União sem repetição (aparelho + perfil). */
export function juntarVistas(...listas: (readonly string[] | undefined)[]): string[] {
  return [...new Set(listas.flatMap((l) => l ?? []))];
}

/**
 * Esta novidade vale para esta pessoa? Quem começou a jornada na data da novidade ou depois já a recebeu de cara
 * (o tour mostra tudo); quem ainda nem começou (inicio nulo) é tratado como novo.
 */
export function valeParaPessoa(n: Pick<Novidade, "data">, inicio: string | null): boolean {
  return Boolean(inicio) && (inicio as string) < n.data;
}

/** Novidades que a pessoa ainda não viu (na ordem da lista). */
export function novidadesNaoVistas(itens: readonly Novidade[], vistas: readonly string[], inicio: string | null): Novidade[] {
  return itens.filter((n) => !vistas.includes(n.id) && valeParaPessoa(n, inicio));
}

/** Número que soma no sininho. */
export function contarNaoVistas(itens: readonly Novidade[], vistas: readonly string[], inicio: string | null): number {
  return novidadesNaoVistas(itens, vistas, inicio).length;
}

/** Todos os ids (para marcar tudo como visto, ex.: ao terminar o tour). */
export function todosIds(itens: readonly Novidade[]): string[] {
  return itens.map((n) => n.id);
}
