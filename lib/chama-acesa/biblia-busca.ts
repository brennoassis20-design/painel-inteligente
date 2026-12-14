// Busca da Bíblia: entende "jo 3", "joão 3:16", "sl 23", "1 jo 3", sem acento e com abreviações comuns.
// Lógica PURA (sem tela). Também faz a busca por palavra nos versículos (texto já carregado no navegador).
export interface LivroBusca { sigla: string; nome: string; capitulos: number; testamento: "at" | "nt" }

export const semAcentoBusca = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const compacto = (s: string) => semAcentoBusca(s).replace(/[^a-z0-9]/g, "");

/** Abreviações (já sem acento e sem espaço). Os nomes completos e as siglas do índice entram sozinhos. */
export const ABREVIACOES: Record<string, string[]> = {
  gen: ["gn"], exo: ["ex", "exo"], lev: ["lv"], num: ["nm", "nu"], deu: ["dt"], jos: ["js"], jdg: ["jz", "jui"], rut: ["rt"],
  "1sa": ["1sm"], "2sa": ["2sm"], "1ki": ["1rs"], "2ki": ["2rs"], "1ch": ["1cr"], "2ch": ["2cr"],
  ezr: ["ed", "esd"], neh: ["ne"], est: ["et", "es"], job: ["jb"], psa: ["sl", "ps", "salmo"], pro: ["pv", "pr", "prov"], ecc: ["ec", "ecl"],
  sol: ["ct", "cantares", "canticos", "cantico", "cantaresdesalomao"], isa: ["is"], jer: ["jr"], lam: ["lm"], eze: ["ez"], dan: ["dn"],
  hos: ["os"], joe: ["jl"], amo: ["am"], oba: ["ob"], jon: ["jn"], mic: ["mq"], nah: ["na"], hab: ["hc"], zep: ["sf"], hag: ["ag"], zec: ["zc"], mal: ["ml"],
  mat: ["mt"], mar: ["mc", "mr"], luk: ["lc"], joh: ["jo"], act: ["at"], rom: ["rm"],
  "1co": ["1co"], "2co": ["2co"], gal: ["gl"], eph: ["ef"], phi: ["fp", "fl", "fil"], col: ["cl"],
  "1th": ["1ts"], "2th": ["2ts"], "1ti": ["1tm"], "2ti": ["2tm"], tit: ["tt"], phm: ["fm", "flm"], heb: ["hb"], jam: ["tg"],
  "1pe": ["1pe", "1pd"], "2pe": ["2pe", "2pd"], "1jo": ["1jo", "1jn"], "2jo": ["2jo", "2jn"], "3jo": ["3jo", "3jn"], jud: ["jd"], rev: ["ap", "apo"],
};

export interface ItemCapitulo { sigla: string; nome: string; cap: number; versiculo?: number }
export interface ResultadoBusca {
  /** Livros que combinam com o que foi digitado (melhores primeiro). */
  livros: LivroBusca[];
  /** Capítulos pedidos ("jo 3" → João 3), melhores primeiro. */
  capitulos: ItemCapitulo[];
  /** Texto para a busca por palavra nos versículos ("" quando o que foi digitado já é uma referência com capítulo). */
  palavra: string;
  /** O que foi digitado, sem acento. */
  consulta: string;
}

const PADRAO = /^((?:[123]\s*)?[a-z][a-z\s]*?)\s*(?:(\d{1,3})(?:\s*[:.,]\s*|\s+)(\d{1,3})|(\d{1,3}))?\s*$/;

function pontuar(l: LivroBusca, nome: string): number {
  const alias = ABREVIACOES[l.sigla] ?? [];
  const nomeC = compacto(l.nome);
  if (l.sigla === nome || alias.includes(nome)) return 0;
  if (nomeC === nome) return 1;
  if (nomeC.startsWith(nome)) return 2;
  if (alias.some((a) => a.length > 2 && a.startsWith(nome))) return 3;
  if (nome.length >= 3 && nomeC.includes(nome)) return 4;
  return -1;
}

