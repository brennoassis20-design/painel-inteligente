import "../demonstracao/alias.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
Object.assign(process.env, { OPENROUTER_API_KEY: "sk-or-teste", BREVO_API_KEY: "teste", OWNER_ALERT_EMAIL: "dono@exemplo.test", SUPABASE_URL: "https://banco.test", SUPABASE_ANON_KEY: "a", SUPABASE_SERVICE_ROLE_KEY: "s" });
const { generateProductPayload } = await import("../lib/panel-server.ts");
const { aiFailureKind } = await import("../lib/owner-alert.ts");

const pedido = { niche: "Oração", productType: "Plano de 7 dias", audience: "católicos", tone: "Emocional" };
function simular(ia) {
  const emails = [], marcas = new Set(), outros = [];
  globalThis.fetch = async (url, init) => {
    url = String(url);
    if (url.includes("openrouter")) return ia();
    if (url.includes("brevo")) { emails.push(JSON.parse(init.body)); return new Response("{}", { status: 201 }); }
    if (url.includes("/banco/avisos/")) { const nova = !marcas.has(url); marcas.add(url); return new Response("{}", { status: nova ? 200 : 409 }); }
    outros.push(url); return new Response("{}", { status: 500 });
  };
  return { emails, outros };
}

test("IA sem crédito: não entrega texto padrão, não conta o motivo ao aluno e avisa o dono uma vez", async () => {
  const { emails, outros } = simular(() => new Response('{"error":{"message":"This request requires more credits","code":402}}', { status: 402 }));
  for (const extra of [{}, {}, { language: "es" }]) {
    await assert.rejects(generateProductPayload({ ...pedido, ...extra }), (erro) => /não foi gasto/.test(erro.message) && erro.message.length <= 120 && !/cr[eé]dit|openrouter|chave/i.test(erro.message));
  }
  assert.equal(emails.length, 1);
  assert.deepEqual(emails[0].to, [{ email: "dono@exemplo.test" }]);
  assert.match(emails[0].subject, /sem crédito/);
  assert.deepEqual(outros, []);
});

test("resposta pela metade também não vira produto", async () => {
  const { emails } = simular(() => new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: '{"title":"Só o título"}' } }] })}\n\ndata: [DONE]\n\n`, { headers: { "content-type": "text/event-stream" } }));
  await assert.rejects(generateProductPayload(pedido), /não foi gasto/);
  assert.equal(emails.length, 1);
});

test("sem e-mail do dono configurado, a falha segue igual e nada é enviado", async () => {
  const { emails } = simular(() => new Response("erro", { status: 500 }));
  const antes = process.env.OWNER_ALERT_EMAIL; delete process.env.OWNER_ALERT_EMAIL;
  await assert.rejects(generateProductPayload(pedido), /não foi gasto/);
  process.env.OWNER_ALERT_EMAIL = antes;
  assert.equal(emails.length, 0);
  assert.equal(aiFailureKind(new Error('{"error":{"code":401}}')), "chave");
});
