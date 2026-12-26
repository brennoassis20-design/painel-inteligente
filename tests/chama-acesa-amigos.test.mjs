// Amigos e feed do Chama Acesa: node --test --experimental-strip-types tests/chama-acesa-amigos.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INTERVALO_PUSH_MS, LIMITE_BUSCAS_HORA, MAX_SEGUINDO, aplicarBloqueio, buscasRestantes, decidirPushReacao, eventoPlano, eventoVersos, eventosDaTransicao, interpretarBusca,
  normalizarCodigo, normalizarEmail, podeReagir, podeSeguir, podeVerFeedDe, podeVerPerfilCompleto, relacaoCom, textoDoFeed, textoPushReacao,
} from "../lib/chama-acesa/amigos.ts";
import { criarAmigosLocal } from "../lib/chama-acesa/armazem-amigos.ts";
import { MARCOS_VERSOS } from "../lib/chama-acesa/versos-lidos.ts";
import { DIAS_METAS_PADRAO } from "../lib/chama-acesa/marcos.ts";

const R = (o = {}) => ({ seguindo: new Set(), seguidores: new Set(), bloqueei: new Set(), bloqueadoPor: new Set(), ...o });
const S = (...x) => new Set(x);

test("código: ignora maiúsculas, espaços, # e traço; só 8 caracteres hex", () => {
  assert.equal(normalizarCodigo("2fc45b7b"), "2fc45b7b");
  assert.equal(normalizarCodigo("  #2FC4 5B7B "), "2fc45b7b");
  assert.equal(normalizarCodigo("2fc4-5b7b"), "2fc45b7b");
  assert.equal(normalizarCodigo("2fc45b7"), null);
  assert.equal(normalizarCodigo("2fc45b7bz"), null);
  assert.equal(normalizarCodigo("ghijklmn"), null);
  assert.equal(normalizarCodigo(null), null);
});

test("e-mail: só completo e exato, normalizado em minúsculo", () => {
  assert.equal(normalizarEmail("  Ana@Exemplo.COM "), "ana@exemplo.com");
  assert.equal(normalizarEmail("ana@"), null);
  assert.equal(normalizarEmail("ana@exemplo"), null);
  assert.equal(normalizarEmail("@exemplo.com"), null);
  assert.equal(normalizarEmail("ana exemplo@x.com"), null);
});

test("busca: decide código x e-mail e recusa pedaço", () => {
  assert.deepEqual(interpretarBusca("#2FC45B7B"), { tipo: "codigo", valor: "2fc45b7b" });
  assert.deepEqual(interpretarBusca("Ana@exemplo.com"), { tipo: "email", valor: "ana@exemplo.com" });
  assert.equal(interpretarBusca("ana").tipo, "invalida");
  assert.equal(interpretarBusca("ana@exe").tipo, "invalida");
  assert.equal(interpretarBusca("").tipo, "invalida");
});

test("limite de buscas: 30 por hora, janela deslizante", () => {
  const agora = 10_000_000_000;
  const ms = (min) => agora - min * 60_000;
  assert.equal(buscasRestantes([], agora), LIMITE_BUSCAS_HORA);
  assert.equal(buscasRestantes(Array.from({ length: 30 }, () => ms(5)), agora), 0);
  assert.equal(buscasRestantes(Array.from({ length: 30 }, () => ms(61)), agora), 30);
  assert.equal(buscasRestantes([ms(1), ms(2), ms(90)], agora), 28);
});

test("relação: seguindo, seguidor, amigos (mútuo), bloqueio vence tudo", () => {
  assert.equal(relacaoCom("eu", "eu", R()), "voce");
  assert.equal(relacaoCom("eu", "b", R()), "nenhuma");
  assert.equal(relacaoCom("eu", "b", R({ seguindo: S("b") })), "seguindo");
  assert.equal(relacaoCom("eu", "b", R({ seguidores: S("b") })), "seguidor");
  assert.equal(relacaoCom("eu", "b", R({ seguindo: S("b"), seguidores: S("b") })), "amigos");
  assert.equal(relacaoCom("eu", "b", R({ seguindo: S("b"), seguidores: S("b"), bloqueei: S("b") })), "bloqueado");
  assert.equal(relacaoCom("eu", "b", R({ seguidores: S("b"), bloqueadoPor: S("b") })), "bloqueado");
});

