// Bíblia nova (busca aberta, marcações, compartilhar, estudo com notas): node --test --experimental-strip-types tests/chama-acesa-biblia-nova.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buscarPalavra, filtrarVersiculos, interpretarBusca } from "../lib/chama-acesa/biblia-busca.ts";
import { agruparMarcados, contarPorCor, CORES_PALETA, livrosMaisLidos, marcasDoCapitulo } from "../lib/chama-acesa/biblia-marcas.ts";
import { corpoVersiculos, fonteDoCartao, LINK_PADRAO_CHAMA, linkCurto, quebrarLinhas, textoCompartilhar } from "../lib/chama-acesa/biblia-compartilhar.ts";
import { aplicarBiblia, estadoBibliaVazio } from "../lib/chama-acesa/biblia-estudo.ts";
import { ancoraDoEstudo, ehEstudo, estudoParaTexto, estudoMock, montarPromptEstudo, normalizarEstudo, TEMA_ESTUDO, validarIdsEstudo } from "../lib/chama-acesa/biblia-notas-ia.ts";
import { criarBibliaLocal } from "../lib/chama-acesa/armazem-biblia.ts";

const indice = JSON.parse(readFileSync(new URL("../public/chama-acesa/biblia/indice.json", import.meta.url), "utf8"));
const cap1 = (q) => interpretarBusca(indice, q).capitulos[0];

test("busca: 'jo 3', 'joao 3:16', '1jo 3', 'sl23'", () => {
  assert.deepEqual(cap1("jo 3"), { sigla: "joh", nome: "João", cap: 3 });
  assert.deepEqual(cap1("joao 3:16"), { sigla: "joh", nome: "João", cap: 3, versiculo: 16 });
  assert.deepEqual(cap1("João 3:16"), { sigla: "joh", nome: "João", cap: 3, versiculo: 16 });
  assert.deepEqual(cap1("1jo 3"), { sigla: "1jo", nome: "1 João", cap: 3 });
  assert.deepEqual(cap1("1 jo 3"), { sigla: "1jo", nome: "1 João", cap: 3 });
  assert.deepEqual(cap1("sl23"), { sigla: "psa", nome: "Salmos", cap: 23 });
  assert.deepEqual(cap1("sl 23"), { sigla: "psa", nome: "Salmos", cap: 23 });
  assert.deepEqual(cap1("salmo 119"), { sigla: "psa", nome: "Salmos", cap: 119 });
  assert.equal(cap1("gn 1").sigla, "gen");
  assert.equal(cap1("ap 22").sigla, "rev");
  assert.equal(cap1("rm 8:28").versiculo, 28);
  assert.equal(cap1("1 corintios 13").sigla, "1co");
});

test("busca: sem acento, maiúsculas e nome parcial", () => {
  assert.equal(interpretarBusca(indice, "GENESIS").livros[0].sigla, "gen");
  assert.equal(interpretarBusca(indice, "efésios").livros[0].sigla, "eph");
  assert.equal(interpretarBusca(indice, "corint").livros.length, 2);
  assert.equal(interpretarBusca(indice, "tess").livros.length, 2);
  assert.equal(interpretarBusca(indice, "").livros.length, 66);
  // capítulo que não existe no livro não vira resultado
  assert.equal(interpretarBusca(indice, "jo 99").capitulos.length, 0);
  assert.equal(interpretarBusca(indice, "oba 2").capitulos.length, 0);
});

test("busca: 'jo' põe João antes de Jó e Jonas", () => {
  const r = interpretarBusca(indice, "jo");
  assert.equal(r.livros[0].sigla, "joh");
  assert.ok(r.livros.some((l) => l.sigla === "job"));
  assert.ok(r.livros.some((l) => l.sigla === "jon"));
});

