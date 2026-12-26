import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("keeps the Painel Inteligente app ready for Vercel", async () => {
  const [layout, page, packageJson, vercelConfig] = await Promise.all([
    readFile(new URL("app/layout.tsx", root), "utf8"),
    readFile(new URL("app/page.tsx", root), "utf8"),
    readFile(new URL("package.json", root), "utf8"),
    readFile(new URL("vercel.json", root), "utf8"),
  ]);

  assert.match(layout, /title:\s*"Painel Inteligente"/);
  assert.match(page, /Entrar no painel/);
  assert.match(page, /Ideias que vendem/);
  assert.match(page, /Textos de venda/);
  assert.match(packageJson, /"build":\s*"next build --webpack"/);
  assert.match(packageJson, /"next":\s*"16\.4\.6"/);
  assert.match(vercelConfig, /"path":\s*"\/api\/trends\/refresh\?market=br"/);
  assert.match(vercelConfig, /"path":\s*"\/api\/trends\/refresh\?market=latam"/);
  assert.match(vercelConfig, /"path":\s*"\/api\/membros\/lembrete-acesso"/);
  assert.doesNotMatch(packageJson, /vinext|wrangler|@cloudflare\/vite-plugin/);

  await access(new URL(".next/BUILD_ID", root));
});
