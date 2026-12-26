// Comentário livre da Comunidade (só Premium escreve; todos leem). Regras puras: valem no servidor e na tela.
export const MAX_COMENTARIO = 120;
/** Código gravado em chama_comentarios.frase quando o texto é da própria pessoa. Nunca use como frase pronta. */
export const FRASE_LIVRE = "livre";
/** Denúncias de pessoas diferentes que escondem o comentário até alguém da equipe revisar. */
export const DENUNCIAS_PARA_ESCONDER = 2;
export const LIMITE_LIVRES_POR_DIA = 40;

/** Começos de palavra (já sem acento, minúsculos). Só o que não tem uso comum nem bíblico, para não barrar comentário bom. */
const COMECOS = ["caralh", "buceta", "bucet", "piroca", "xoxot", "xerec", "punhet", "boquet", "siriric", "arrombad", "foder", "fodid", "fodase", "fodend", "fodeu", "cuzao", "cuzinh", "filhadaput", "filhodaput", "vagabund", "otari", "imbecil", "retardad", "pornograf", "putaria", "viadinh", "viadao", "babaca", "escrot"];
/** Palavras inteiras. */
const INTEIRAS = new Set(["puta", "putas", "puto", "putos", "porra", "porras", "merda", "merdas", "cu", "foda", "fodas", "fode", "fdp", "vsf", "vtnc", "vtmnc", "tnc", "pqp", "krl", "crl", "karalho", "viado", "viados", "bosta", "idiota", "idiotas", "vadia", "vadias", "corno", "cornos", "porno", "nudes", "xxx", "onlyfans"]);

const semAcento = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const TROCAS: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

function temOfensa(texto: string): boolean {
  const base = semAcento(texto);
  // Troca número/símbolo por letra só dentro de palavra que também tem letra ("p0rra"), para não mexer em referências.
  const lido = base.replace(/[a-z0-9@$!]+/g, (p) => (/[a-z]/.test(p) ? p.replace(/!+$/, "").replace(/[013457@$!]/g, (c) => TROCAS[c]) : p));
  let palavras = lido.split(/[^a-z]+/).filter(Boolean);
  // "p u t a" e "p.u.t.a": junta letras soltas seguidas.
  const soltas = lido.match(/(?<![a-z])[a-z](?:[\s._*-]+[a-z](?![a-z])){2,}/g) ?? [];
  palavras = [...palavras, ...soltas.map((s) => s.replace(/[^a-z]/g, ""))];
  return palavras.some((p) => {
    const curta = p.replace(/(.)\1+/g, "$1"); // "porrrra" vira "pora"
    return [p, curta].some((x) => INTEIRAS.has(x) || COMECOS.some((c) => x.startsWith(c))) || (/(.)\1\1/.test(p) && [...INTEIRAS].some((i) => i.length > 3 && i.replace(/(.)\1+/g, "$1") === curta));
  });
}

const LINK = /https?:|www\.|\b(?:wa|t)\.me\b|[a-z0-9-]\.(?:com|net|org|br|app|site|online|link|shop|store|club|info|xyz|ly|gg|tv)\b|\bponto\s+com\b/i;
const CONTATO = /(?:\d[\s().+-]*){8,}/;

/** Tira quebras de linha, caracteres invisíveis e pilhas de acentos; junta espaços. */
export function limparComentario(cru: unknown): string {
  return String(typeof cru === "string" ? cru : "").slice(0, 2000).normalize("NFC")
    .replace(/[\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, "")
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
    .replace(/(\p{M})\p{M}{2,}/gu, "$1")
    .replace(/\s+/g, " ").trim();
}
export const tamanhoComentario = (t: string): number => [...t].length;

export function validarComentario(cru: unknown): { ok: true; texto: string } | { ok: false; erro: string } {
  const texto = limparComentario(cru);
  if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(texto)) return { ok: false, erro: "Escreva o seu comentário." };
  if (tamanhoComentario(texto) > MAX_COMENTARIO) return { ok: false, erro: `Use até ${MAX_COMENTARIO} letras.` };
  if (LINK.test(texto)) return { ok: false, erro: "Links não são permitidos nos comentários." };
  if (/@/.test(texto) && !temOfensa(texto)) return { ok: false, erro: "Não coloque e-mail nem @ de rede social." };
  if (CONTATO.test(texto)) return { ok: false, erro: "Não coloque telefone nos comentários." };
  if (temOfensa(texto)) return { ok: false, erro: "Esse texto tem uma palavra que não combina com a Comunidade." };
  return { ok: true, texto };
}

export type DecisaoDenuncia = "manter" | "apagar" | "suspender";
export const DECISOES: readonly DecisaoDenuncia[] = ["manter", "apagar", "suspender"];
/** Item da fila de revisão (só administrador). `texto` só existe em comentário. */
export interface DenunciaFila { id: string; origem: "comentario" | "batepapo" | "perfil"; nome: string; texto: string | null; motivos: string[]; quantas: number; oculto: boolean; criado: string }
