// Passo do nome e aviso "ponha seu nome". node --test --experimental-strip-types tests/chama-acesa-nome.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { temNomeUtil, validarNome, primeiroNome } from "../lib/chama-acesa/conta.ts";
import { INTERVALO_AVISO_NOME_DIAS, MAX_AVISOS_NOME, HORA_AVISO_NOME, extrasComAvisoNome, quemRecebeAvisoNome } from "../lib/chama-acesa/lembretes.ts";

test("sem nome útil: vazio, e-mail e link caem em Membro; nome de verdade não", () => {
  assert.equal(temNomeUtil(null, ""), false);
  assert.equal(temNomeUtil("  ", undefined), false);
  assert.equal(temNomeUtil("ana@gmail.com"), false);
  assert.equal(temNomeUtil("https://x.com"), false);
  assert.equal(primeiroNome(""), "Membro");
  assert.equal(temNomeUtil("", "Maria Souza"), true);
  assert.equal(temNomeUtil("João"), true);
});
test("nome digitado: mínimo 2 letras, sem e-mail e sem link", () => {
  assert.equal(validarNome("A").ok, false);
  assert.equal(validarNome("ana@x.com").ok, false);
  assert.equal(validarNome("veja www.site.com").ok, false);
  assert.equal(validarNome("https://x").ok, false);
  assert.deepEqual(validarNome("  Ana   Paula "), { ok: true, nome: "Ana Paula" });
});

const P = (id, o = {}) => ({ user_id: id, nome: null, nome_exibicao: null, extras: null, ...o });
const todos = new Set(["a", "b", "c", "d", "e"]);
test("aviso do nome: só na hora certa, só quem tem aparelho e não tem nome", () => {
  const ps = [P("a"), P("b", { nome_exibicao: "Bia" }), P("c"), P("z")];
  assert.deepEqual(quemRecebeAvisoNome(ps, HORA_AVISO_NOME, "2026-12-14", todos, new Set()).map((p) => p.user_id), ["a", "c"]); // z sem aparelho, b tem nome
  assert.equal(quemRecebeAvisoNome(ps, "07", "2026-12-14", todos, new Set()).length, 0);
});
test("aviso do nome: 1 aviso por hora (quem já recebeu outro fica de fora)", () => {
  assert.deepEqual(quemRecebeAvisoNome([P("a"), P("c")], HORA_AVISO_NOME, "2026-12-14", todos, new Set(["a"])).map((p) => p.user_id), ["c"]);
});
test("aviso do nome: no máximo 1 a cada 3 dias e 3 vezes no total", () => {
  assert.equal(INTERVALO_AVISO_NOME_DIAS, 3);
  assert.equal(MAX_AVISOS_NOME, 3);
  const com = (ultimo, n) => P("a", { extras: { avisoNome: { ultimo, n } } });
  assert.equal(quemRecebeAvisoNome([com("2026-12-12", 1)], HORA_AVISO_NOME, "2026-12-14", todos, new Set()).length, 0); // 2 dias
  assert.equal(quemRecebeAvisoNome([com("2026-12-11", 1)], HORA_AVISO_NOME, "2026-12-14", todos, new Set()).length, 1); // 3 dias
  assert.equal(quemRecebeAvisoNome([com("2026-11-01", 3)], HORA_AVISO_NOME, "2026-12-14", todos, new Set()).length, 0); // já foram 3
  let e = null;
  for (let i = 0; i < 6; i++) e = extrasComAvisoNome(e, `2026-12-${10 + i}`);
  assert.equal(e.avisoNome.n, 3);
});
test("contar o aviso não apaga o resto do extras", () => {
  const e = extrasComAvisoNome({ talentos: 40, voto: null }, "2026-12-14");
  assert.equal(e.talentos, 40);
  assert.deepEqual(e.avisoNome, { ultimo: "2026-12-14", n: 1 });
});
