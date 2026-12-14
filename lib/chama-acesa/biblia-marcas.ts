// Marcações (marca-texto) da Bíblia: regras puras de agrupamento e de "livros mais lidos". As marcações em si ficam salvas no servidor
// por usuário (tabela chama_biblia_destaques, ação "destaque" de biblia-estudo.ts) e voltam em qualquer aparelho.
import { nomeDoLivro, ordemDoLivro, type CorDestaque, type Destaque } from "./biblia-estudo.ts";

/** As 4 cores oferecidas na tela (o "rosa" antigo continua aparecendo para quem já marcou com ele). */
export const CORES_PALETA: readonly CorDestaque[] = ["amarelo", "laranja", "verde", "azul"];

export interface TrechoMarcado { sigla: string; nome: string; cap: number; vIni: number; vFim: number; cor: CorDestaque }
export interface GrupoMarcados { sigla: string; nome: string; trechos: TrechoMarcado[] }

/** Versículos marcados de um capítulo: número → cor. */
export function marcasDoCapitulo(destaques: Destaque[], sigla: string, cap: number): Map<number, CorDestaque> {
  const m = new Map<number, CorDestaque>();
  for (const d of destaques) if (d.sigla === sigla && d.cap === cap) m.set(d.v, d.cor);
  return m;
}

/** Junta versículos seguidos da mesma cor num trecho só e agrupa por livro (ordem da Bíblia). `cor` filtra; null = todas. */
export function agruparMarcados(destaques: Destaque[], cor: CorDestaque | null = null): GrupoMarcados[] {
  const lista = destaques
    .filter((d) => !cor || d.cor === cor)
    .sort((a, b) => ordemDoLivro(a.sigla) - ordemDoLivro(b.sigla) || a.cap - b.cap || a.v - b.v);
  const grupos: GrupoMarcados[] = [];
  for (const d of lista) {
    let g = grupos[grupos.length - 1];
    if (!g || g.sigla !== d.sigla) {
      g = { sigla: d.sigla, nome: nomeDoLivro(d.sigla), trechos: [] };
      grupos.push(g);
    }
    const t = g.trechos[g.trechos.length - 1];
    if (t && t.cap === d.cap && t.cor === d.cor && t.vFim + 1 === d.v) t.vFim = d.v;
    else g.trechos.push({ sigla: d.sigla, nome: g.nome, cap: d.cap, vIni: d.v, vFim: d.v, cor: d.cor });
  }
  return grupos;
}

export const contarPorCor = (destaques: Destaque[]): Record<string, number> => {
  const c: Record<string, number> = {};
  for (const d of destaques) c[d.cor] = (c[d.cor] ?? 0) + 1;
  return c;
};

/** Livros com mais capítulos lidos (empate: ordem da Bíblia). */
export function livrosMaisLidos(lidos: Record<string, number[]>, siglas: string[], n = 6): string[] {
  return siglas
    .map((s) => ({ s, q: (lidos[s] ?? []).length }))
    .filter((x) => x.q > 0)
    .sort((a, b) => b.q - a.q || ordemDoLivro(a.s) - ordemDoLivro(b.s))
    .slice(0, n)
    .map((x) => x.s);
}