test("busca: palavra solta oferece busca nos versículos; referência não", () => {
  assert.equal(interpretarBusca(indice, "esperança").palavra, "esperança");
  assert.equal(interpretarBusca(indice, "jo 3").palavra, "");
  assert.equal(interpretarBusca(indice, "ab").palavra, "");
  assert.equal(interpretarBusca(indice, "amor de deus").palavra, "amor de deus");
});

test("busca por palavra: todas as palavras, sem acento; total conta tudo e a lista respeita o máximo", () => {
  const livros = [{ sigla: "joh", nome: "João", capitulos: [["No princípio era o Verbo", "Deus amou o mundo"], ["Amou até o fim"]] }];
  const r = buscarPalavra(livros, "AMOU");
  assert.equal(r.total, 2);
  assert.deepEqual(r.itens.map((i) => [i.cap, i.v]), [[1, 2], [2, 1]]);
  assert.equal(buscarPalavra(livros, "principio verbo").total, 1);
  assert.equal(buscarPalavra(livros, "amou", 1).itens.length, 1);
  assert.equal(buscarPalavra(livros, "am").total, 0, "menos de 3 letras não busca");
});

test("buscar versículo no capítulo: número rola, palavra filtra", () => {
  const vs = ["No princípio", "Deus amou", "o mundo"];
  assert.deepEqual(filtrarVersiculos(vs, ""), { tipo: "todos" });
  assert.deepEqual(filtrarVersiculos(vs, "2"), { tipo: "numero", v: 2 });
  assert.deepEqual(filtrarVersiculos(vs, "9"), { tipo: "numero", v: null });
  assert.deepEqual(filtrarVersiculos(vs, "MUNDO"), { tipo: "texto", numeros: [3] });
  assert.deepEqual(filtrarVersiculos(vs, "principio"), { tipo: "texto", numeros: [1] });
});

// ---------------------------------------------------------------- marcações

const ctx = { novoId: () => "x" };
const marcar = (e, versiculos, cor, sigla = "joh", cap = 3) => {
  const r = aplicarBiblia(e, { tipo: "destaque", sigla, cap, versiculos, cor }, "2026-12-13", ctx);
  assert.equal(r.erro, undefined, r.erro);
  return r.estado;
};

test("marcações: 4 cores, trocar a cor, tirar e voltar a abrir o capítulo (estado guardado)", () => {
  assert.deepEqual([...CORES_PALETA], ["amarelo", "laranja", "verde", "azul"]);
  let e = estadoBibliaVazio();
  e = marcar(e, [16, 17], "amarelo");
  assert.equal(marcasDoCapitulo(e.destaques, "joh", 3).get(16), "amarelo");
  e = marcar(e, [17], "azul");
  const m = marcasDoCapitulo(e.destaques, "joh", 3);
  assert.equal(m.get(16), "amarelo");
  assert.equal(m.get(17), "azul");
  e = marcar(e, [16, 17], null);
  assert.equal(marcasDoCapitulo(e.destaques, "joh", 3).size, 0);
  // outro capítulo não é afetado
  e = marcar(e, [1], "verde", "psa", 23);
  assert.equal(marcasDoCapitulo(e.destaques, "joh", 3).size, 0);
  assert.equal(marcasDoCapitulo(e.destaques, "psa", 23).get(1), "verde");
  // o que volta do servidor (JSON) reaparece igual
  const ida = JSON.parse(JSON.stringify(e));
  assert.equal(marcasDoCapitulo(ida.destaques, "psa", 23).get(1), "verde");
});

test("marcações: cor inválida e versículo vazio são recusados", () => {
  const e = estadoBibliaVazio();
  assert.ok(aplicarBiblia(e, { tipo: "destaque", sigla: "joh", cap: 3, versiculos: [1], cor: "roxo" }, "2026-12-13", ctx).erro);
  assert.ok(aplicarBiblia(e, { tipo: "destaque", sigla: "joh", cap: 3, versiculos: [], cor: "azul" }, "2026-12-13", ctx).erro);
  assert.ok(aplicarBiblia(e, { tipo: "destaque", sigla: "joh", cap: 99, versiculos: [1], cor: "azul" }, "2026-12-13", ctx).erro);
});

