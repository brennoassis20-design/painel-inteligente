// Cria as fotos do estoque inicial (lib/photo-topics.ts) e guarda em public/produto/fotos. GASTA a chave de IA do painel:
// ~US$ 0,034 por foto. Só roda com OK do Brenno. Foto que já existe não é refeita.
// Uso: colar a chave em .env.fotos.local (fora do Git) e rodar:
// node --env-file=.env.fotos.local --experimental-strip-types --import ./demonstracao/alias.mjs demonstracao/criar-fotos.mjs confeitaria
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
const { photoTopics, topicPhotoIds } = await import("../lib/photo-topics.ts");
const { photoBankDeps } = await import("../lib/photo-bank.ts");
const chave = /^sk-or-/.test(process.env.OPENROUTER_API_KEY || "");
console.log("chave utilizável:", chave);
if (!chave) process.exit(1);
for (const nome of process.argv.slice(2)) {
  const assunto = photoTopics.find((t) => t.id === nome);
  if (!assunto) { console.log("assunto não existe:", nome); continue; }
  await Promise.all(topicPhotoIds(nome).map(async (id, i) => {
    const arquivo = new URL(`../public/produto/fotos/${id}.jpg`, import.meta.url);
    if (existsSync(arquivo)) return console.log("já existe", id);
    try { const foto = await photoBankDeps.create(assunto.scenes[i]); await writeFile(arquivo, foto); console.log("criada", id, `${Math.round(foto.length / 1024)} KB`); }
    catch (erro) { console.log("falhou", id, String(erro.message).slice(0, 200)); }
  }));
}
