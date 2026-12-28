import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import "../demonstracao/alias.mjs";

const { addCards, deliveredItems, matchPromise, normalizeCards, promisedItems, withoutFakePeople, withoutReadingInBody } = await import("../lib/product-promise.ts");
const { buildProduct, normalizeAiProduct } = await import("../lib/product-engine.ts");
const { isCreatedPhoto, isReadyTopic, photoTopicOf, photoTopics, topicPhotoIds } = await import("../lib/photo-topics.ts");
const { photoSubject, pickProductPhotos, productPhotoPath } = await import("../lib/product-photos.ts");
const { ensureProductPhotos, photoMonthlyLimit } = await import("../lib/photo-bank.ts");
const { buildProductEdition, renderProductHtml } = await import("../lib/product-edition.ts");

const ler = (nome) => JSON.parse(readFileSync(new URL(`../demonstracao/exemplos/${nome}.json`, import.meta.url), "utf8"));
const base = buildProduct("marmita", "Plano de 7 dias", "famílias", "Direto e popular");
const cartao = (n) => ({ title: `Receita ${n}`, a: ["1 ovo"], b: ["Misture."] });
const produto = (extra) => ({ ...base, title: "Plano com 6 receitas", subtitle: "Prático", promise: "Ter 6 receitas prontas", ...extra });

test("conta o que o título promete, sem confundir com dias, horas ou preço", () => {
  assert.deepEqual(promisedItems({ title: "14 Receitas em 2 Horas", subtitle: "7 dias", promise: "" }), { count: 14, noun: "receitas" });
  assert.equal(promisedItems({ title: "Plano de 7 dias por R$ 27", subtitle: "", promise: "" }).count, 0);
  assert.equal(promisedItems({ title: "21 recetas sin pan", subtitle: "", promise: "" }).count, 21);
});

