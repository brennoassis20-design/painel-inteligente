// Compartilhar versículos: texto da mensagem e quebra de linhas para a imagem. Lógica PURA (testável).
import { compactarVersiculos } from "./biblia-ia.ts";
import { nomeDoLivro } from "./biblia-estudo.ts";

export const LINK_PADRAO_CHAMA = "https://membros.bagencymidia.site/chama-acesa";
export const CHAMADA_COMPARTILHAR = "Leia todo dia no Chama Acesa";

export const referenciaVersos = (sigla: string, cap: number, numeros: number[]) =>
  `${nomeDoLivro(sigla)} ${cap}:${compactarVersiculos(numeros).replace(/-/g, "–")}`;

/** Corpo do versículo: um só = só o texto; vários = "16 texto 17 texto". */
export function corpoVersiculos(versos: [number, string][]): string {
  const ordem = [...versos].sort((a, b) => a[0] - b[0]);
  return ordem.length === 1 ? ordem[0][1].trim() : ordem.map(([n, t]) => `${n} ${t.trim()}`).join(" ");
}

/** Texto para WhatsApp/copiar: versículo, linha em branco, referência, linha em branco, chamada + link de convite do usuário. */
export function textoCompartilhar(sigla: string, cap: number, versos: [number, string][], link?: string | null): string {
  const ordem = [...versos].sort((a, b) => a[0] - b[0]);
  const ref = referenciaVersos(sigla, cap, ordem.map((v) => v[0]));
  const url = link && /^https?:\/\//.test(link) ? link : LINK_PADRAO_CHAMA;
  return `“${corpoVersiculos(ordem)}”\n\n${ref}\n\n${CHAMADA_COMPARTILHAR}:\n${url}`;
}

/** Link sem o "https://" para o rodapé da imagem. */
export const linkCurto = (link?: string | null) => (link && /^https?:\/\//.test(link) ? link : LINK_PADRAO_CHAMA).replace(/^https?:\/\//, "").replace(/\/$/, "");

/** Quebra o texto em linhas que cabem na largura (medidor = ctx.measureText). Palavra maior que a linha fica sozinha. */
export function quebrarLinhas(texto: string, largura: number, medir: (t: string) => number): string[] {
  const palavras = texto.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const tenta = atual ? `${atual} ${p}` : p;
    if (atual && medir(tenta) > largura) {
      linhas.push(atual);
      atual = p;
    } else atual = tenta;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/** Maior fonte (px) em que o texto cabe na altura disponível: versículo curto fica grande, longo encolhe. */
export function fonteDoCartao(texto: string, largura: number, altura: number, medirCom: (px: number) => (t: string) => number, max = 76, min = 34): number {
  for (let px = max; px >= min; px -= 2) {
    const n = quebrarLinhas(texto, largura, medirCom(px)).length;
    if (n * px * 1.45 <= altura) return px;
  }
  return min;
}
