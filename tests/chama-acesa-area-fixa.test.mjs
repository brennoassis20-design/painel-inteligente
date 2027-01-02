// Menu preso no meio da tela: node --test --experimental-strip-types tests/chama-acesa-area-fixa.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { abreTeclado, faltaNaTela, maiorAltura } from "../lib/chama-acesa/area-fixa.ts";

const cheia = maiorAltura({}, { largura: 390, altura: 844 });

test("teclado fechou e a área continuou encolhida (print do Brenno): devolve a diferença", () => {
  assert.equal(faltaNaTela(cheia, { largura: 390, altura: 535, digitando: false }), 309);
});
test("não mexe no que está certo", () => {
  assert.equal(faltaNaTela(cheia, { largura: 390, altura: 844, digitando: false }), 0);
  assert.equal(faltaNaTela(cheia, { largura: 390, altura: 535, digitando: true }), 0, "teclado aberto é normal");
  assert.equal(faltaNaTela(cheia, { largura: 390, altura: 790, digitando: false }), 0, "barra do sistema não é teclado");
});
test("virar o aparelho não confunde as alturas", () => {
  assert.equal(faltaNaTela(cheia, { largura: 844, altura: 390, digitando: false }), 0);
  const duas = maiorAltura(cheia, { largura: 844, altura: 390 });
  assert.equal(duas[390], 844);
  assert.equal(maiorAltura(duas, { largura: 390, altura: 535 })[390], 844, "a maior fica");
});
test("só campo de texto abre teclado", () => {
  assert.ok(abreTeclado("input", "text") && abreTeclado("input", "email") && abreTeclado("textarea"));
  assert.ok(!abreTeclado("input", "checkbox") && !abreTeclado("input", "file") && !abreTeclado("button"));
});
