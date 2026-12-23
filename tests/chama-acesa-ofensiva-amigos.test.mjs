// Ofensiva com amigos (Friend Streak do Duolingo): node --test --experimental-strip-types tests/chama-acesa-ofensiva-amigos.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_OFENSIVAS, MARCOS_AMIGOS, PREMIO_MARCO_AMIGOS, INTERVALO_LEMBRAR_MS, avancar, cartao, chaveMarco, diasAtuais, marcosAPagar, pagarMarcos,
  parOrdenado, podeConvidar, podeLembrar, proximoMarco, textoMarco, textoConvite,
} from "../lib/chama-acesa/ofensiva-amigos.ts";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const base = (x = {}) => ({ id: "of1", a: A, b: B, convidou: A, status: "ativa", dias: 0, ultimo_dia: null, recorde: 0, marcos: [], lembretes: {}, ...x });

test("par ordenado: a mesma dupla sempre na mesma linha", () => {
  assert.deepEqual(parOrdenado(B, A), { a: A, b: B });
  assert.deepEqual(parOrdenado(A, B), { a: A, b: B });
});

test("conta +1 só quando os dois fazem no mesmo dia, uma vez por dia", () => {
  const o = base();
  assert.equal(avancar(o, "2026-12-22", true, false), null);
  assert.equal(avancar(o, "2026-12-22", false, true), null);
  const r = avancar(o, "2026-12-22", true, true);
  assert.equal(r.ofensiva.dias, 1);
  assert.equal(r.ofensiva.ultimo_dia, "2026-12-22");
  assert.equal(avancar(r.ofensiva, "2026-12-22", true, true), null, "o mesmo dia não conta duas vezes");
  assert.equal(avancar({ ...o, status: "pendente" }, "2026-12-22", true, true), null, "convite não aceito não conta");
  const d2 = avancar(r.ofensiva, "2026-12-23", true, true);
  assert.equal(d2.ofensiva.dias, 2);
});

test("passou um dia sem os dois: zera e recomeça em 1, o recorde fica", () => {
  const o = base({ dias: 10, ultimo_dia: "2026-12-20", recorde: 10, marcos: [7] });
  assert.equal(diasAtuais(o, "2026-12-21"), 10, "ontem ainda vale");
  assert.equal(diasAtuais(o, "2026-12-22"), 0, "dois dias depois zerou");
  const r = avancar(o, "2026-12-22", true, true);
  assert.equal(r.ofensiva.dias, 1);
  assert.equal(r.ofensiva.recorde, 10);
  assert.deepEqual(r.marcosNovos, []);
});

test("marcos: 7, 14, 30... cada um uma vez só por ofensiva", () => {
  assert.deepEqual([...MARCOS_AMIGOS], [7, 14, 30, 50, 100, 120, 150, 200, 365]);
  const r = avancar(base({ dias: 6, ultimo_dia: "2026-12-21", recorde: 6 }), "2026-12-22", true, true);
  assert.equal(r.ofensiva.dias, 7);
  assert.deepEqual(r.marcosNovos, [7]);
  assert.deepEqual(r.ofensiva.marcos, [7]);
  // Zerou e voltou a 7: o marco 7 desta ofensiva já foi, não paga de novo.
  const volta = avancar({ ...r.ofensiva, dias: 6, ultimo_dia: "2027-01-10" }, "2027-01-11", true, true);
  assert.deepEqual(volta.marcosNovos, []);
});

test("próximo marco e barra de progresso", () => {
  assert.deepEqual(proximoMarco(0), { marco: 7, anterior: 0, progresso: 0, premio: PREMIO_MARCO_AMIGOS[7] });
  assert.equal(proximoMarco(7).marco, 14);
  assert.equal(proximoMarco(10).progresso, 3 / 7);
  assert.equal(proximoMarco(365), null);
});

