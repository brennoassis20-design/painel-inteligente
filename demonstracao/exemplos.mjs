// Gera os PDFs de exemplo com o mesmo código do servidor, sem IA, sem banco e sem login.
// Uso: node --experimental-strip-types --import ./demonstracao/alias.mjs demonstracao/exemplos.mjs <pasta de saída> [nomes]
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
const { renderProductPdf } = await import("../lib/pdf-render.ts");
const saida = process.argv[2];
const pasta = new URL("./exemplos/", import.meta.url);
const nomes = process.argv.slice(3).length ? process.argv.slice(3) : (await readdir(pasta)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
await mkdir(saida, { recursive: true });
await Promise.all(nomes.map(async (nome) => {
  const produto = JSON.parse(await readFile(new URL(`${nome}.json`, pasta), "utf8"));
  const inicio = Date.now();
  const pdf = await renderProductPdf(produto);
  await writeFile(path.join(saida, `${nome}.pdf`), pdf);
  console.log(nome, `${Math.round(pdf.length / 1024)} KB`, `${((Date.now() - inicio) / 1000).toFixed(1)} s`);
}));
