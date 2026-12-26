// Grade do ano: lê grade.txt (tema|referências) e devolve os dias 22 a 365 com o texto tirado da Bíblia do próprio app.
import { readFileSync } from "node:fs";
const raiz = new URL("../../", import.meta.url);
const ler = (p) => readFileSync(new URL(p, raiz), "utf8");
const indice = JSON.parse(ler("public/chama-acesa/biblia/indice.json"));
const correcoes = JSON.parse(ler("scripts/chama-devocional/correcoes.json"));
const livros = new Map();
export function textoDaReferencia(ref) {
  const m = ref.match(/^(.+?) (\d+):(\d+)(?:-(\d+))?$/);
  const l = m && indice.find((x) => x.nome === m[1]);
  if (!l) throw new Error(`Livro não encontrado: ${ref}`);
  if (!livros.has(l.sigla)) livros.set(l.sigla, JSON.parse(ler(`public/chama-acesa/biblia/${l.sigla}.json`)));
  const cap = livros.get(l.sigla).capitulos[Number(m[2]) - 1] ?? [];
  const ini = Number(m[3]), fim = Number(m[4] ?? m[3]);
  const vs = cap.slice(ini - 1, fim);
  if (vs.length !== fim - ini + 1 || vs.some((v) => !v?.trim())) throw new Error(`Versículo não encontrado: ${ref}`);
  return limpar(vs.join(" "), ref);
}
/** Deixa o versículo pronto para a tela do devocional, sem mudar o sentido: tira os sinais de edição da Bíblia Livre (colchetes de
 *  palavra acrescentada, cabeçalho do salmo), acerta espaços e corrige erros de digitação evidentes da fonte (correcoes.json). */
function limpar(cru, ref) {
  let t = cru.replace(/[[\]]/g, "").replace(/\s+/g, " ").trim();
  if (/^Salmos /.test(ref)) t = t.replace(/^Para o regente\. Do servo .*? Ele disse: /, "").replace(/^(Salmo|Cântico|Bete)\b[^:]*: /, "");
  const trocas = correcoes[ref] ?? [];
  for (let i = 0; i < trocas.length; i += 2) {
    if (!t.includes(trocas[i])) throw new Error(`Correção não encontrada em ${ref}: ${trocas[i]}`);
    t = t.replace(trocas[i], trocas[i + 1]);
  }
  t = t.replace(/ +([,.;:?!])/g, "$1").replace(/([,;:?!])(?=\p{L})/gu, "$1 ").replace(/“ /g, "“").replace(/(\p{L})- (?=\p{L})/gu, "$1-").trim();
  return (t[0].toUpperCase() + t.slice(1)).replace(/[,;:]$/, ".");
}
export function montarGrade() {
  let dia = 22;
  return ler("scripts/chama-devocional/grade.txt").trim().split("\n").flatMap((linha, i) => {
    const [tema, refs] = linha.split("|");
    return refs.split(";").map((r) => ({ dia: dia++, semana: i + 1, tema, referencia: r.trim(), versiculo: textoDaReferencia(r.trim()) }));
  });
}
