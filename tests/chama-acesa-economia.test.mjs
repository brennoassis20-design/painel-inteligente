// Economia de 19/12: baús em 4 níveis, Desafio com XP só nas 2 primeiras rodadas, poção de XP e loja do personagem.
// node --test --experimental-strip-types tests/chama-acesa-economia.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarAcao, estadoVazio } from "../lib/chama-acesa/regras.ts";
import { concederBauAvulso, nivelDoBau, sortearNivelBau } from "../lib/chama-acesa/bau.ts";
import { PRECO, RODADAS_COM_XP, TALENTOS_GANHO } from "../lib/chama-acesa/talentos.ts";
import { rodadasComXpRestantes } from "../lib/chama-acesa/extras.ts";
import { avatarSVG, normalizarAvatar, PADRAO, ROUPAS } from "../lib/chama-acesa/avatar.ts";
import { ITENS_LOJA, PRECO_RARIDADE, itemDaPeca, proximoItem } from "../lib/chama-acesa/avatar-loja.ts";

const H = "2026-12-19";
const AGORA = Date.UTC(2026, 11, 19, 15);
const acao = (e, a, ctx = {}) => aplicarAcao(e, a, H, true, undefined, { agora: AGORA, ...ctx });
const comTalentos = (n) => ({ ...estadoVazio(), talentos: n });
const perfeita = { tipo: "pratica", acertos: 5, ids: ["a", "b", "c", "d", "e"], certos: ["a", "b", "c", "d", "e"] };

test("números aprovados (19/12)", () => {
  assert.equal(TALENTOS_GANHO.dia, 3);
  assert.equal(TALENTOS_GANHO.praticaPerfeita, 1);
  assert.equal(PRECO.brasa, 80);
  assert.equal(PRECO.pocao, 40);
  assert.deepEqual(PRECO_RARIDADE, { comum: 60, bronze: 250, prata: 600, ouro: 1800 });
});

test("baú: nível sorteado 70/20/8/2; meta e juntos valem Prata no mínimo; meta 30+ vale Ouro", () => {
  assert.equal(sortearNivelBau(0.0), "comum");
  assert.equal(sortearNivelBau(0.69), "comum");
  assert.equal(sortearNivelBau(0.7), "bronze");
  assert.equal(sortearNivelBau(0.9), "prata");
  assert.equal(sortearNivelBau(0.98), "ouro");
  assert.equal(nivelDoBau("meta", 0, 7), "prata");
  assert.equal(nivelDoBau("meta", 0, 30), "ouro");
  assert.equal(nivelDoBau("juntos", 0.1), "prata");
  assert.equal(nivelDoBau("juntos", 0.99), "ouro");
  assert.equal(concederBauAvulso({}, "juntos:1", "juntos", H, 0.2).novos[0].nivel, "prata");
  let n = { comum: 0, bronze: 0, prata: 0, ouro: 0 };
  for (let i = 0; i < 1000; i += 1) n[sortearNivelBau(i / 1000)] += 1;
  assert.deepEqual(n, { comum: 700, bronze: 200, prata: 80, ouro: 20 });
});

test("Desafio: XP e talento só nas 2 primeiras rodadas do dia; depois conta versículo sem XP", () => {
  let e = estadoVazio();
  const xps = [];
  for (let i = 0; i < 4; i += 1) {
    const r = acao(e, perfeita);
    assert.equal(r.erro, undefined);
    xps.push(r.xpGanho);
    e = r.estado;
  }
  assert.equal(RODADAS_COM_XP, 2);
  assert.deepEqual(xps, [35, 35, 0, 0]);
  assert.equal(e.talentos, 2 * TALENTOS_GANHO.praticaPerfeita);
  assert.equal(e.extras.versos.a, 4);
  assert.equal(rodadasComXpRestantes(e.extras, H), 0);
  // dia seguinte volta a valer
  assert.equal(rodadasComXpRestantes(e.extras, "2026-12-20"), 2);
});

test("poção: custa 40, dá 15 min de XP em dobro, 1 por dia", () => {
  assert.match(acao(comTalentos(39), { tipo: "comprarPocao" }).erro, /Faltam 1 talentos/);
  const r = acao(comTalentos(100), { tipo: "comprarPocao" });
  assert.equal(r.erro, undefined);
  assert.equal(r.estado.talentos, 60);
  assert.equal(r.estado.extras.vigiliaAte, AGORA + 15 * 60_000);
  assert.match(acao(r.estado, { tipo: "comprarPocao" }).erro, /já usou a poção de hoje/);
  // com a poção, a rodada do Desafio rende o dobro
  assert.equal(acao(r.estado, perfeita).xpGanho, 70);
});

