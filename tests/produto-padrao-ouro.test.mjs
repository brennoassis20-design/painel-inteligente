import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import "../demonstracao/alias.mjs";

const { buildProductEdition, coverTitle, renderProductHtml } = await import("../lib/product-edition.ts");
const { pickProductPhotos, productPhotos, photoSubject } = await import("../lib/product-photos.ts");
const { buildSalesPage } = await import("../lib/sales-page.ts");

const pasta = new URL("../demonstracao/exemplos/", import.meta.url);
const exemplos = Object.fromEntries(readdirSync(pasta).map((f) => [f.replace(".json", ""), JSON.parse(readFileSync(new URL(f, pasta), "utf8"))]));
const antigo = { title: "Organize sua rotina", subtitle: "Um passo por dia", promise: "Ter uma semana em ordem", modules: ["Começo"], productContent: [{ title: "Bloco 1: Comece", body: "Liste o que precisa fazer.", task: "Fazer a lista." }] };
const texto = (html) => html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").toLowerCase();
const montar = (p, modo) => renderProductHtml(p, buildProductEdition(p), {}, "", modo);

test("toda foto do banco existe no projeto e tem id único", () => {
  assert.equal(new Set(productPhotos.map((f) => f.id)).size, productPhotos.length);
  for (const foto of productPhotos) assert.ok(existsSync(new URL(`../public/produto/fotos/${foto.id}.jpg`, import.meta.url)), foto.id);
});

test("fotos são do assunto do produto e não se repetem", () => {
  for (const [nome, produto] of Object.entries(exemplos)) {
    const { cover, pages } = pickProductPhotos(produto);
    const ids = [cover, ...pages].filter(Boolean).map((f) => f.id);
    assert.ok(ids.length >= 2, nome);
    assert.equal(new Set(ids).size, ids.length, nome);
  }
  assert.equal(photoSubject(exemplos.marmitas), "comida");
  assert.equal(photoSubject(exemplos["desayunos-es"]), "comida");
  assert.equal(photoSubject(exemplos.devocional), "fe");
});

test("nenhum texto do produto se perde na diagramação", () => {
  for (const [nome, produto] of Object.entries({ ...exemplos, antigo })) {
    const saida = texto(montar(produto, "pdf"));
    for (const bloco of produto.productContent) {
      const partes = [bloco.body, bloco.tip, bloco.example, bloco.task, ...(bloco.points || []), ...(bloco.entries || []).flatMap((e) => [e.name, e.detail]), ...(bloco.table?.rows || []).flat()];
      for (const parte of partes.flatMap((v) => String(v || "").split(/\n+/)).map((v) => v.replace(/\s+/g, " ").trim().toLowerCase())
        // "[ ]" vira quadradinho de marcar na folha.
        .filter((v) => v && !/^\[\s*\]$/.test(v))) {
        assert.ok(saida.includes(parte), `${nome}: sumiu "${parte.slice(0, 80)}"`);
      }
    }
  }
});

test("textos fixos não chamam o produto de guia, ebook, apostila ou livro", () => {
  for (const modo of ["pdf", "editable", "preview"]) assert.doesNotMatch(texto(montar(antigo, modo)), /\b(guia|e-?book|apostila|livro)s?\b/);
});

test("prévia não leva script e o PDF e o editável levam o ajuste das folhas", () => {
  assert.doesNotMatch(montar(antigo, "preview"), /<script/i);
  assert.match(montar(antigo, "pdf"), /<script/i);
  assert.match(montar(antigo, "editable"), /<script/i);
});

test("texto do produto não vira código na folha", () => {
  const html = montar({ ...antigo, title: "<img src=x onerror=alert(1)> teste", productContent: [{ title: "<script>x</script>", body: "<b>oi</b>", task: "" }] }, "preview");
  assert.doesNotMatch(html, /<img src=x|<script>x/i);
});

test("título com dois pontos vira título e segunda linha", () => {
  assert.deepEqual(coverTitle("Kit Preço Certo: método simples"), { title: "Kit Preço Certo", highlight: "", second: "método simples" });
});

test("página de vendas do aluno usa a foto da capa e continua funcionando sem ela", () => {
  const foto = "data:image/jpeg;base64,AAAA";
  assert.ok(buildSalesPage(exemplos.marmitas, undefined, foto).includes(`src="${foto}"`));
  assert.doesNotMatch(buildSalesPage(exemplos.marmitas), /cover f"/);
});