export function interpretarBusca(livros: LivroBusca[], texto: string): ResultadoBusca {
  const consulta = semAcentoBusca(texto).replace(/\s+/g, " ");
  const vazio: ResultadoBusca = { livros: [], capitulos: [], palavra: "", consulta };
  if (!consulta) return { ...vazio, livros };
  const m = consulta.match(PADRAO);
  const palavraSolta = consulta.length >= 3 && !/^\d+$/.test(consulta) ? texto.trim().replace(/\s+/g, " ") : "";
  if (!m) return { ...vazio, palavra: palavraSolta };
  const nome = compacto(m[1]);
  const cap = m[2] ? Number(m[2]) : m[4] ? Number(m[4]) : 0;
  const verso = m[3] ? Number(m[3]) : 0;
  const achados = livros
    .map((l, i) => ({ l, i, p: pontuar(l, nome) }))
    .filter((x) => x.p >= 0)
    .sort((a, b) => a.p - b.p || a.i - b.i);
  const lista = achados.map((x) => x.l);
  const capitulos: ItemCapitulo[] = [];
  if (cap > 0) {
    const melhor = achados.length ? achados[0].p : 9;
    for (const x of achados) {
      if (melhor <= 1 && x.p > 1) continue;
      if (x.l.capitulos >= cap) capitulos.push({ sigla: x.l.sigla, nome: x.l.nome, cap, ...(verso ? { versiculo: verso } : {}) });
      if (capitulos.length >= 4) break;
    }
  }
  const ehReferencia = cap > 0 && capitulos.length > 0;
  return { livros: lista, capitulos, palavra: ehReferencia ? "" : palavraSolta, consulta };
}

// ---------------------------------------------------------------- busca por palavra

export interface TextoLivro { sigla: string; nome: string; capitulos: string[][] }
export interface AchadoPalavra { sigla: string; nome: string; cap: number; v: number; texto: string }
export interface ResultadoPalavra { total: number; itens: AchadoPalavra[] }

const normCache = new WeakMap<string[][], string[][]>();
const normalizado = (cap: string[][]) => {
  let n = normCache.get(cap);
  if (!n) { n = cap.map((vs) => vs.map((t) => semAcentoBusca(t))); normCache.set(cap, n); }
  return n;
};

/** Versículos que têm TODAS as palavras digitadas (sem acento, sem maiúsculas). `max` limita só a lista; `total` conta todos. */
export function buscarPalavra(livros: TextoLivro[], termo: string, max = 80): ResultadoPalavra {
  const palavras = semAcentoBusca(termo).split(/\s+/).filter(Boolean);
  if (!palavras.length || palavras.join("").length < 3) return { total: 0, itens: [] };
  let total = 0;
  const itens: AchadoPalavra[] = [];
  for (const livro of livros) {
    const norm = normalizado(livro.capitulos);
    livro.capitulos.forEach((versos, ci) => {
      versos.forEach((v, vi) => {
        const n = norm[ci][vi];
        if (palavras.every((p) => n.includes(p))) {
          total++;
          if (itens.length < max) itens.push({ sigla: livro.sigla, nome: livro.nome, cap: ci + 1, v: vi + 1, texto: v });
        }
      });
    });
  }
  return { total, itens };
}

/** Versículos do capítulo que combinam com o campo "Buscar versículo neste capítulo": número = vai até ele; texto = filtra. */
export function filtrarVersiculos(versos: string[], termo: string): { tipo: "todos" } | { tipo: "numero"; v: number | null } | { tipo: "texto"; numeros: number[] } {
  const t = semAcentoBusca(termo);
  if (!t) return { tipo: "todos" };
  if (/^\d+$/.test(t)) {
    const v = Number(t);
    return { tipo: "numero", v: v >= 1 && v <= versos.length ? v : null };
  }
  const palavras = t.split(/\s+/);
  const numeros = versos.map((x, i) => ({ n: semAcentoBusca(x), i: i + 1 })).filter((x) => palavras.every((p) => x.n.includes(p))).map((x) => x.i);
  return { tipo: "texto", numeros };
}