test("exemplo das marmitas entrega as 14 receitas inteiras", () => {
  const marmitas = ler("marmitas");
  assert.equal(promisedItems(marmitas).count, 14);
  const cartoes = marmitas.productContent.flatMap((b) => b.cards || []);
  assert.equal(cartoes.length, 14);
  assert.equal(new Set(cartoes.map((c) => c.title)).size, 14);
  const html = renderProductHtml(marmitas, buildProductEdition(marmitas), {}, "", "pdf");
  for (const c of cartoes) for (const parte of [...c.a, ...c.b]) assert.ok(html.includes(parte.replace(/"/g, "&quot;")), parte);
});

test("itens que faltavam entram sem repetir e espalhados nas folhas do assunto", () => {
  const p = produto({ productContent: [{ title: "Compras", body: "x", task: "y" }, { title: "Receitas A", body: "x", task: "y", cards: [cartao(1), cartao(2)] }, { title: "Receitas B", body: "x", task: "y", cards: [cartao(3)] }] });
  const cheio = addCards(p, [cartao(3), cartao(4), cartao(5), cartao(6)], "receitas");
  assert.equal(deliveredItems(cheio), 6);
  assert.deepEqual(cheio.productContent.map((b) => b.cards?.length || 0), [0, 3, 3]);
  assert.equal(deliveredItems(p), 3, "não altera o original");
});

test("se ainda faltar, o número baixa em todos os textos", () => {
  const p = matchPromise(produto({ productContent: [{ title: "A", body: "Com 6 receitas e 2 receitas extras", task: "y", cards: [1, 2, 3, 4].map(cartao) }] }));
  assert.equal(p.title, "Plano com 4 receitas");
  assert.equal(p.promise, "Ter 4 receitas prontas");
  assert.equal(p.productContent[0].body, "Com 4 receitas e 2 receitas extras");
  const vazio = matchPromise(produto({ title: "6 receitas de bolo", productContent: [{ title: "A", body: "x", task: "y" }] }));
  assert.equal(vazio.title, "Receitas de bolo");
});

test("cartão malformado da IA não quebra o produto", () => {
  assert.deepEqual(normalizeCards([null, "x", { title: "Sem passos" }, { title: "Ok", a: "x", b: ["Faça."], badge: 3 }]), [{ title: "Ok", a: [], b: ["Faça."] }]);
});

test("texto novo sai sem depoimento inventado e sem 'guia'", () => {
  assert.equal(withoutFakePeople("Laura, de Bogotá, notó que gastaba menos.", true), "Una persona notó que gastaba menos.");
  assert.equal(withoutFakePeople("Comece hoje. Ana, de Porto Alegre, fez assim.", false), "Comece hoje. Uma pessoa fez assim.");
  assert.equal(withoutFakePeople("Arroz, feijão, carne", false), "Arroz, feijão, carne");
  assert.equal(withoutReadingInBody("Este plan es una guía general que te guía.", true), "Este plan es un método general que te guía.");
  assert.equal(withoutReadingInBody("Esta apostila e este guia. O livro de Salmos.", false), "Este método e este método. O livro de Salmos.");
  const p = normalizeAiProduct({ ...base, productContent: [{ title: "A", body: "Neste guia você aprende.", task: "Fazer", example: "Laura, de Recife, fez.", cards: [cartao(1)] }] }, base);
  assert.equal(p.productContent[0].body, "Neste método você aprende.");
  assert.equal(p.productContent[0].example, "Uma pessoa fez.");
  assert.equal(p.productContent[0].cards.length, 1);
});

test("exemplo em espanhol sem nome de gente e sem 'guía'", () => {
  assert.doesNotMatch(JSON.stringify(ler("desayunos-es")), /Laura|Mariana|Andrés|Javier|gu[ií]a/);
});

test("assunto sem foto no banco é reconhecido, e o que já tem foto não cria nada", () => {
  const de = (title, extra) => ({ ...base, title, subtitle: "Para vender mais", promise: "", ...extra });
  for (const [titulo, id] of [["Bolo de pote lucrativo", "confeitaria"], ["Treino em casa", "treino"], ["Rotina de cabelos", "beleza"], ["Adestre seu cachorro", "pets"], ["Horta em vasos", "plantas"], ["Festa infantil em casa", null]]) {
    if (id) { assert.equal(photoSubject(de(titulo)), "mesa", titulo); assert.equal(photoTopicOf(de(titulo)).id, id, titulo); }
    else assert.equal(photoSubject(de(titulo)), "crianca");
  }
  const cenas = ["Old acoustic guitar on a chair", "Hands on guitar strings", "Guitar picks on a table", "Guitar case by a window"];
  assert.equal(photoTopicOf({ title: "Toque suas músicas", subtitle: "", promise: "", photoTopic: "Violão", photoScenes: cenas }).id, "violao");
  assert.equal(photoTopicOf({ title: "Toque suas músicas", subtitle: "", promise: "", photoTopic: "../x", photoScenes: [] }), null);
  for (const t of photoTopics) assert.equal(t.scenes.length, 4, t.id);
});

const cenasDe = (nome) => [1, 2, 3, 4].map((n) => `${nome} on a wooden table, view ${n}`);
const violao = { ...ler("confeiteira"), title: "Toque suas músicas", subtitle: "Aprenda em casa, sem estresse", promise: "Tocar violão", photoTopic: "Violão", photoScenes: cenasDe("Guitar") };

const banco = (guardadas = []) => {
  const fotos = new Set(guardadas); let criadas = 0; let reservadas = 0;
  return { deps: { read: async (id) => (fotos.has(id) ? { bytes: Buffer.from("x"), type: "image/jpeg" } : null), save: async (id) => void fotos.add(id), reserve: async (n, limite) => (reservadas + n > limite ? false : ((reservadas += n), true)), create: async () => (criadas++, Buffer.from("x")) }, criadas: () => criadas };
};

test("criação vem desligada: sem limite configurado não cria nem cobra", async () => {
  delete process.env.PRODUCT_PHOTO_MONTHLY_LIMIT;
  assert.equal(photoMonthlyLimit(), 0);
  const b = banco();
  assert.deepEqual(await ensureProductPhotos(violao, b.deps), []);
  assert.equal(b.criadas(), 0);
});

test("ligada, cria 4 fotos uma vez só, reaproveita e respeita o limite do mês", async () => {
  const b = banco();
  const bolo = violao;
  assert.equal((await ensureProductPhotos(bolo, b.deps, 4)).length, 4);
  assert.equal((await ensureProductPhotos(bolo, b.deps, 4)).length, 4);
  assert.equal(b.criadas(), 4);
  assert.deepEqual(await ensureProductPhotos({ ...bolo, title: "Desenhe retratos", photoTopic: "Desenho", photoScenes: cenasDe("Pencil") }, b.deps, 4), []);
  assert.equal(b.criadas(), 4);
  assert.deepEqual(await ensureProductPhotos(ler("marmitas"), b.deps, 99), []);
  assert.equal(b.criadas(), 4);
});

test("se uma criação falha, usa as que deram certo", async () => {
  const b = banco(); let n = 0;
  const aviso = console.warn; console.warn = () => {};
  const ids = await ensureProductPhotos(violao, { ...b.deps, create: async () => { if (n++ === 1) throw new Error("falhou"); return Buffer.from("x"); } }, 10);
  console.warn = aviso;
  assert.equal(ids.length, 3);
});

test("produto com fotos criadas usa capa e folhas próprias; id estranho é ignorado", () => {
  const bolo = { ...ler("confeiteira"), photos: ["banco-violao-1", "banco-violao-2", "banco-violao-3", "banco-violao-4", "../../etc"] };
  const { cover, pages } = pickProductPhotos(bolo);
  assert.equal(cover.id, "banco-violao-1");
  assert.equal(pages.filter(Boolean).length, 3);
  assert.equal(productPhotoPath(cover.id), "/api/produto-foto/banco-violao-1");
  assert.ok(!isCreatedPhoto("banco-../x-1") && !isCreatedPhoto("trabalho-mesa"));
  assert.equal(pickProductPhotos({ ...bolo, photos: ["../../etc"] }).cover.id, "banco-confeitaria-1");
});

test("confeitaria já vem pronta no projeto: usa as 4 fotos sem criar nem cobrar", async () => {
  const b = banco();
  assert.deepEqual(await ensureProductPhotos(ler("confeiteira"), b.deps, 99), []);
  assert.equal(b.criadas(), 0);
  const { cover, pages } = pickProductPhotos(ler("confeiteira"));
  assert.deepEqual([cover, ...pages].filter(Boolean).map((foto) => foto.id).sort(), topicPhotoIds("confeitaria"));
  assert.equal(productPhotoPath(cover.id), "/produto/fotos/banco-confeitaria-1.jpg");
  assert.match(ler("confeiteira").productContent[pages.findIndex((foto) => foto?.id === "banco-confeitaria-4")].title, /ingredientes/i);
  for (const assunto of photoTopics.filter((t) => isReadyTopic(t.id))) for (const id of topicPhotoIds(assunto.id)) assert.ok(existsSync(new URL(`../public/produto/fotos/${id}.jpg`, import.meta.url)), id);
});

test("fotos prontas só entram quando o título ou o assunto do produto é aquele", () => {
  const capa = (extra) => pickProductPhotos({ ...ler("confeiteira"), subtitle: "", promise: "", ...extra }).cover.id;
  for (const [title, id] of [["Treino em casa", "treino"], ["Rotina de cabelos", "beleza"], ["Adestre seu cachorro", "pets"], ["Horta em vasos", "plantas"], ["Faxina sem sofrimento", "casa"], ["Festa com balões", "festa"], ["Dormir melhor", "saude"]]) assert.equal(capa({ title }), `banco-${id}-1`, title);
  assert.equal(capa({ title: "Cachos perfeitos", photoTopic: "Cabelos cacheados" }), "banco-beleza-1");
  assert.equal(capa({ title: "Toque suas músicas", subtitle: "Aprenda em casa, sem estresse" }), "trabalho-mesa");
});

test("dinheiro da casa usa as fotos de finanças; dinheiro de quem vende segue com as de trabalho", () => {
  const capa = (title) => pickProductPhotos({ ...ler("confeiteira"), title, subtitle: "", promise: "" }).cover.id;
  for (const title of ["Saia das Dívidas em 90 Dias", "Finanças da Casa", "Orçamento familiar sem briga", "Presupuesto familiar fácil", "Ahorra dinero cada mes"]) assert.equal(capa(title), "banco-financas-1", title);
  for (const title of ["Ganhe dinheiro com o celular", "Finanças para autônomos", "Orçamento que fecha", "Renda extra sem dívidas"]) assert.match(capa(title), /^trabalho-/, title);
  assert.equal(capa("Decoração de festa simples"), "banco-festa-1");
});

test("foto pronta de outra coisa do mesmo assunto não entra", () => {
  const fotos = (title) => { const { cover, pages } = pickProductPhotos({ ...ler("confeiteira"), title, subtitle: "", promise: "" }); return [cover, ...pages].filter(Boolean).map((foto) => foto.id); };
  const banco = (title) => fotos(title).filter((id) => id.startsWith("banco-")).sort();
  assert.equal(fotos("Velas artesanais do zero")[0], "banco-artesanato-3");
  assert.deepEqual(banco("Velas artesanais do zero"), ["banco-artesanato-3"]);
  assert.equal(fotos("Costura fácil")[0], "banco-artesanato-4");
  assert.deepEqual(banco("Crochê para iniciantes"), ["banco-artesanato-1", "banco-artesanato-2", "banco-artesanato-4"]);
  assert.deepEqual(banco("Sabonete artesanal"), []);
  assert.deepEqual(banco("Gato calmo em casa"), ["banco-pets-3", "banco-pets-4"]);
  assert.equal(fotos("Gato calmo em casa")[0], "banco-pets-3");
  assert.deepEqual(banco("Artesanato para iniciantes"), topicPhotoIds("artesanato"));
  for (const title of ["Velas artesanais do zero", "Costura fácil", "Gato calmo em casa"]) { const ids = fotos(title); assert.ok(ids.length >= 3 && new Set(ids).size === ids.length, title); }
});