test("seguir: não a si mesmo, não com bloqueio, respeita o limite", () => {
  assert.equal(podeSeguir("eu", "eu", R()).motivo, "si-mesmo");
  assert.equal(podeSeguir("eu", "b", R({ bloqueei: S("b") })).motivo, "bloqueado");
  assert.equal(podeSeguir("eu", "b", R({ bloqueadoPor: S("b") })).motivo, "bloqueado");
  assert.equal(podeSeguir("eu", "b", R()).ok, true);
  const cheio = new Set(Array.from({ length: MAX_SEGUINDO }, (_, i) => `u${i}`));
  assert.equal(podeSeguir("eu", "novo", R({ seguindo: cheio })).motivo, "limite");
  assert.equal(podeSeguir("eu", "u1", R({ seguindo: cheio })).ok, true); // já seguia: não conta de novo
});

test("bloquear desfaz as duas direções e impede ver e reagir", () => {
  const r = R({ seguindo: S("b", "c"), seguidores: S("b") });
  const n = aplicarBloqueio("eu", "b", r);
  assert.deepEqual([...n.seguindo], ["c"]);
  assert.deepEqual([...n.seguidores], []);
  assert.ok(n.bloqueei.has("b"));
  assert.equal(podeVerFeedDe("eu", "b", true, n), false);
  assert.equal(podeReagir("eu", "b", true, n), false);
  assert.equal(podeVerPerfilCompleto("eu", "b", true, n), false);
});

test("privacidade: quem esconde o nome só aparece no feed de amigos mútuos", () => {
  const soSigo = R({ seguindo: S("b") });
  const mutuo = R({ seguindo: S("b"), seguidores: S("b") });
  assert.equal(podeVerFeedDe("eu", "b", true, soSigo), true);
  assert.equal(podeVerFeedDe("eu", "b", false, soSigo), false);
  assert.equal(podeVerFeedDe("eu", "b", false, mutuo), true);
  assert.equal(podeVerFeedDe("eu", "b", true, R()), false); // quem eu não sigo não entra no feed
  assert.equal(podeVerFeedDe("eu", "eu", false, R()), true);
  assert.equal(podeReagir("eu", "eu", true, R()), false);
  assert.equal(podeReagir("eu", "b", false, soSigo), false);
  assert.equal(podeVerPerfilCompleto("eu", "b", false, R({ seguidores: S("b") })), false);
  assert.equal(podeVerPerfilCompleto("eu", "b", false, mutuo), true);
});

test("texto do feed", () => {
  assert.equal(textoDoFeed("Ana", "meta", { dia: 30 }), "Ana bateu a meta de 30 dias 🔥");
  assert.equal(textoDoFeed("Ana", "meta", { dia: 1 }), "Ana bateu a meta de 1 dia 🔥");
  assert.equal(textoDoFeed("Bruno", "restaurada", { chama: 12 }), "Bruno restaurou a chama e voltou aos 12 dias 🔥");
  assert.equal(textoDoFeed("Ana", "plano", { nome: "Bíblia em 1 ano" }), "Ana concluiu o plano “Bíblia em 1 ano” 📖");
  assert.equal(textoDoFeed("Ana", "liga", { liga: "Prata" }), "Ana subiu para a Liga Prata 🏆");
  assert.equal(textoDoFeed("Ana", "versos", { n: 500 }), "Ana já guardou 500 versículos no coração 💛");
  assert.equal(textoDoFeed("Você", "meta", { dia: 7 }), "Você bateu a meta de 7 dias 🔥");
  assert.match(textoDoFeed("Ana", "desconhecido", {}), /Ana/);
});

