// node --test tests/membros-prompt.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { separarPrompt } from "../lib/membros-prompt.ts";

const PROMPT = "Anexei prints do meu perfil.\nMeu negócio: [O QUE VENDO]\n\nResponda:\n1. O que eu vendo?\n2. Para quem?";

test('aula com "Exemplo:": copia só o prompt, com as quebras de linha', () => {
  const r = separarPrompt(`Copie o prompt abaixo:\n\n${PROMPT}\n\nExemplo: O QUE VENDO = bolos.`);
  assert.deepEqual(r, { antes: "", prompt: PROMPT, exemplo: "Exemplo: O QUE VENDO = bolos." });
});

test('aula com "Exemplo de respostas:"', () => {
  const r = separarPrompt(`Copie o prompt abaixo:\n\n${PROMPT}\n\nExemplo de respostas: bolos · Sorocaba.`);
  assert.equal(r.prompt, PROMPT);
  assert.equal(r.exemplo, "Exemplo de respostas: bolos · Sorocaba.");
});

test("aula sem exemplo: tudo depois da instrução é o prompt", () => {
  assert.deepEqual(separarPrompt(`Copie o prompt abaixo:\n\n${PROMPT}\n`), { antes: "", prompt: PROMPT, exemplo: "" });
});

test("aula sem prompt continua como texto normal", () => {
  assert.equal(separarPrompt("1. Abra o ChatGPT.\n2. Copie o prompt inteiro, do começo ao fim."), null);
  assert.equal(separarPrompt("Copie o prompt abaixo:\n\nExemplo: nada."), null);
  assert.equal(separarPrompt(""), null);
  assert.equal(separarPrompt(null), null);
});

test('só a última linha "Exemplo:" fica de fora do prompt', () => {
  const r = separarPrompt("Copie o prompt abaixo:\n\nUse este formato.\nExemplo: tema | gancho\nFaça 5.\n\nExemplo: TEMA = bolo.");
  assert.equal(r.prompt, "Use este formato.\nExemplo: tema | gancho\nFaça 5.");
  assert.equal(r.exemplo, "Exemplo: TEMA = bolo.");
});

test("quebra de linha do Windows e texto antes da instrução", () => {
  const r = separarPrompt("Anexe o print.\r\nCopie o prompt abaixo:\r\n\r\nLinha 1\r\nLinha 2\r\n\r\nExemplo: x");
  assert.deepEqual(r, { antes: "Anexe o print.", prompt: "Linha 1\nLinha 2", exemplo: "Exemplo: x" });
});