test("loja do personagem: compra com talentos, não compra duas vezes, só salva peça que tem", () => {
  const purpura = itemDaPeca("roupa", "purpura");
  assert.equal(purpura.preco, 1800);
  assert.equal(itemDaPeca("roupa", "linho"), undefined); // grátis
  assert.match(acao(comTalentos(100), { tipo: "comprarItem", item: purpura.id }).erro, /Faltam 1700 talentos/);
  assert.match(acao(comTalentos(100), { tipo: "comprarItem", item: "roupa:xyz" }).erro, /não está à venda/);
  let e = comTalentos(2000);
  // salvar com peça não comprada falha
  assert.match(acao(e, { tipo: "salvarAvatar", avatar: { ...PADRAO, sexo: "f", roupa: "purpura" } }).erro, /Compre antes/);
  const c = acao(e, { tipo: "comprarItem", item: purpura.id });
  assert.equal(c.estado.talentos, 200);
  assert.deepEqual(c.estado.extras.guardaRoupa, [purpura.id]);
  assert.match(acao(c.estado, { tipo: "comprarItem", item: purpura.id }).erro, /já tem/);
  const s = acao(c.estado, { tipo: "salvarAvatar", avatar: { ...PADRAO, sexo: "f", roupa: "purpura", cabelo: "inventado" } });
  assert.equal(s.erro, undefined);
  assert.equal(s.estado.extras.avatar.roupa, "purpura");
  assert.equal(s.estado.extras.avatar.cabelo, "longo"); // peça desconhecida volta ao padrão (da mulher)
  // peças grátis salvam sem talentos
  assert.equal(acao(comTalentos(0), { tipo: "salvarAvatar", avatar: { ...PADRAO, idade: "idoso", barba: "cheia" } }).erro, undefined);
  assert.equal(proximoItem(comTalentos(0)).preco, 60);
});

test("avatar: SVG estável e válido para qualquer combinação", () => {
  assert.equal(ITENS_LOJA.filter((i) => i.tipo === "roupa").length, Object.keys(ROUPAS).length - 1);
  const a = normalizarAvatar({ roupa: "sacerdote", idade: "jovem", chapeu: "veu" });
  const s1 = avatarSVG(a, 64);
  assert.equal(s1, avatarSVG(a, 64)); // mesmo SVG no servidor e no cliente
  assert.match(s1, /^<svg [^>]*viewBox="0 0 200 200"/);
  assert.doesNotMatch(s1, /NaN|undefined/);
  for (const roupa of Object.keys(ROUPAS)) for (const idade of ["jovem", "adulto", "idoso"]) assert.doesNotMatch(avatarSVG({ roupa, idade, chapeu: "capuz", oculos: "sol", barba: "cheia" }), /NaN|undefined/);
});

test("personagem: homem ou mulher uma vez só, e cada um só usa as próprias peças", async () => {
  const { BARBAS, permitido } = await import("../lib/chama-acesa/avatar.ts");
  const { itensDoSexo } = await import("../lib/chama-acesa/avatar-loja.ts");
  // mulher não tem barba, careca nem roupa de sacerdote; homem não tem véu nem trança
  const f = normalizarAvatar({ sexo: "f", barba: "cheia", cabelo: "careca", roupa: "sacerdote" });
  assert.deepEqual([f.barba, f.cabelo, f.roupa], ["nenhuma", "longo", "linho"]);
  const m = normalizarAvatar({ sexo: "m", chapeu: "veu", cabelo: "tranca", roupa: "maria" });
  assert.deepEqual([m.chapeu, m.cabelo, m.roupa], ["nenhum", "curto", "linho"]);
  assert.equal(permitido("f", "roupa", "ester"), true);
  assert.equal(permitido("m", "roupa", "ester"), false);
  assert.equal(itensDoSexo("m").some((i) => i.peca === "maria"), false);
  assert.equal(itensDoSexo("f").some((i) => i.peca === "sacerdote"), false);
  // trava: salvou mulher, não volta a ser homem
  let e = acao(comTalentos(0), { tipo: "salvarAvatar", avatar: { sexo: "f" } }).estado;
  assert.equal(e.extras.avatar.sexo, "f");
  assert.match(acao(e, { tipo: "salvarAvatar", avatar: { sexo: "m" } }).erro, /uma vez só/);
  assert.equal(acao(e, { tipo: "salvarAvatar", avatar: { sexo: "f", cabelo: "tranca" } }).erro, undefined);
  // e não compra peça do outro sexo
  e = { ...e, talentos: 5000 };
  assert.match(acao(e, { tipo: "comprarItem", item: "roupa:sacerdote" }).erro, /não é para o seu personagem/);
  // todas as barbas desenham sem erro
  for (const barba of Object.keys(BARBAS)) assert.doesNotMatch(avatarSVG({ sexo: "m", barba, idade: "adulto" }), /NaN|undefined/);
  assert.ok(Object.keys(BARBAS).length >= 9);
});

test("foto do celular só Premium: a do personagem fica, a do celular sai de quem não é Premium", async () => {
  const { deveTirarFoto, ehFotoDoPersonagem, urlAvatar } = await import("../lib/chama-acesa/conta.ts");
  const celular = urlAvatar("https://x.supabase.co", "u1", 1);
  const personagem = urlAvatar("https://x.supabase.co", "u1", 2, true);
  assert.equal(ehFotoDoPersonagem(personagem), true);
  assert.equal(ehFotoDoPersonagem(celular), false);
  assert.equal(deveTirarFoto(celular, false), true);
  assert.equal(deveTirarFoto(celular, true), false);
  assert.equal(deveTirarFoto(personagem, false), false);
  assert.equal(deveTirarFoto(null, false), false);
});

test("baú do Devocional juntos (id longo) abre; os antigos sem nível valem Prata", () => {
  const id = "juntos:9f2d92cb-e0c9-4b9a-9ae2-47f96457dd57"; // 43 letras: antes era cortado em 40 e dava "não existe mais"
  const e = { ...estadoVazio(), extras: { baus: { pendentes: [{ id, dia: H, origem: "juntos" }], abertos: [], concedidos: [id], ultimo: H } } };
  const r = acao(e, { tipo: "abrirBau", id }, { sorteio: Array.from({ length: 11 }, () => 0) });
  assert.equal(r.erro, undefined);
  assert.equal(r.premioBau.nivel, "prata");
  assert.equal(r.premioBau.talentos, 15);
});