test("eventos: meta batida, chama restaurada e subiu de liga (sem repetir)", () => {
  const liga0 = { indice: 0, semana: null, historico: [], resultado: null };
  const base = { chama: 6, restauravel: null, liga: liga0 };
  const ev = eventosDaTransicao(base, { ...base, chama: 7 }, DIAS_METAS_PADRAO, () => "Prata");
  assert.deepEqual(ev.map((e) => [e.tipo, e.chave]), [["meta", "meta:7"]]);
  assert.deepEqual(eventosDaTransicao(base, { ...base, chama: 8 }, DIAS_METAS_PADRAO, () => ""), []);
  assert.deepEqual(eventosDaTransicao({ ...base, chama: 7 }, { ...base, chama: 7 }, DIAS_METAS_PADRAO, () => ""), []);
  const rest = eventosDaTransicao({ ...base, chama: 0, restauravel: { ate: "2026-12-12" } }, { ...base, chama: 9 }, DIAS_METAS_PADRAO, () => "");
  assert.equal(rest[0].tipo, "restaurada");
  const rd = { semana: "2026-12-07", liga: 0, posicao: 2, xp: 100, resultado: "subiu", para: 1 };
  const lig = eventosDaTransicao(base, { ...base, liga: { ...liga0, resultado: rd } }, DIAS_METAS_PADRAO, (i) => (i === 1 ? "Prata" : ""));
  assert.deepEqual(lig.map((e) => [e.tipo, e.chave, e.dados.liga]), [["liga", "liga:2026-12-07", "Prata"]]);
  // mesmo resultado que já estava esperando: não repete
  assert.deepEqual(eventosDaTransicao({ ...base, liga: { ...liga0, resultado: rd } }, { ...base, liga: { ...liga0, resultado: rd } }, DIAS_METAS_PADRAO, () => ""), []);
  assert.deepEqual(eventosDaTransicao(base, { ...base, liga: { ...liga0, resultado: { ...rd, resultado: "ficou" } } }, DIAS_METAS_PADRAO, () => ""), []);
});

test("eventos de plano e marco de versículos", () => {
  assert.equal(eventoPlano("p", "Plano", false), null);
  assert.equal(eventoPlano("p", "Plano", true).chave, "plano:p");
  assert.equal(eventoVersos(250, MARCOS_VERSOS).chave, "versos:250");
  assert.equal(eventoVersos(251, MARCOS_VERSOS), null);
  assert.equal(eventoVersos("abc", MARCOS_VERSOS), null);
});

test("push de reação: no máximo 1 por evento a cada 30 min", () => {
  const agora = Date.parse("2026-12-12T15:00:00Z");
  assert.equal(decidirPushReacao(null, agora), true);
  assert.equal(decidirPushReacao(new Date(agora - 5 * 60_000).toISOString(), agora), false);
  assert.equal(decidirPushReacao(new Date(agora - INTERVALO_PUSH_MS + 1000).toISOString(), agora), false);
  assert.equal(decidirPushReacao(new Date(agora - INTERVALO_PUSH_MS).toISOString(), agora), true);
  assert.equal(decidirPushReacao(agora - 31 * 60_000, agora), true);
});

test("texto do push: um, vários e mistura de reações", () => {
  assert.equal(textoPushReacao([]), null);
  assert.equal(textoPushReacao([{ nome: "Ana", tipo: "aquecer" }]).corpo, "Ana aqueceu sua conquista");
  assert.equal(textoPushReacao([{ nome: "Ana", tipo: "amem" }]).corpo, "Ana disse amém para sua conquista");
  const quatro = ["Ana", "Bruno", "Carla", "Davi"].map((nome) => ({ nome, tipo: "aquecer" }));
  assert.equal(textoPushReacao(quatro).corpo, "Ana e mais 3 aqueceram sua conquista");
  assert.equal(textoPushReacao([{ nome: "Ana", tipo: "aquecer" }, { nome: "Ana", tipo: "amem" }]).corpo, "Ana reagiu a sua conquista");
  assert.equal(textoPushReacao([{ nome: "Ana", tipo: "aquecer" }, { nome: "Bruno", tipo: "amem" }]).corpo, "Ana e mais 1 reagiram a sua conquista");
});

