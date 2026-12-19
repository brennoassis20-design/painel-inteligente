// Baú surpresa: node --test --experimental-strip-types tests/chama-acesa-bau.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { abrirBauPendente, baus, concederBaus, contarBaus, precisaDeBauPorSorte, sortearPremioBau, textoBausParaAbrir } from "../lib/chama-acesa/bau.ts";
import { aplicarAcao, estadoVazio, somarDias } from "../lib/chama-acesa/regras.ts";

const H = "2026-12-10";

test("baú: dia completo sempre concede um; mesmo evento repetido não duplica", () => {
  const a = concederBaus({}, { hoje: H, completouDia: true });
  assert.deepEqual(a.novos.map((b) => b.id), [`dia:${H}`]);
  const b = concederBaus(a.extras, { hoje: H, completouDia: true });
  assert.equal(b.novos.length, 0);
  assert.equal(contarBaus(b.extras), 1);
});

test("baú: passo do dia ~1 em 4, e regra de nunca passar de 3 dias sem baú", () => {
  const sorte = concederBaus({ baus: { pendentes: [], abertos: [], concedidos: [], ultimo: somarDias(H, -1) } }, { hoje: H, passo: true, sorteio: 0.1 });
  assert.equal(sorte.novos[0]?.origem, "passo");
  const sem = concederBaus({ baus: { pendentes: [], abertos: [], concedidos: [], ultimo: somarDias(H, -1) } }, { hoje: H, passo: true, sorteio: 0.9 });
  assert.equal(sem.novos.length, 0);
  assert.equal(precisaDeBauPorSorte(somarDias(H, -2), H), false);
  assert.equal(precisaDeBauPorSorte(somarDias(H, -3), H), true);
  assert.equal(precisaDeBauPorSorte(null, H), true);
  const garantido = concederBaus({ baus: { pendentes: [], abertos: [], concedidos: [], ultimo: somarDias(H, -3) } }, { hoje: H, passo: true, sorteio: 0.99 });
  assert.equal(garantido.novos.length, 1);
  // sorteio 0.25 (limite) não concede; frequência aproximada de 1 em 4
  let n = 0;
  for (let i = 0; i < 1000; i += 1) n += concederBaus({ baus: { pendentes: [], abertos: [], concedidos: [], ultimo: H } }, { hoje: H, passo: true, sorteio: i / 1000 }).novos.length;
  assert.equal(n, 250);
});

test("baú: meta (7, 30, 100...) concede um extra, junto com o do dia", () => {
  const c = concederBaus({}, { hoje: H, completouDia: true, meta: 30 });
  assert.deepEqual(c.novos.map((b) => b.id), [`dia:${H}`, "meta:30"]);
  assert.equal(textoBausParaAbrir(1), "1 baú para abrir");
  assert.equal(textoBausParaAbrir(2), "2 baús para abrir");
});

test("baú: abrir paga UMA vez; repetir devolve o mesmo prêmio sem pagar; id inexistente falha", () => {
  const c = concederBaus({}, { hoje: H, completouDia: true, sorteioNivel: [0.5, 0.5] });
  assert.equal(c.novos[0].nivel, "comum");
  const a = abrirBauPendente(c.extras, `dia:${H}`, [0.5, 0.9], false);
  assert.equal(a.repetido, false);
  assert.deepEqual(a.premio, { talentos: 5, brasa: false, nivel: "comum" });
  const b = abrirBauPendente(a.extras, `dia:${H}`, [0.99, 0.0], false);
  assert.equal(b.repetido, true);
  assert.deepEqual(b.premio, a.premio);
  assert.equal(abrirBauPendente(a.extras, "x:1", [0.5, 0.5], false).erro, "Este baú não existe mais.");
  assert.equal(baus(a.extras).pendentes.length, 0);
  // brasa só no Prata (30%) e no Ouro (sempre); com brasas cheias vira +10 talentos
  assert.deepEqual(sortearPremioBau([0, 0.1], false), { talentos: 3, brasa: false, nivel: "comum" });
  assert.deepEqual(sortearPremioBau([0, 0.1], false, "prata"), { talentos: 15, brasa: true, nivel: "prata" });
  assert.deepEqual(sortearPremioBau([0, 0.1], true, "prata"), { talentos: 25, brasa: false, nivel: "prata" });
  assert.equal(sortearPremioBau([0, 0.5], false, "prata").brasa, false);
  assert.deepEqual(sortearPremioBau([0.999, 0.999], false, "ouro"), { talentos: 60, brasa: true, nivel: "ouro" });
  assert.equal(sortearPremioBau([0.999, 0.9]).talentos, 6);
  assert.equal(sortearPremioBau([0.999, 0.9], false, "bronze").talentos, 12);
});

test("baú no servidor (regras): dia completo gera baú; abrirBau credita talentos uma vez só", () => {
  let e = estadoVazio();
  const ctx = { sorteio: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.9, 0.5, 0.9] };
  let r;
  for (const check of ["leu", "orou", "missao"]) { r = aplicarAcao(e, { tipo: "check", dia: 1, check }, H, true, undefined, ctx); e = r.estado; }
  assert.equal(r.completouDia, 1);
  assert.equal(r.novosBaus.length, 1);
  const id = r.novosBaus[0].id;
  const antes = e.talentos ?? 0;
  const o = aplicarAcao(e, { tipo: "abrirBau", id }, H, true, undefined, ctx);
  assert.equal(o.erro, undefined);
  assert.equal(o.estado.talentos, antes + o.premioBau.talentos);
  const dois = aplicarAcao(o.estado, { tipo: "abrirBau", id }, H, true, undefined, ctx);
  assert.equal(dois.estado.talentos, o.estado.talentos); // tocar de novo / recarregar não paga duas vezes
  assert.deepEqual(dois.premioBau, o.premioBau);
});
