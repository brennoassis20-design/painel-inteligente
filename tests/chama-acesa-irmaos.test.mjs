// Telas B: feed global, convite = amizade nos dois sentidos, meta da semana. node --test --experimental-strip-types tests/chama-acesa-irmaos.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { filtrarFeedGlobal, paresDoConvite, podeReagirGlobal, podeVerNoFeedGlobal, relacaoCom, textoAvisoConvite } from "../lib/chama-acesa/amigos.ts";
import { codigoBonito, convitesParaAvisar, membroDesde, metaDaSemana } from "../lib/chama-acesa/meta-semana.ts";
import { criarAmigosLocal } from "../lib/chama-acesa/armazem-amigos.ts";

const R = (o = {}) => ({ seguindo: new Set(), seguidores: new Set(), bloqueei: new Set(), bloqueadoPor: new Set(), ...o });

test("convite aceito: follow mútuo (quem convidou <-> convidado) vira amigos", () => {
  const pares = paresDoConvite("ana", "bia");
  assert.deepEqual(pares, [{ seguidor: "ana", seguido: "bia" }, { seguidor: "bia", seguido: "ana" }]);
  const r = R({ seguindo: new Set(pares.filter((p) => p.seguidor === "ana").map((p) => p.seguido)), seguidores: new Set(pares.filter((p) => p.seguido === "ana").map((p) => p.seguidor)) });
  assert.equal(relacaoCom("ana", "bia", r), "amigos");
  assert.deepEqual(paresDoConvite("ana", "ana"), []);
  assert.deepEqual(paresDoConvite("", "bia"), []);
  assert.equal(textoAvisoConvite("Bia Souza"), "Bia aceitou seu convite. Agora vocês são amigos.");
});

test("aviso do convite: só novos, uma vez, e dentro da janela", () => {
  const am = [{ codigo: "aaaa1111", nome: "Bia", inicio: "2026-12-12" }, { codigo: "bbbb2222", nome: "Davi", inicio: "2026-10-01" }, { codigo: "cccc3333", nome: "Eli", inicio: null }];
  assert.deepEqual(convitesParaAvisar(am, [], "2026-12-13").map((c) => c.codigo), ["aaaa1111", "cccc3333"]);
  assert.deepEqual(convitesParaAvisar(am, ["convite:aaaa1111"], "2026-12-13").map((c) => c.codigo), ["cccc3333"]);
  assert.deepEqual(convitesParaAvisar(undefined, [], "2026-12-13"), []);
});

test("feed global: some quem escondeu o ranking (exceto amigo mútuo) e qualquer bloqueio; eu sempre apareço", () => {
  const mostra = { a: true, b: false, c: true, d: true, eu: false };
  const linhas = ["a", "b", "c", "d", "eu", "zz"].map((user_id) => ({ user_id }));
  const f = (r) => filtrarFeedGlobal(linhas, "eu", (id) => mostra[id], r).map((l) => l.user_id);
  assert.deepEqual(f(R()), ["a", "c", "d", "eu"]); // b escondeu; zz sem perfil
  assert.deepEqual(f(R({ bloqueei: new Set(["c"]), bloqueadoPor: new Set(["d"]) })), ["a", "eu"]);
  assert.deepEqual(f(R({ seguindo: new Set(["b"]), seguidores: new Set(["b"]) })), ["a", "b", "c", "d", "eu"]); // amigo mútuo aparece mesmo escondido
  assert.equal(podeVerNoFeedGlobal("eu", "b", false, R({ seguindo: new Set(["b"]) })), false); // só seguir não basta
});

test("reagir no feed global: qualquer um visível, nunca a si mesmo nem a bloqueado", () => {
  assert.equal(podeReagirGlobal("eu", "a", true, R()), true);
  assert.equal(podeReagirGlobal("eu", "eu", true, R()), false);
  assert.equal(podeReagirGlobal("eu", "a", true, R({ bloqueadoPor: new Set(["a"]) })), false);
  assert.equal(podeReagirGlobal("eu", "b", false, R()), false);
});

test("bancada: feedGlobal mostra quem não sigo (Elisa, Davi), esconde Carla (ranking off) até virar amiga mútua", async () => {
  const mem = new Map();
  const st = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const a = criarAmigosLocal("t", { storage: st, semear: true });
  const g = await a.feedGlobal();
  const nomes = new Set(g.itens.map((i) => i.quem.nome));
  assert.ok(nomes.has("Elisa") && nomes.has("Davi") && nomes.has("Ana"));
  assert.equal(nomes.has("Carla"), false);
  const elisa = g.itens.find((i) => i.quem.nome === "Elisa");
  assert.equal(elisa.relacao, "nenhuma");
  assert.equal(g.itens.find((i) => i.quem.nome === "Ana").relacao, "amigos");
  await a.agir({ tipo: "seguir", codigo: elisa.quem.codigo });
  assert.equal((await a.feedGlobal()).itens.find((i) => i.quem.nome === "Elisa").relacao, "seguindo");
  const r = await a.agir({ tipo: "reagir", feed: elisa.id, reacao: "aquecer" }); // reage a quem não é amigo
  assert.equal(r.reacoes.aquecer, 1);
  const am = await a.feed();
  assert.equal(am.itens.some((i) => i.quem.nome === "Davi"), false); // aba Amigos = só quem sigo
});

test("meta da semana: conta os dias de segunda a domingo, hoje entra antes de gravar", () => {
  const hoje = "2026-12-13"; // domingo; semana 07/12 a 13/12
  const m = metaDaSemana(["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-10"], hoje);
  assert.deepEqual({ f: m.feitos, meta: m.meta, pct: m.pct, b: m.batida }, { f: 3, meta: 5, pct: 60, b: false });
  const h = metaDaSemana(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"], hoje, true);
  assert.equal(h.batida, true);
  assert.equal(h.pct, 100);
});

test("perfil: membro desde e código de convite", () => {
  assert.equal(membroDesde("2026-11-05"), "Membro desde nov/2026");
  assert.equal(membroDesde(null), "Membro novo");
  assert.equal(codigoBonito("2fc45b7b"), "2FC4-5B7B");
});