test("armazém local (bancada): seguir, bloquear, feed filtrado e reação", async () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const a = criarAmigosLocal("t", { storage });
  a.dev.semear();
  let feed = await a.feed();
  // Carla esconde o nome e eu só sigo (ela não me segue): fora do feed. Eu mesmo e Ana/Bruno aparecem.
  assert.ok(!feed.itens.some((i) => i.quem.nome === "Carla"));
  assert.ok(feed.itens.some((i) => i.quem.voce));
  assert.ok(feed.itens.some((i) => i.texto === "Ana bateu a meta de 30 dias 🔥"));
  // reagir e desfazer
  const e1 = feed.itens.find((i) => i.id === "e1");
  const r = await a.agir({ tipo: "reagir", feed: "e1", reacao: "amem" });
  assert.equal(r.reacoes.amem, e1.reacoes.amem + 1);
  assert.deepEqual(r.minhas, ["amem"]);
  assert.equal((await a.agir({ tipo: "reagir", feed: "e1", reacao: "amem" })).reacoes.amem, e1.reacoes.amem);
  await assert.rejects(a.agir({ tipo: "reagir", feed: "e3", reacao: "aquecer" })); // evento de quem esconde o nome
  // busca por código e por e-mail; sem e-mail na resposta
  const porCodigo = await a.buscar("#E5F6A7B8");
  assert.equal(porCodigo.pessoa.nome, "Elisa");
  assert.equal(JSON.stringify(porCodigo).includes("@"), false);
  assert.equal((await a.buscar("elisa@exemplo.com")).pessoa.codigo, "e5f6a7b8");
  assert.equal((await a.buscar("00000000")).pessoa, null);
  await assert.rejects(a.buscar("eli"));
  // seguir -> bloquear some da busca e da lista
  assert.equal((await a.agir({ tipo: "seguir", codigo: "e5f6a7b8" })).relacao, "seguindo");
  await a.agir({ tipo: "bloquear", codigo: "a1b2c3d4" });
  assert.equal((await a.buscar("a1b2c3d4")).pessoa, null);
  const lista = await a.lista();
  assert.ok(![...lista.seguindo, ...lista.seguidores].some((p) => p.nome === "Ana"));
  feed = await a.feed();
  assert.ok(!feed.itens.some((i) => i.quem.nome === "Ana"));
});

test("armazém local: limite de 30 buscas por hora", async () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const a = criarAmigosLocal("t2", { storage });
  for (let i = 0; i < 30; i += 1) await a.buscar("00000000");
  await assert.rejects(a.buscar("00000000"), /Muitas buscas/);
});

// ---- feed com vida (evento "dia") e estado vazio
import { eventoDia, vazioDoFeed } from "../lib/chama-acesa/amigos.ts";
import { aplicarAcao, estadoVazio } from "../lib/chama-acesa/regras.ts";

test("evento dia: chave por data, texto com a chama, só quando cumpriu o dia", () => {
  const e = eventoDia("2026-12-13", 5, 5);
  assert.equal(e.tipo, "dia");
  assert.equal(e.chave, "dia:2026-12-13");
  assert.equal(textoDoFeed("Ana", e.tipo, e.dados), "Ana acendeu a chama hoje · 5 dias seguidos 🔥");
  assert.equal(textoDoFeed("Ana", "dia", { chama: 1 }), "Ana acendeu a chama hoje 🔥");
  assert.equal(eventoDia("2026-12-13", 5, null), null);
  assert.equal(eventoDia("lixo", 5, 5), null);
  assert.notEqual(eventoDia("2026-12-14", 6, 6).chave, e.chave); // 1 por dia
});

test("evento dia sai uma vez só: completar o dia gera; checar de novo no mesmo dia não", () => {
  const hoje = "2026-12-13";
  let est = { ...estadoVazio(), inicio: hoje };
  const eventos = [];
  for (const check of ["leu", "orou", "missao", "leu", "orou", "missao"]) {
    const r = aplicarAcao(est, { tipo: "check", dia: 1, check }, hoje, true, DIAS_METAS_PADRAO, { agora: Date.now(), maxBrasas: 2, plataforma: "web" });
    est = r.estado;
    const ev = eventoDia(hoje, r.estado.chama, r.completouDia);
    if (ev) eventos.push(ev);
  }
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0].chave, `dia:${hoje}`);
  assert.equal(eventos[0].dados.chama, 1);
});

test("estado vazio: aba Amigos com amigos mostra a lista; sem amigos e Todos mostram o convite", () => {
  assert.equal(vazioDoFeed("amigos", 64).mostrarLista, true);
  assert.equal(vazioDoFeed("amigos", 0).mostrarLista, false);
  assert.equal(vazioDoFeed("todos", 64).mostrarLista, false);
  assert.match(vazioDoFeed("todos", 0).titulo, /Ainda não tem conquista por aqui/);
  assert.match(vazioDoFeed("todos", 0).texto, /Cumpra o dia de hoje/);
});

