// Prévia do painel novo só neste Mac, com aluno fictício: nada chega ao banco, à IA ou à cobrança.
// Uso: node demonstracao/previa.mjs (depois de "npx next build --webpack") e abrir http://localhost:4312
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const app = spawn("node_modules/.bin/next", ["start", "-H", "127.0.0.1", "-p", "4313"], { cwd: raiz, stdio: "ignore" });
for (const sinal of ["SIGINT", "SIGTERM"]) process.on(sinal, () => { app.kill(); process.exit(); });

function aluno() {
  const chave = "previa-produtos";
  localStorage.setItem("painel-inteligente-session", "previa");
  const parte = (n) => ({ title: "Parte " + n, body: "Separe o que vai usar, siga a ordem e confira no final.", task: "Fazer a parte " + n + "." });
  const produto = (t) => ({ title: t, subtitle: "Exemplo da prévia, sem IA", promise: "Mostrar como o painel novo funciona.", modules: ["Começo", "Meio", "Fim"], productBlueprint: ["Passo a passo", "Lista para marcar"], productContent: [1, 2, 3, 4].map(parte), copyBlocks: { hook: "Texto de exemplo", headline: t, bullets: ["Direto", "Organizado"], cta: "Quero começar" }, salesPage: { headline: t, subheadline: "Exemplo", sections: [{ title: "O que vem", body: "Conteúdo de exemplo" }], cta: "Comprar" }, landingSections: ["Topo"], prompts: ["Prompt de exemplo"] });
  const ler = () => JSON.parse(localStorage.getItem(chave) || "[]");
  const uso = () => ({ productsUsed: ler().length, productsLimit: 5, copyEditsPerProductLimit: 5, copyUsage: {} });
  const real = window.fetch;
  window.fetch = async (url, opcoes) => {
    const u = String(url?.url || url);
    if (!u.includes("/api/")) return real(url, opcoes);
    const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json" } });
    if (u.includes("auth/me")) return json({ user: { name: "Aluno Exemplo", email: "aluno@exemplo.com" }, profile: { name: "Aluno Exemplo", access_status: "active", access_expires_at: "2027-12-26T12:00:00Z" }, usage: uso(), projects: ler(), updates: [] });
    if (u.includes("generate/product")) {
      if (ler().length >= 5) return json({ error: "Os 5 pedidos deste mês já foram usados." }, 403);
      await new Promise((r) => setTimeout(r, 7000));
      const nicho = String(JSON.parse(opcoes.body).niche || "Produto de exemplo");
      const project = { id: "p" + Date.now(), title: nicho[0].toUpperCase() + nicho.slice(1), created_at: new Date().toISOString() };
      project.payload = produto(project.title);
      localStorage.setItem(chave, JSON.stringify([project, ...ler()]));
      return json({ project, usage: uso(), product: project.payload });
    }
    if (u.includes("suggestions") && !opcoes?.method) return json({ suggestions: [], remaining: 5 });
    return json({ error: "Desligado na prévia: esta função usa a IA de verdade." }, 503);
  };
}

http.createServer((req, res) => {
  if (req.url.startsWith("/api/")) { res.writeHead(503); res.end(); return; }
  const headers = { ...req.headers }; delete headers["accept-encoding"];
  http.request({ host: "127.0.0.1", port: 4313, path: req.url, method: req.method, headers }, (r) => {
    if (!String(r.headers["content-type"]).includes("text/html")) { res.writeHead(r.statusCode, r.headers); r.pipe(res); return; }
    const partes = []; r.on("data", (p) => partes.push(p)); r.on("end", () => {
      const h = { ...r.headers }; delete h["content-length"]; delete h.etag;
      let html = Buffer.concat(partes).toString();
      if (req.url.split("?")[0] === "/") html = html.replace("<head>", `<head><script>(${aluno})()</script>`);
      res.writeHead(r.statusCode, h); res.end(html);
    });
  }).on("error", () => { res.writeHead(502); res.end("Abrindo a prévia. Recarregue em alguns segundos."); }).end();
}).listen(4312, "127.0.0.1", () => console.log("Prévia em http://localhost:4312"));
