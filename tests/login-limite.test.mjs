// node --test --experimental-strip-types tests/login-limite.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { LOGIN_MAX_EMAIL, LOGIN_MAX_IP, LOGIN_JANELA_MS, hashDoIp, ipDoPedido, podeTentarLogin } from "../lib/login-limite.ts";

const deps = (email, ip) => ({ falhasPorEmail: async () => email, falhasPorIp: async () => ip });

test("limite por e-mail: 4 erros passa, 5 bloqueia", async () => {
  assert.equal(await podeTentarLogin(deps(LOGIN_MAX_EMAIL - 1, 0), "a@b.com", "h"), true);
  assert.equal(await podeTentarLogin(deps(LOGIN_MAX_EMAIL, 0), "a@b.com", "h"), false);
});

test("limite por IP: 30 erros bloqueia; sem IP ignora", async () => {
  assert.equal(await podeTentarLogin(deps(0, LOGIN_MAX_IP), "a@b.com", "h"), false);
  assert.equal(await podeTentarLogin(deps(0, LOGIN_MAX_IP), "a@b.com", ""), true);
});

test("janela de 15 minutos e erro na contagem deixa passar", async () => {
  let desde = "";
  await podeTentarLogin({ falhasPorEmail: async (_e, d) => { desde = d; return 0; }, falhasPorIp: async () => 0 }, "a@b.com", "h", 1_000_000_000_000);
  assert.equal(desde, new Date(1_000_000_000_000 - LOGIN_JANELA_MS).toISOString());
  assert.equal(await podeTentarLogin({ falhasPorEmail: async () => { throw new Error("x"); }, falhasPorIp: async () => 0 }, "a@b.com", "h"), true);
});

test("IP: primeiro do x-forwarded-for, gravado só como hash", () => {
  assert.equal(ipDoPedido(new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } })), "1.2.3.4");
  const h = hashDoIp("1.2.3.4", "k");
  assert.equal(h, hashDoIp("1.2.3.4", "k"));
  assert.notEqual(h, hashDoIp("1.2.3.5", "k"));
  assert.ok(!h.includes("1.2.3.4") && h.length === 32);
  assert.equal(hashDoIp("", "k"), "");
});