test("marcados: agrupa por livro (ordem da Bíblia), junta versículos seguidos e filtra por cor", () => {
  let e = estadoBibliaVazio();
  e = marcar(e, [16, 17, 18], "amarelo");
  e = marcar(e, [20], "amarelo");
  e = marcar(e, [19], "azul");
  e = marcar(e, [1, 2], "verde", "psa", 23);
  e = marcar(e, [5], "laranja", "gen", 1);
  const g = agruparMarcados(e.destaques);
  assert.deepEqual(g.map((x) => x.sigla), ["gen", "psa", "joh"]);
  const joao = g[2].trechos.map((t) => [t.vIni, t.vFim, t.cor]);
  assert.deepEqual(joao, [[16, 18, "amarelo"], [19, 19, "azul"], [20, 20, "amarelo"]]);
  assert.deepEqual(agruparMarcados(e.destaques, "verde").map((x) => x.sigla), ["psa"]);
  assert.deepEqual(contarPorCor(e.destaques), { amarelo: 4, azul: 1, verde: 2, laranja: 1 });
});

test("livros mais lidos: por capítulos lidos, empate pela ordem da Bíblia", () => {
  const siglas = indice.map((l) => l.sigla);
  assert.deepEqual(livrosMaisLidos({ joh: [1, 2, 3], psa: [1, 2, 3], gen: [1] }, siglas, 2), ["psa", "joh"]);
  assert.deepEqual(livrosMaisLidos({}, siglas), []);
});

// ---------------------------------------------------------------- compartilhar

test("texto de compartilhar: versículo, linha em branco, referência, linha em branco, chamada + link do convite", () => {
  const link = "https://membros.bagencymidia.site/chama-acesa/gratis?ref=ab12cd34";
  const t = textoCompartilhar("joh", 3, [[16, "Porque Deus amou o mundo."]], link);
  assert.equal(t, `“Porque Deus amou o mundo.”\n\nJoão 3:16\n\nLeia todo dia no Chama Acesa:\n${link}`);
  const v = textoCompartilhar("joh", 3, [[17, "B."], [16, "A."], [18, "C."]], link);
  assert.ok(v.startsWith("“16 A. 17 B. 18 C.”\n\nJoão 3:16–18\n\n"));
});

test("texto de compartilhar: sem link válido usa o endereço padrão", () => {
  assert.ok(textoCompartilhar("psa", 23, [[1, "O Senhor é o meu pastor."]], null).endsWith(`Chama Acesa:\n${LINK_PADRAO_CHAMA}`));
  assert.ok(textoCompartilhar("psa", 23, [[1, "x"]], "javascript:alert(1)").endsWith(LINK_PADRAO_CHAMA));
  assert.equal(linkCurto(null), "membros.bagencymidia.site/chama-acesa");
  assert.equal(corpoVersiculos([[2, "b"], [1, "a"]]), "1 a 2 b");
});

test("imagem: quebra de linhas cabe na largura e a fonte encolhe com o texto", () => {
  const medirCom = (px) => (t) => t.length * px * 0.5;
  const linhas = quebrarLinhas("um dois três quatro cinco seis sete", 100, (t) => t.length * 10);
  assert.ok(linhas.every((l) => l.length * 10 <= 100 || !l.includes(" ")));
  assert.equal(linhas.join(" "), "um dois três quatro cinco seis sete");
  const curto = fonteDoCartao("Jesus chorou.", 860, 1000, medirCom);
  const longo = fonteDoCartao("palavra ".repeat(120), 860, 1000, medirCom);
  assert.ok(curto > longo);
  assert.ok(longo >= 34 && curto <= 76);
});

// ---------------------------------------------------------------- estudo com notas

const nota = (id, sigla, cap, v, texto) => ({ id, sigla, cap, vIni: v, vFim: v, texto, tema: "", criado: "2026-12-10T10:00:00Z", atualizado: "2026-12-10T10:00:00Z" });

