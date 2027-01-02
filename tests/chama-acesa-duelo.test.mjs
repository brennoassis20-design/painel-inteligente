import test from "node:test";
import assert from "node:assert/strict";
import { CONTAGEM_MS, CONVITE_MS, MAXIMO_MS, PERGUNTAS_DUELO, SALA_MS, juntarEscolhas } from "../lib/chama-acesa/duelo.ts";
import { criarServicoDuelo } from "../lib/chama-acesa/duelo-servico.ts";
import { bancoNaMemoria } from "../lib/chama-acesa/duelo-local.ts";

const pergunta = (i) => ({ tipo: "completar", id: `v${i}`, enunciado: "?", trecho: "", opcoes: ["a", "b", "c", "d"], correta: i % 4, referencia: `Sl ${i}`, texto: "t" });
const PESSOAS = { ana: "ANA", beto: "BETO", caio: "CAIO" };

function mesa({ amigos = [["ana", "beto"], ["ana", "caio"]] } = {}) {
  let t = Date.parse("2027-01-01T12:00:00Z");
  const avisos = [];
  const sorteios = [];
  const banco = bancoNaMemoria(() => t);
  const sao = (x, y) => amigos.some((p) => p.includes(x) && p.includes(y));
  const s = criarServicoDuelo({
    banco, agora: () => t,
    amigoPorCodigo: async (eu, c) => { const o = Object.keys(PESSOAS).find((k) => PESSOAS[k] === c); return o && sao(eu, o) ? o : null; },
    ehAmigo: async (x, y) => sao(x, y),
    pessoas: async (ids) => new Map(ids.map((i) => [i, { codigo: PESSOAS[i], nome: i, foto: null }])),
    sortear: (v) => { sorteios.push(v); return Array.from({ length: PERGUNTAS_DUELO }, (_, i) => pergunta(i)); },
    avisar: async (para, msg, id) => { avisos.push({ para, ...msg, id }); },
  });
  return { s, banco, avisos, sorteios, amigos, passar: (x) => { t += x; } };
}
const CERTAS = [0, 1, 2, 3, 0];
async function comecar(m) {
  const { id } = await m.s.convidar("ana", "BETO");
  await m.s.responder("beto", id, true);
  const v = await m.s.sincronizar("ana", id, []);
  return { id, v };
}

test("convida, aceita, os dois começam na mesma hora com as mesmas perguntas e quem acerta mais vence", async () => {
  const m = mesa();
  const c = await m.s.convidar("ana", "BETO");
  assert.equal(c.status, "pendente");
  assert.deepEqual(c.perguntas, []);
  assert.equal((await m.s.painel("beto")).recebidos[0].com.nome, "ana");
  assert.equal((await m.s.painel("ana")).enviados.length, 1);
  m.passar(60_000);
  assert.equal((await m.s.responder("beto", c.id, true)).status, "sala");
  assert.deepEqual(m.avisos.map((a) => a.para), ["beto", "ana"]);
  assert.equal((await m.s.sincronizar("beto", c.id, [])).status, "sala", "Ana ainda não entrou");
  const a = await m.s.sincronizar("ana", c.id, []);
  const b = await m.s.sincronizar("beto", c.id, []);
  assert.equal(a.status, "ativo");
  assert.equal(a.inicioEm, b.inicioEm);
  assert.deepEqual(a.perguntas, b.perguntas);
  assert.deepEqual((await m.s.sincronizar("ana", c.id, [0])).minhas, [], "durante a contagem não vale");
  m.passar(CONTAGEM_MS + 5_000);
  await m.s.sincronizar("ana", c.id, [0, 1]);
  assert.deepEqual((await m.s.sincronizar("beto", c.id, [3])).dele, [true, true]);
  await m.s.sincronizar("ana", c.id, CERTAS);
  const f = await m.s.sincronizar("beto", c.id, [3, 1, 2, 3, null]);
  assert.equal(f.status, "fim");
  assert.deepEqual([f.resultado, f.meusAcertos, f.acertosDele], ["perdi", 3, 5]);
  const fa = await m.s.sincronizar("ana", c.id, CERTAS);
  assert.equal(fa.resultado, "venci");
  assert.deepEqual(fa.placar, { eu: 1, outro: 0, empates: 0 });
  assert.deepEqual((await m.s.painel("beto")).ultimos[0], { id: c.id, com: { codigo: "ANA", nome: "ana", foto: null }, meus: 3, dele: 5, resultado: "perdi" });
});

