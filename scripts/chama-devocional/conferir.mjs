// Confere os devocionais escritos. Uso: node conferir.mjs arquivo.json [arquivo2.json ...]
import { readFileSync } from "node:fs";
import { montarGrade } from "./grade.mjs";
const grade = new Map(montarGrade().map((g) => [g.dia, g]));
const semAc = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const erros = [], vistos = { titulo: new Map(), missao: new Map(), frase: new Map() };
const lista = process.argv.slice(2).flatMap((f) => JSON.parse(readFileSync(f, "utf8")));
const dias = new Set();
for (const d of lista) {
  const e = (m) => erros.push(`dia ${d.dia}: ${m}`);
  const g = grade.get(d.dia);
  if (!g) { e("fora da grade"); continue; }
  if (dias.has(d.dia)) e("dia repetido");
  dias.add(d.dia);
  const faixa = (c, a, b) => { const n = (d[c] ?? "").length; if (n < a || n > b) e(`${c} com ${n} caracteres (${a} a ${b})`); };
  faixa("titulo", 3, 40); faixa("reflexao", 400, 720); faixa("oracao", 150, 300); faixa("missao", 40, 165);
  if (!/Em nome de Jesus, amém\.$/.test(d.oracao)) e("oração sem o final padrão");
  const p = d.reflexao.split("\n\n").length; if (p < 3 || p > 5) e(`${p} parágrafos`);
  const tudo = [d.titulo, d.reflexao, d.oracao, d.missao, d.jejum ?? ""].join("\n");
  if (/[—–]/.test(tudo)) e("tem travessão");
  if (/\p{Extended_Pictographic}/u.test(tudo)) e("tem emoji");
  if (/\w\((a|o|as|os)\)/.test(tudo)) e("tem (a)/(o)");
  if (/\b(grego|hebraico|semana passada|ontem vimos)\b/i.test(tudo)) e("termo proibido");
  if (/\b(refeição|comida|almoço|jantar)\b/i.test(d.jejum ?? "") && !/saúde/.test(d.jejum)) e("jejum de comida sem ressalva de saúde");
  for (const m of d.reflexao.matchAll(/["“]([^"”]+)["”]/g)) if (!semAc(g.versiculo).includes(semAc(m[1]))) e(`aspas fora do texto do dia: "${m[1]}"`);
  for (const c of ["titulo", "missao"]) { const k = semAc(d[c]); if (vistos[c].has(k)) e(`${c} igual ao do dia ${vistos[c].get(k)}`); vistos[c].set(k, d.dia); }
  for (const f of (d.reflexao + " " + d.oracao + " " + d.missao).split(/[.!?\n]+/).map(semAc).filter((x) => x.length > 32)) {
    if (vistos.frase.has(f) && vistos.frase.get(f) !== d.dia) e(`frase repetida do dia ${vistos.frase.get(f)}: ${f}`); else vistos.frase.set(f, d.dia);
  }
}
console.log(`${lista.length} devocionais, ${lista.filter((d) => d.jejum).length} com jejum, ${erros.length} apontamentos`);
for (const x of erros) console.log("-", x);
process.exitCode = erros.length ? 1 : 0;
