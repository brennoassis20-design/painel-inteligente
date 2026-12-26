// Junta os textos escritos com a referência e o versículo da Bíblia do app e grava lib/chama-acesa/dias-ano.json.
// Uso: node scripts/chama-devocional/juntar.mjs parte-1.json parte-2.json ...
import { readFileSync, writeFileSync } from "node:fs";
import { montarGrade } from "./grade.mjs";
const textos = new Map(process.argv.slice(2).flatMap((f) => JSON.parse(readFileSync(f, "utf8"))).map((d) => [d.dia, d]));
const dias = montarGrade().map((g) => {
  const t = textos.get(g.dia);
  if (!t) throw new Error(`Falta o dia ${g.dia}`);
  return { dia: g.dia, titulo: t.titulo.trim(), referencia: g.referencia, versiculo: g.versiculo, reflexao: t.reflexao.trim(), oracao: t.oracao.trim(), missao: t.missao.trim(), jejum: t.jejum?.trim() || null, medalha: null };
});
writeFileSync(new URL("../../lib/chama-acesa/dias-ano.json", import.meta.url), JSON.stringify(dias, null, 1) + "\n");
console.log(`${dias.length} devocionais gravados`);
