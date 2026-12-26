// Tela nova (deste Mac) ligada ao servidor que está no ar: o pedido é REAL e gasta 1 produto do mês da conta.
// Uso: node demonstracao/conta-real.mjs e abrir http://localhost:4314. Não guarda nem mostra senha ou token.
import http from "node:http";
import https from "node:https";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const destino = "painelinteligente.bagencymidia.site";
const app = spawn("node_modules/.bin/next", ["start", "-H", "127.0.0.1", "-p", "4315"], { cwd: fileURLToPath(new URL("..", import.meta.url)), stdio: "ignore" });
for (const sinal of ["SIGINT", "SIGTERM"]) process.on(sinal, () => { app.kill(); process.exit(); });

http.createServer((req, res) => {
  const api = req.url.startsWith("/api/");
  const headers = { ...req.headers };
  if (api) {
    headers.host = destino;
    if (headers.origin) headers.origin = `https://${destino}`;
    if (headers.referer) headers.referer = `https://${destino}/`;
  }
  const inicio = Date.now();
  const saida = (api ? https : http).request(api ? { host: destino, path: req.url, method: req.method, headers } : { host: "127.0.0.1", port: 4315, path: req.url, method: req.method, headers }, (r) => {
    if (api) console.log(req.method, req.url.split("?")[0], r.statusCode, `${((Date.now() - inicio) / 1000).toFixed(1)}s`);
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  saida.on("error", () => { res.writeHead(502); res.end(); });
  req.pipe(saida);
}).listen(4314, "127.0.0.1", () => console.log("Conta real em http://localhost:4314"));
