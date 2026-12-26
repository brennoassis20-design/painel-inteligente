// Devocionais dos dias 22 a 365: um por dia, com o versículo igual ao da Bíblia do app, e a série que recomeça depois do 365.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalizarDias } from "../lib/chama-acesa/dias.ts";
import { diaDoConteudo, janelaDoAno } from "../lib/chama-acesa/continuo.ts";
import { posicaoDaReferencia } from "../lib/chama-acesa/pratica.ts";
import { textoDaReferencia } from "../scripts/chama-devocional/grade.mjs";

const ler = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const jornada = normalizarDias(ler("lib/chama-acesa/dias.json"));
const ano = normalizarDias(ler("lib/chama-acesa/dias-ano.json"), 22, 365);
const indice = ler("public/chama-acesa/biblia/indice.json");

test("365 dias seguidos, sem buraco e com tudo preenchido", () => {
  const todos = [...jornada, ...ano];
  assert.deepEqual(todos.map((d) => d.dia), Array.from({ length: 365 }, (_, i) => i + 1));
  for (const d of todos) for (const c of ["titulo", "referencia", "versiculo", "reflexao", "oracao", "missao"]) assert.ok(d[c].trim(), `dia ${d.dia} sem ${c}`);
});

test("versículos iguais aos da Bíblia do app, sem repetir passagem, título ou missão", () => {
  for (const d of ano) assert.equal(d.versiculo, textoDaReferencia(d.referencia), d.referencia);
  for (const c of ["referencia", "titulo", "missao"]) assert.equal(new Set(ano.map((d) => d[c])).size, ano.length, `${c} repetido`);
});

test("todo devocional (inclusive 1 a 21) abre a Bíblia no lugar certo", () => {
  for (const d of [...jornada, ...ano]) assert.ok(posicaoDaReferencia(d.referencia, indice), d.referencia);
});

test("depois do 365 a série recomeça no 22 e o ano inteiro não vai para o celular", () => {
  assert.deepEqual([22, 365, 366, 709, 710].map(diaDoConteudo), [22, 365, 22, 365, 22]);
  assert.deepEqual(janelaDoAno(ano, 5), []);
  assert.deepEqual(janelaDoAno(ano, 21).map((d) => d.dia), [22]);
  assert.deepEqual(janelaDoAno(ano, 100).map((d) => d.dia), [99, 100, 101]);
  const virada = janelaDoAno(ano, 366);
  assert.deepEqual(virada.map((d) => d.dia), [365, 366, 367]);
  assert.equal(virada[1].titulo, ano[0].titulo);
  for (let n = 21; n <= 1500; n += 1) assert.ok(janelaDoAno(ano, n).some((d) => d.dia === Math.max(n, 22)), `dia ${n}`);
});