// ---- comentários prontos
import { podeVerComentario } from "../lib/chama-acesa/amigos.ts";
import { FRASES, frasesDe, podeUsarFrase, textoDaFrase } from "../lib/chama-acesa/frases.ts";
import { TIPOS_FEED } from "../lib/chama-acesa/amigos.ts";

test("frases: todo tipo de conquista tem opções, sem repetir, e o código cabe no banco", () => {
  for (const t of [...TIPOS_FEED, "novo", "constructor"]) {
    const l = frasesDe(t);
    assert.ok(l.length >= 3, t);
    assert.equal(new Set(l).size, l.length);
    for (const f of l) assert.ok(textoDaFrase(f), f);
  }
  for (const f of Object.keys(FRASES)) assert.match(f, /^[a-z0-9_]{1,40}$/);
  assert.equal(podeUsarFrase("dia", "subida"), false);
  assert.equal(podeUsarFrase("liga", "subida"), true);
  assert.equal(podeUsarFrase("dia", "toString"), false);
  assert.equal(textoDaFrase("toString"), null);
});

test("quem vê o comentário: nome escondido só para o dono e amigos; bloqueio esconde sempre", () => {
  assert.equal(podeVerComentario("eu", "ana", true, "bia", R()), true);
  assert.equal(podeVerComentario("eu", "ana", false, "bia", R()), false);
  assert.equal(podeVerComentario("eu", "ana", false, "eu", R()), true);
  assert.equal(podeVerComentario("eu", "ana", false, "bia", R({ seguindo: S("ana"), seguidores: S("ana") })), true);
  assert.equal(podeVerComentario("eu", "eu", false, "bia", R()), true);
  assert.equal(podeVerComentario("eu", "ana", true, "eu", R({ bloqueei: S("ana") })), false);
  assert.equal(podeVerComentario("eu", "ana", true, "eu", R({ bloqueadoPor: S("ana") })), false);
});

test("comentar: um por pessoa, trocar, apagar; o dono apaga os que recebe e ninguém comenta em si mesmo", async () => {
  const mem = new Map();
  const a = criarAmigosLocal("com", { semear: true, storage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) } });
  const n0 = (await a.feedGlobal()).itens.find((x) => x.id === "e1").comentarios.length;
  let r = await a.agir({ tipo: "comentar", feed: "e1", frase: "gloria" });
  assert.equal(r.comentarios.length, n0 + 1);
  r = await a.agir({ tipo: "comentar", feed: "e1", frase: "nao_apaga" });
  assert.deepEqual([r.comentarios.length, r.comentarios.find((c) => c.voce).frase], [n0 + 1, "nao_apaga"]);
  await assert.rejects(a.agir({ tipo: "comentar", feed: "e1", frase: "texto livre" }), /frases da lista/);
  await assert.rejects(a.agir({ tipo: "comentar", feed: "e12", frase: "gloria" }), /não pode comentar/);
  await assert.rejects(a.agir({ tipo: "apagarComentario", feed: "e1", codigo: "b2c3d4e5" }), /das suas conquistas/);
  assert.equal((await a.agir({ tipo: "apagarComentario", feed: "e1" })).comentarios.length, n0);
  assert.deepEqual((await a.agir({ tipo: "apagarComentario", feed: "e12", codigo: "b2c3d4e5" })).comentarios.map((c) => c.nome), ["Ana"]);
});

import { textoPushComentario } from "../lib/chama-acesa/amigos.ts";
test("aviso de comentário: uma pessoa mostra a frase; várias resumem; sem comentário vale o texto da reação", () => {
  const c = (nome) => ({ nome, texto: "Glória a Deus! 🙌" });
  assert.equal(textoPushComentario([c("Ana")]).corpo, "Ana: Glória a Deus! 🙌");
  assert.equal(textoPushComentario([c("Ana")], [{ nome: "Ana", tipo: "amem" }]).corpo, "Ana: Glória a Deus! 🙌");
  assert.equal(textoPushComentario([c("Ana"), c("Bruno"), c("Carla")]).corpo, "Ana e mais 2 comentaram sua conquista");
  assert.equal(textoPushComentario([c("Ana")], [{ nome: "Bruno", tipo: "amem" }]).corpo, "Ana e mais 1 reagiram a sua conquista");
  assert.equal(textoPushComentario([], [{ nome: "Ana", tipo: "aquecer" }]).corpo, "Ana aqueceu sua conquista");
  assert.equal(textoPushComentario([]), null);
});
