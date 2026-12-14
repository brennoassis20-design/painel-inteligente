// Campanha "grátis + bate-papo": regras puras. node --test --experimental-strip-types tests/chama-acesa-campanha.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAMPANHA, TEXTO_CAMPANHA, chaveEnvio, ehEnvio, jaEnviado, quemRecebeNoite } from "../lib/chama-acesa/campanha.ts";

test("só existem dois envios e cada um tem chave própria", () => {
  assert.equal(ehEnvio("manha"), true);
  assert.equal(ehEnvio("noite"), true);
  assert.equal(ehEnvio("tarde"), false);
  assert.equal(ehEnvio(undefined), false);
  assert.notEqual(chaveEnvio("manha"), chaveEnvio("noite"));
  assert.ok(chaveEnvio("manha").startsWith(CAMPANHA));
});
test("idempotência: cada envio só sai uma vez", () => {
  assert.equal(jaEnviado([], "manha"), false);
  assert.equal(jaEnviado([chaveEnvio("manha")], "manha"), true);
  assert.equal(jaEnviado([chaveEnvio("manha")], "noite"), false); // a noite ainda sai
  assert.equal(jaEnviado(["outra-campanha:manha"], "manha"), false);
});
test("noite: só quem NÃO acendeu hoje (ou sem perfil)", () => {
  const hoje = "2026-12-14";
  const pessoas = [{ id: "a", email: "a@x.com" }, { id: "b", email: "b@x.com" }, { id: "c", email: "c@x.com" }, { id: "d", email: "d@x.com" }];
  const ultima = new Map([["a", hoje], ["b", "2026-12-13"], ["c", null]]); // d sem perfil
  assert.deepEqual(quemRecebeNoite(pessoas, ultima, hoje).map((p) => p.id), ["b", "c", "d"]);
  assert.equal(quemRecebeNoite(pessoas, new Map(pessoas.map((p) => [p.id, hoje])), hoje).length, 0);
});
test("textos da campanha", () => {
  assert.equal(TEXTO_CAMPANHA.manha.titulo, "Chama Acesa agora é gratuito — e tem bate-papo 💬");
  assert.match(TEXTO_CAMPANHA.manha.corpo, /mensagem, um áudio ou uma foto/);
  assert.equal(TEXTO_CAMPANHA.noite.titulo, "Seus irmãos estão conversando 🔥");
  assert.match(TEXTO_CAMPANHA.noite.corpo, /Leva 5 minutos\.$/);
});