test("estudo: valida os ids, monta o pedido e normaliza a resposta da IA", () => {
  assert.equal(validarIdsEstudo([]).ok, false);
  assert.equal(validarIdsEstudo(Array.from({ length: 13 }, (_, i) => `n${i}`)).ok, false);
  assert.deepEqual(validarIdsEstudo(["a", "a", "b"]), { ok: true, ids: ["a", "b"] });
  const notas = [nota("a", "psa", 23, 1, "Nada me falta."), nota("b", "mat", 6, 33, "Buscar o Reino primeiro.")];
  const p = montarPromptEstudo(notas, (n) => (n.id === "a" ? "1 O Senhor é o meu pastor" : ""));
  assert.ok(p.user.includes("Salmos 23:1") && p.user.includes("Mateus 6:33") && p.user.includes("O Senhor é o meu pastor"));
  const e = normalizarEstudo({ tema: "Confiança", resumo: "Deus cuida.", versiculos: [{ ref: "Salmos 23:1", ideia: "Nada me falta" }, { ref: "" }], perguntas: ["Em que confio?", ""], oracao: "Senhor, guia-me." });
  assert.equal(e.versiculos.length, 1);
  assert.deepEqual(e.perguntas, ["Em que confio?"]);
  assert.equal(normalizarEstudo({ resumo: "sem tema" }), null);
  assert.equal(normalizarEstudo("lixo"), null);
});

test("estudo: vira texto, cabe numa nota, é reconhecido pelo tema e ancora na primeira nota", () => {
  const notas = [nota("a", "psa", 23, 1, "x"), nota("b", "mat", 6, 33, "y")];
  const t = estudoParaTexto(estudoMock(notas), notas);
  assert.ok(t.startsWith("Estudo de exemplo") && t.includes("Para pensar") && t.includes("Oração"));
  assert.ok(t.length <= 4000);
  const longo = estudoParaTexto({ tema: "T", resumo: "r".repeat(600), versiculos: [], perguntas: ["p".repeat(220)], oracao: "o".repeat(500) }, notas);
  assert.ok(longo.length <= 4000);
  assert.equal(ehEstudo({ tema: TEMA_ESTUDO }), true);
  assert.equal(ehEstudo({ tema: "Graça" }), false);
  assert.deepEqual(ancoraDoEstudo(notas), { sigla: "psa", cap: 23, vIni: 1, vFim: 1 });
});

test("estudo: o armazém local salva o estudo como nota e respeita o limite diário de IA", async () => {
  const mem = new Map();
  const st = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  let dia = "2026-12-13";
  const b = criarBibliaLocal("t", { storage: st, hoje: () => dia });
  await b.agir({ tipo: "nota", sigla: "psa", cap: 23, vIni: 1, vFim: 1, texto: "Nada me falta." });
  await b.agir({ tipo: "nota", sigla: "mat", cap: 6, vIni: 33, vFim: 33, texto: "Reino primeiro." });
  let p = await b.carregar();
  const ids = p.estado.notas.map((n) => n.id);
  const r = await b.estudo(ids);
  assert.equal(r.ok, true);
  assert.equal(r.restantes, p.ia.limite - 1);
  const salvo = await b.agir({ tipo: "nota", ...ancoraDoEstudo(p.estado.notas), texto: estudoParaTexto(r.estudo, p.estado.notas), tema: TEMA_ESTUDO });
  assert.equal(salvo.estado.notas.filter(ehEstudo).length, 1);
  assert.equal((await b.estudo([])).ok, false);
  for (let i = 0; i < p.ia.limite; i++) await b.estudo(ids);
  assert.equal((await b.estudo(ids)).ok, false, "passou do limite do dia");
  dia = "2026-12-14";
  assert.equal((await b.estudo(ids)).ok, true, "no dia seguinte o limite volta");
});
