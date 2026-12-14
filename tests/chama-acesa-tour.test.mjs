// Tour e novidades do sininho: node --test --experimental-strip-types tests/chama-acesa-tour.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarAcao, estadoVazio } from "../lib/chama-acesa/regras.ts";
import { NOVIDADES, contarNaoVistas, juntarVistas, lerNovidadesVistas, novidadesNaoVistas, todosIds } from "../lib/chama-acesa/novidades.ts";
import { PASSOS_TOUR, TOUR_VERSAO, lerTourVersao, telaDeAbertura, tourPendente } from "../lib/chama-acesa/tour.ts";

const HOJE = "2026-12-12";
const lista = [
  { id: "a", data: "2026-12-12", titulo: "A", texto: "x" },
  { id: "b", data: "2026-12-20", titulo: "B", texto: "y" },
];

test("novidades: tem o devocional em áudio de 12/12/2026 e ids únicos", () => {
  const audio = NOVIDADES.find((n) => /ouça o devocional/.test(n.titulo));
  assert.ok(audio);
  assert.equal(audio.data, "2026-12-12");
  assert.equal(audio.acao?.destino, "ouvir");
  assert.equal(new Set(NOVIDADES.map((n) => n.id)).size, NOVIDADES.length);
});

test("novidades: quem já usa o app vê todas como não vistas", () => {
  assert.equal(contarNaoVistas(lista, [], "2026-12-01"), 2);
  assert.deepEqual(novidadesNaoVistas(lista, ["a"], "2026-12-01").map((n) => n.id), ["b"]);
  assert.equal(contarNaoVistas(lista, ["a", "b"], "2026-12-01"), 0);
});

test("novidades: quem começou depois (ou no dia) da novidade não a vê como não vista", () => {
  assert.equal(contarNaoVistas(lista, [], "2026-12-12"), 1); // começou no dia de A: só B conta
  assert.equal(contarNaoVistas(lista, [], "2026-12-15"), 1);
  assert.equal(contarNaoVistas(lista, [], "2026-12-25"), 0);
  assert.equal(contarNaoVistas(lista, [], null), 0); // ainda não começou = novo
});

test("novidades: leitura do aparelho tolera lixo e a união não repete", () => {
  assert.deepEqual(lerNovidadesVistas('["a","b"]'), ["a", "b"]);
  assert.deepEqual(lerNovidadesVistas("lixo"), []);
  assert.deepEqual(lerNovidadesVistas(null), []);
  assert.deepEqual(lerNovidadesVistas("[1,\"a\"]"), ["a"]);
  assert.deepEqual(juntarVistas(["a"], ["a", "b"], undefined), ["a", "b"]);
});

test("tour: aparece uma vez por versão, em qualquer aparelho que já o viu", () => {
  assert.equal(tourPendente(0, undefined), true);
  assert.equal(tourPendente(TOUR_VERSAO, undefined), false); // viu neste aparelho
  assert.equal(tourPendente(0, TOUR_VERSAO), false); // viu em outro aparelho (perfil)
  assert.equal(tourPendente(1, undefined, 2), true); // versão nova: de novo
  assert.equal(lerTourVersao("1"), 1);
  assert.equal(lerTourVersao("x"), 0);
  assert.equal(lerTourVersao(null), 0);
});

test("tour: ordem da abertura (nada antes de carregar; cena prioritária antes do tour)", () => {
  const base = { carregado: true, cenaPrioritaria: false, tourPendente: true, naAbas: true };
  assert.equal(telaDeAbertura({ ...base, carregado: false }), null);
  assert.equal(telaDeAbertura({ ...base, cenaPrioritaria: true }), "cena");
  assert.equal(telaDeAbertura(base), "tour");
  assert.equal(telaDeAbertura({ ...base, tourPendente: false }), null);
  assert.equal(telaDeAbertura({ ...base, naAbas: false }), null); // dentro de outra tela, espera
  assert.equal(telaDeAbertura({ ...base, cenaPrioritaria: true, tourPendente: false }), "cena");
});

test("tour: 10 passos, o de metas diz que são automáticas, ids únicos", () => {
  assert.equal(PASSOS_TOUR.length, 10);
  assert.equal(new Set(PASSOS_TOUR.map((p) => p.id)).size, 10);
  const metas = PASSOS_TOUR.find((p) => p.id === "metas");
  assert.match(metas.texto, /contam sozinhas/);
  assert.equal(metas.aba, "hoje");
  assert.deepEqual(PASSOS_TOUR.filter((p) => p.alvo.some((a) => a.includes("nth-child"))).map((p) => p.id), ["biblia", "irmaos", "liga"]); // menu: Hoje · Bíblia · Comunidade · Bate-papo · Liga
});

test("ação visto: grava tour e novidades em extras, sem repetir nem baixar a versão", () => {
  let e = estadoVazio();
  e = aplicarAcao(e, { tipo: "visto", tour: 1, novidades: ["a", "b"] }, HOJE, true).estado;
  assert.equal(e.extras.tourVersao, 1);
  assert.deepEqual(e.extras.novidadesVistas, ["a", "b"]);
  e = aplicarAcao(e, { tipo: "visto", novidades: ["b", "c"] }, HOJE, true).estado;
  assert.deepEqual(e.extras.novidadesVistas, ["a", "b", "c"]);
  assert.equal(e.extras.tourVersao, 1);
  e = aplicarAcao(e, { tipo: "visto", tour: 0 }, HOJE, true).estado;
  assert.equal(e.extras.tourVersao, 1);
  assert.equal(todosIds(lista).length, 2);
});

// ---- passo de instalar o app por plataforma
import { visaoDeInstalacao } from "../lib/chama-acesa/instalar-regra.ts";
import { PASSO_INSTALAR, passosDoTour } from "../lib/chama-acesa/tour.ts";

const SIT = { plataformaApp: "web", instalado: false, sistema: "ios", navegadorInterno: false, iosNaoSafari: false };

test("instalar: iPhone no Safari ensina Compartilhar; Chrome/Instagram no iPhone manda abrir no Safari", () => {
  assert.equal(visaoDeInstalacao(SIT), "ios");
  assert.equal(visaoDeInstalacao({ ...SIT, iosNaoSafari: true }), "ios-outro");
  assert.equal(visaoDeInstalacao({ ...SIT, navegadorInterno: true }), "ios-outro");
});

test("instalar: Android no navegador ensina; app da Play Store, instalado e computador pulam", () => {
  assert.equal(visaoDeInstalacao({ ...SIT, sistema: "android" }), "android");
  assert.equal(visaoDeInstalacao({ ...SIT, sistema: "android", navegadorInterno: true }), "android-outro");
  assert.equal(visaoDeInstalacao({ ...SIT, sistema: "android", plataformaApp: "android" }), "nada");
  assert.equal(visaoDeInstalacao({ ...SIT, instalado: true }), "nada");
  assert.equal(visaoDeInstalacao({ ...SIT, sistema: "desktop" }), "nada");
});

test("tour: o passo de instalar é o PRIMEIRO só para quem ainda não instalou", () => {
  assert.equal(passosDoTour("ios")[0].id, PASSO_INSTALAR.id);
  assert.equal(passosDoTour("android")[0].instalar, true);
  assert.equal(passosDoTour("ios").length, PASSOS_TOUR.length + 1);
  assert.equal(passosDoTour("nada")[0].id, "boas-vindas");
  assert.equal(passosDoTour("nada").length, PASSOS_TOUR.length);
  assert.equal(TOUR_VERSAO, 1); // quem já viu o tour não vê de novo; o cartão do Hoje cobre esse caso
});