test("acertos iguais = empate; a revanche foge dos versículos que a dupla já viu", async () => {
  const m = mesa();
  const { id } = await comecar(m);
  m.passar(CONTAGEM_MS);
  await m.s.sincronizar("ana", id, CERTAS);
  assert.equal((await m.s.sincronizar("beto", id, CERTAS)).resultado, "empate");
  const r = await m.s.convidar("beto", "ANA");
  assert.notEqual(r.id, id);
  assert.equal(m.sorteios[1].v0, 1);
});

test("resposta dada não muda, opção inválida vira erro e a lista não passa do fim", () => {
  const q = Array.from({ length: 5 }, (_, i) => pergunta(i));
  assert.deepEqual(juntarEscolhas([2], [0, 1], q), [2, 1]);
  assert.deepEqual(juntarEscolhas([2, 1], [2], q), [2, 1]);
  assert.deepEqual(juntarEscolhas([], [9, "1", -1, 1.5, 0, 0, 0], q), [null, null, null, null, 0]);
  assert.deepEqual(juntarEscolhas([1], "x", q), [1]);
});

test("os dois se chamam: um duelo só, e chamar de volta é aceitar", async () => {
  const m = mesa();
  const a = await m.s.convidar("ana", "BETO");
  assert.equal((await m.s.convidar("ana", "BETO")).id, a.id, "toque duplo não cria outro");
  const b = await m.s.convidar("beto", "ANA");
  assert.deepEqual([b.id, b.status], [a.id, "sala"]);
  assert.equal(m.banco.linhas.length, 1);
});

test("amigo some: quem terminou não fica preso; sem ninguém, o tempo máximo fecha", async () => {
  const m = mesa();
  const { id } = await comecar(m);
  m.passar(CONTAGEM_MS + 20_000);
  assert.equal((await m.s.sincronizar("ana", id, CERTAS)).status, "ativo");
  m.passar(15_000);
  const f = await m.s.sincronizar("ana", id, CERTAS);
  assert.deepEqual([f.status, f.resultado], ["fim", "venci"]);
  const n = mesa();
  const d = await comecar(n);
  n.passar(CONTAGEM_MS + MAXIMO_MS + 1_000);
  assert.equal((await n.s.painel("ana")).prontos.length, 0);
  assert.equal((await n.s.sincronizar("ana", d.id, [])).resultado, "empate");
});

test("convite vence em 24 h, sala em 10 min; recusar e cancelar encerram", async () => {
  const m = mesa();
  const a = await m.s.convidar("ana", "BETO");
  m.passar(CONVITE_MS + 1_000);
  await assert.rejects(m.s.responder("beto", a.id, true), /venceu/);
  const b = await comecarSoAceito(m);
  m.passar(SALA_MS + 1_000);
  assert.equal((await m.s.sincronizar("ana", b, [])).status, "expirado");
  const c = await m.s.convidar("ana", "BETO");
  assert.equal((await m.s.responder("beto", c.id, false)).status, "recusado");
  const d = await m.s.convidar("ana", "BETO");
  assert.equal((await m.s.cancelar("ana", d.id)).status, "cancelado");
  assert.equal((await m.s.responder("beto", d.id, true)).status, "cancelado");
});
async function comecarSoAceito(m) {
  const { id } = await m.s.convidar("ana", "BETO");
  m.passar(11_000);
  await m.s.responder("beto", id, true);
  return id;
}

test("só entre amigos; de fora ninguém vê nem responde; convites repetidos param", async () => {
  const m = mesa();
  await assert.rejects(m.s.convidar("beto", "CAIO"), /amigo/);
  const a = await m.s.convidar("ana", "BETO");
  await assert.rejects(m.s.sincronizar("caio", a.id, []), /não encontrado/);
  await assert.rejects(m.s.responder("caio", a.id, true), /não encontrado/);
  assert.equal((await m.s.responder("ana", a.id, true)).status, "pendente", "quem chamou não aceita por si");
  m.amigos.splice(0, 1);
  await assert.rejects(m.s.responder("beto", a.id, true), /amigo/, "amizade desfeita antes de aceitar");
  const n = mesa();
  for (let i = 0; i < 5; i += 1) await n.s.cancelar("ana", (await n.s.convidar("ana", "BETO")).id);
  await assert.rejects(n.s.convidar("ana", "BETO"), /amanhã/);
});
