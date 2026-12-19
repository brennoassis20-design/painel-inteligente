// Pedido de amizade, liga clicável e Devocional juntos: node --test --experimental-strip-types tests/chama-acesa-juntos.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_CONVITES_DIA, INTERVALO_LEMBRAR_MS, idBauJuntos, paresParaEntregar, podeChamar, podeLembrar, textoConvite } from "../lib/chama-acesa/juntos.ts";
import { ROTULO_AMIZADE, textoPushAmizade } from "../lib/chama-acesa/amigos.ts";
import { codigoDoId, linhaPublica, outrosReais } from "../lib/chama-acesa/ranking.ts";
import { classificar } from "../lib/chama-acesa/ligas.ts";
import { baus, concederBauAvulso } from "../lib/chama-acesa/bau.ts";

const H = "2026-12-19";

test("amizade: pedido novo avisa quem recebeu; seguir de volta = aceito avisa quem pediu", () => {
  assert.equal(textoPushAmizade("Ana Souza", "seguindo")?.tipo, "pedido");
  assert.match(textoPushAmizade("Ana Souza", "seguindo").titulo, /^Ana quer ser seu amigo/);
  assert.equal(textoPushAmizade("Ana", "amigos")?.tipo, "aceito");
  assert.match(textoPushAmizade("Ana", "amigos").titulo, /aceitou seu pedido/);
  assert.equal(textoPushAmizade("Ana", "nenhuma"), null);
  assert.equal(textoPushAmizade("Ana", "bloqueado"), null);
});

test("amizade: rótulos falam de pedido, não de seguir", () => {
  assert.equal(ROTULO_AMIZADE.seguindo, "Pedido enviado");
  assert.equal(ROTULO_AMIZADE.seguidor, "Quer ser seu amigo");
  assert.equal(ROTULO_AMIZADE.amigos, "Amigos");
});

test("liga: membro real que mostra o nome leva o código; anônimo e a própria pessoa não", () => {
  const id = "2fc45b7b-5426-40bd-b730-fbc060151b30";
  assert.equal(codigoDoId(id), "2fc45b7b");
  assert.equal(linhaPublica({ id, nome: "Brenno Lima", foto: null, mostrar: true, xp: 10 }, false).codigo, "2fc45b7b");
  assert.equal(linhaPublica({ id, nome: "Brenno Lima", foto: null, mostrar: false, xp: 10 }, false).codigo, undefined);
  assert.equal(linhaPublica({ id, nome: "Brenno Lima", foto: null, mostrar: true, xp: 10 }, true).codigo, undefined);
  const linhas = outrosReais([{ id, nome: "Brenno", foto: null, mostrar: true, xp: 50 }], "eu", 5);
  // Liga mista: o código passa pela classificação; fictícios ficam sem código.
  const bots = Array.from({ length: 4 }, (_, i) => ({ nome: `Bot${i}`, perfil: "medio", diario: [5, 5, 5, 5, 5, 5, 5] }));
  const mista = classificar(5, bots, 1, "Você", linhas);
  assert.equal(mista.find((l) => l.nome === "Brenno")?.codigo, "2fc45b7b");
  assert.ok(mista.filter((l) => !l.voce && l.nome !== "Brenno").every((l) => l.codigo === undefined));
});

test("juntos: só amigos, sem repetir o par no dia, até o limite", () => {
  assert.deepEqual(podeChamar("a", "a", true, []), { ok: false, motivo: "si-mesmo" });
  assert.deepEqual(podeChamar("a", "b", false, []), { ok: false, motivo: "nao-amigo" });
  assert.deepEqual(podeChamar("a", "b", true, []), { ok: true });
  assert.deepEqual(podeChamar("a", "b", true, [{ de: "b", para: "a" }]), { ok: false, motivo: "ja-chamou" });
  const cheios = Array.from({ length: MAX_CONVITES_DIA }, (_, i) => ({ de: "a", para: `x${i}` }));
  assert.deepEqual(podeChamar("a", "b", true, cheios), { ok: false, motivo: "limite" });
  // Convites recebidos não contam no limite de quem chama.
  assert.deepEqual(podeChamar("a", "b", true, cheios.map((c) => ({ de: c.para, para: "a" }))), { ok: true });
});

test("juntos: lembrar só se o outro não fez e passou o intervalo", () => {
  const agora = Date.parse("2026-12-19T15:00:00Z");
  assert.equal(podeLembrar(false, null, agora), true);
  assert.equal(podeLembrar(true, null, agora), false);
  assert.equal(podeLembrar(false, new Date(agora - INTERVALO_LEMBRAR_MS + 1000).toISOString(), agora), false);
  assert.equal(podeLembrar(false, new Date(agora - INTERVALO_LEMBRAR_MS).toISOString(), agora), true);
});

test("juntos: baú do par sai uma vez só e só para pares completos recentes", () => {
  const par = { id: "p1", de: "a", para: "b", dia: H, lembrado_em: null, completo_em: "2026-12-19T20:00:00Z" };
  const aberto = { ...par, id: "p2", completo_em: null };
  const velho = { ...par, id: "p3", dia: "2026-12-10" };
  assert.deepEqual(paresParaEntregar([par, aberto, velho], H).map((c) => c.id), ["p1"]);
  const a = concederBauAvulso({}, idBauJuntos("p1"), "juntos", H);
  assert.deepEqual(a.novos.map((b) => [b.id, b.origem]), [["juntos:p1", "juntos"]]);
  const b = concederBauAvulso(a.extras, idBauJuntos("p1"), "juntos", H);
  assert.equal(b.novos.length, 0);
  assert.equal(baus(b.extras).pendentes.length, 1);
  // Não mexe na regra "1 baú a cada 3 dias" (o `ultimo` dos baús de sorte).
  assert.equal(baus(a.extras).ultimo, null);
});

test("juntos: texto do convite cita quem chamou", () => {
  assert.match(textoConvite("Ana").titulo, /^Ana te chamou/);
});