test("prêmio dos marcos: paga talentos uma vez só e guarda a chave", () => {
  const ofs = [{ id: "x", marcos: [7, 14] }, { id: "y", marcos: [7] }];
  const r = marcosAPagar(ofs, [chaveMarco("x", 7)]);
  assert.deepEqual(r.chaves, ["x:14", "y:7"]);
  assert.equal(r.talentos, PREMIO_MARCO_AMIGOS[14] + PREMIO_MARCO_AMIGOS[7]);
  const e = { talentos: 100, extras: {} };
  const p1 = pagarMarcos(e, ofs);
  assert.equal(p1.estado.talentos, 100 + PREMIO_MARCO_AMIGOS[7] * 2 + PREMIO_MARCO_AMIGOS[14]);
  const p2 = pagarMarcos(p1.estado, ofs);
  assert.equal(p2.talentos, 0);
  assert.equal(p2.estado, p1.estado, "nada a pagar devolve o mesmo estado");
});

test("convite: só amigos, um por dupla, até 5 para cada um", () => {
  assert.deepEqual(podeConvidar(A, A, true, [], 0), { ok: false, motivo: "si-mesmo" });
  assert.deepEqual(podeConvidar(A, B, false, [], 0), { ok: false, motivo: "nao-amigo" });
  assert.deepEqual(podeConvidar(A, B, true, [], 0), { ok: true });
  assert.deepEqual(podeConvidar(A, B, true, [base({ status: "pendente" })], 0), { ok: false, motivo: "ja-existe" });
  const cheias = Array.from({ length: MAX_OFENSIVAS }, (_, i) => base({ id: `o${i}`, b: `9999999${i}-0000-0000-0000-000000000000` }));
  assert.deepEqual(podeConvidar(A, B, true, cheias, 0), { ok: false, motivo: "limite" });
  assert.deepEqual(podeConvidar(A, B, true, cheias.map((o) => ({ ...o, status: "encerrada" })), 0), { ok: true }, "encerrada libera a vaga");
  assert.deepEqual(podeConvidar(A, B, true, [], MAX_OFENSIVAS), { ok: false, motivo: "limite-amigo" });
});

test("lembrar: só se o amigo não fez e passou 3 h desde o MEU último lembrete", () => {
  const agora = Date.parse("2026-12-22T15:00:00Z");
  assert.equal(podeLembrar(false, undefined, agora), true);
  assert.equal(podeLembrar(true, undefined, agora), false);
  assert.equal(podeLembrar(false, new Date(agora - INTERVALO_LEMBRAR_MS + 1000).toISOString(), agora), false);
  assert.equal(podeLembrar(false, new Date(agora - INTERVALO_LEMBRAR_MS).toISOString(), agora), true);
});

test("cartão: dias zerados na leitura, quem fez hoje e último marco", () => {
  const o = base({ dias: 8, ultimo_dia: "2026-12-21", recorde: 8, marcos: [7], lembretes: { [A]: "2026-12-22T14:00:00Z" } });
  const c = cartao(o, A, { codigo: "2222", nome: "Bia", foto: null }, "2026-12-22", new Set([A]), Date.parse("2026-12-22T15:00:00Z"));
  assert.equal(c.dias, 8);
  assert.equal(c.euFiz, true);
  assert.equal(c.outroFez, false);
  assert.equal(c.contouHoje, false);
  assert.equal(c.podeLembrar, false, "lembrei há 1 h");
  assert.equal(c.ultimoMarco, 7);
  assert.equal(c.proximo.marco, 14);
  assert.equal(cartao(o, B, c.com, "2026-12-24", new Set(), 0).dias, 0);
});

test("textos dos avisos", () => {
  assert.match(textoConvite("Ana").titulo, /Ana quer começar uma ofensiva/);
  assert.match(textoMarco("Ana", 30).corpo, new RegExp(`${PREMIO_MARCO_AMIGOS[30]} talentos`));
});
