// Chat 1 a 1 entre irmãos: regras puras. node --test --experimental-strip-types tests/chama-acesa-chat.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INTERVALO_PUSH_CHAT_MS, LIMITE_GRATIS_POR_DIA, LIMITE_GRATIS_POR_MINUTO, LIMITE_POR_DIA, LIMITE_POR_MINUTO, MAX_TEXTO, MODOS_CHAT, REGRA_CHAT, checarLimiteEnvio, decidirPushChat, parOrdenado, podeConversar, podeEnviarPorPremium, podeIniciarConversa, previaTexto, situacaoLimite, temLink, textoPushChat, validarTexto,
} from "../lib/chama-acesa/chat-regra.ts";
import { comSeparadores, contarNaoLidas, juntarMensagens, ordenarConversas, rotuloBadge, rotuloDia, rotuloLista, totalNaoLidas } from "../lib/chama-acesa/chat.ts";
import { criarChatLocal } from "../lib/chama-acesa/armazem-chat.ts";
import { criarAmigosLocal } from "../lib/chama-acesa/armazem-amigos.ts";

const R = (o = {}) => ({ seguindo: new Set(), seguidores: new Set(), bloqueei: new Set(), bloqueadoPor: new Set(), ...o });
const amigos = R({ seguindo: new Set(["b"]), seguidores: new Set(["b"]) });

test("padrão da regra é premium_inicia e é um dos 3 modos", () => {
  assert.equal(REGRA_CHAT, "premium_inicia");
  assert.deepEqual([...MODOS_CHAT], ["livre", "premium_inicia", "premium_total"]);
});

test("quem pode conversar: só amigos mútuos, nunca com bloqueio em nenhuma direção", () => {
  assert.deepEqual(podeConversar("a", "b", amigos), { ok: true });
  assert.deepEqual(podeConversar("a", "a", amigos), { ok: false, motivo: "si-mesmo" });
  assert.equal(podeConversar("a", "b", R({ seguindo: new Set(["b"]) })).motivo, "nao-amigos"); // só eu sigo
  assert.equal(podeConversar("a", "b", R({ seguidores: new Set(["b"]) })).motivo, "nao-amigos"); // só ele me segue
  assert.equal(podeConversar("a", "c", amigos).motivo, "nao-amigos");
  assert.equal(podeConversar("a", "b", { ...amigos, bloqueei: new Set(["b"]) }).motivo, "bloqueado");
  assert.equal(podeConversar("a", "b", { ...amigos, bloqueadoPor: new Set(["b"]) }).motivo, "bloqueado");
});

test("par ordenado é o mesmo nas duas direções", () => {
  assert.deepEqual(parOrdenado("z", "a"), ["a", "z"]);
  assert.deepEqual(parOrdenado("a", "z"), ["a", "z"]);
});

test("modo livre: todos enviam", () => {
  const s = { premium: false, conversaExiste: false, criadaPorMim: false, criadaPremium: false };
  assert.equal(podeEnviarPorPremium("livre", s).ok, true);
  assert.equal(podeIniciarConversa("livre", false), true);
});

test("modo premium_total: só Premium envia, mesmo respondendo a conversa de Premium", () => {
  const resp = { premium: false, conversaExiste: true, criadaPorMim: false, criadaPremium: true };
  assert.deepEqual(podeEnviarPorPremium("premium_total", resp), { ok: false, motivo: "premium" });
  assert.equal(podeEnviarPorPremium("premium_total", { ...resp, premium: true }).ok, true);
  assert.equal(podeIniciarConversa("premium_total", false), false);
});

test("modo premium_inicia: Premium começa; sem Premium só responde conversa que um Premium começou", () => {
  const base = { premium: false, conversaExiste: false, criadaPorMim: false, criadaPremium: false };
  assert.equal(podeEnviarPorPremium("premium_inicia", base).ok, false); // começar conversa nova
  assert.equal(podeEnviarPorPremium("premium_inicia", { ...base, premium: true }).ok, true);
  assert.equal(podeEnviarPorPremium("premium_inicia", { ...base, conversaExiste: true, criadaPremium: true }).ok, true); // responder
  assert.equal(podeEnviarPorPremium("premium_inicia", { ...base, conversaExiste: true, criadaPremium: false }).ok, false); // quem começou não era Premium
  assert.equal(podeEnviarPorPremium("premium_inicia", { ...base, conversaExiste: true, criadaPorMim: true, criadaPremium: true }).ok, false); // eu comecei e perdi o Premium
  assert.equal(podeIniciarConversa("premium_inicia", false), false);
  assert.equal(podeIniciarConversa("premium_inicia", true), true);
});

test("texto: sem vazio, até 1000, controles e quebras limpos; HTML segue como texto", () => {
  assert.equal(validarTexto("").ok, false);
  assert.equal(validarTexto("   \n  ").ok, false);
  assert.equal(validarTexto(null).ok, false);
  assert.equal(validarTexto("a".repeat(MAX_TEXTO)).ok, true);
  assert.equal(validarTexto("a".repeat(MAX_TEXTO + 1)).ok, false);
  assert.equal(validarTexto("🙏".repeat(MAX_TEXTO)).ok, true); // conta caracteres, não bytes
  assert.equal(validarTexto("  Paz!\r\n\r\n\r\n\r\nAmém\u0000  ").texto, "Paz!\n\nAmém");
  assert.equal(validarTexto("<b>oi</b><script>1</script>").texto, "<b>oi</b><script>1</script>"); // nunca vira HTML: a tela escreve como texto
});

test("limites gerais (Premium): 20 por minuto, 200 por dia", () => {
  const agora = 1_000_000_000;
  const seg = (n, passado) => Array.from({ length: n }, (_, i) => agora - passado + i);
  assert.equal(checarLimiteEnvio(seg(LIMITE_POR_MINUTO - 1, 30_000), agora).ok, true);
  const min = checarLimiteEnvio(seg(LIMITE_POR_MINUTO, 30_000), agora);
  assert.equal(min.ok, false);
  assert.equal(min.motivo, "minuto");
  assert.equal(checarLimiteEnvio(seg(LIMITE_POR_MINUTO, 61_000), agora).ok, true); // passou o minuto
  assert.equal(checarLimiteEnvio(seg(LIMITE_POR_DIA - 1, 3_600_000), agora).ok, true);
  assert.equal(checarLimiteEnvio(seg(LIMITE_POR_DIA, 3_600_000), agora).motivo, "dia");
  assert.equal(checarLimiteEnvio(seg(LIMITE_POR_DIA, 25 * 3_600_000), agora).ok, true); // fora das 24 h
});

test("quem não é Premium: 1 por minuto (com contagem regressiva) e 10 por dia", () => {
  assert.equal(LIMITE_GRATIS_POR_MINUTO, 1);
  assert.equal(LIMITE_GRATIS_POR_DIA, 10);
  const agora = Date.parse("2026-12-14T15:00:00Z");
  assert.equal(checarLimiteEnvio([], agora, true).ok, true);
  const r = checarLimiteEnvio([agora - 15_000], agora, true); // enviou há 15 s
  assert.equal(r.ok, false);
  assert.equal(r.motivo, "minuto");
  assert.equal(r.esperarMs, 45_000);
  assert.equal(situacaoLimite([agora - 15_000], agora, true).esperarMs, 45_000); // "Você pode enviar de novo em 0:45"
  assert.equal(checarLimiteEnvio([agora - 60_000], agora, true).ok, true); // passou 1 minuto
  // o Premium não sofre o limite de 1 por minuto
  assert.equal(checarLimiteEnvio([agora - 15_000], agora, false).ok, true);
});

test("quem não é Premium: teto de 10 por dia vale pelo dia de Brasília (vira à meia-noite de SP, não de UTC)", () => {
  const dez = (inicio) => Array.from({ length: 10 }, (_, i) => inicio + i * 120_000);
  // 14/12 às 23h30 em Brasília (= 15/12 02h30 UTC): 10 enviadas entre 20h e 22h de 14/12 em SP
  const noite = Date.parse("2026-12-14T23:30:00-03:00");
  const enviadas = dez(Date.parse("2026-12-14T20:00:00-03:00"));
  const a = checarLimiteEnvio(enviadas, noite, true);
  assert.equal(a.ok, false);
  assert.equal(a.motivo, "dia");
  assert.equal(situacaoLimite(enviadas.slice(0, 3), noite, true).usadasHoje, 3);
  assert.equal(situacaoLimite(enviadas.slice(0, 3), noite, true).maxDia, 10);
  // 15 min depois, já é 15/12 em SP (00h15 SP = 03h15 UTC): zerou
  const depoisMeiaNoite = Date.parse("2026-12-15T00:15:00-03:00");
  assert.equal(checarLimiteEnvio(enviadas, depoisMeiaNoite, true).ok, true);
  assert.equal(situacaoLimite(enviadas, depoisMeiaNoite, true).usadasHoje, 0);
  // 21h30 de SP já é "amanhã" em UTC: as 10 mensagens de 21h40 SP ainda contam no mesmo dia SP
  const tarde = dez(Date.parse("2026-12-14T21:00:00-03:00"));
  assert.equal(checarLimiteEnvio(tarde, Date.parse("2026-12-14T21:45:00-03:00"), true).motivo, "dia");
});

test("link na mensagem é detectado (a tela avisa; nunca é clicável)", () => {
  assert.equal(temLink("veja https://x.com/a"), true);
  assert.equal(temLink("www.exemplo.com.br"), true);
  assert.equal(temLink("Paz do Senhor, irmão"), false);
});

test("texto do push: 'Fulano: começo da mensagem…' e no máximo 1 a cada 2 min", () => {
  assert.deepEqual(textoPushChat("Ana", "Oi, tudo bem?"), { titulo: "Nova mensagem 💬", corpo: "Ana: Oi, tudo bem?" });
  const longo = textoPushChat("Ana", `${"palavra ".repeat(40)}`);
  assert.ok(longo.corpo.endsWith("…") && Array.from(longo.corpo).length <= 100);
  assert.equal(textoPushChat("Ana", "linha 1\n\nlinha 2").corpo, "Ana: linha 1 linha 2");
  assert.equal(previaTexto("abc", 5), "abc");
  const agora = Date.parse("2026-12-14T12:00:00Z");
  assert.equal(decidirPushChat(null, agora), true);
  assert.equal(decidirPushChat(new Date(agora - 60_000).toISOString(), agora), false);
  assert.equal(decidirPushChat(new Date(agora - INTERVALO_PUSH_CHAT_MS).toISOString(), agora), true);
});

test("não lidas: só mensagens dos outros, depois de lida_ate, sem apagadas", () => {
  const m = [
    { autor: "b", criado: "2026-12-14T10:00:00Z" },
    { autor: "b", criado: "2026-12-14T11:00:00Z" },
    { autor: "a", criado: "2026-12-14T11:30:00Z" },
    { autor: "b", criado: "2026-12-14T12:00:00Z", apagada: true },
  ];
  assert.equal(contarNaoLidas(m, "a", null), 2);
  assert.equal(contarNaoLidas(m, "a", "2026-12-14T10:30:00Z"), 1);
  assert.equal(contarNaoLidas(m, "a", "2026-12-14T12:00:00Z"), 0);
  assert.equal(totalNaoLidas([{ naoLidas: 2 }, { naoLidas: 0 }, { naoLidas: 5 }]), 7);
  assert.equal(rotuloBadge(3), "3");
  assert.equal(rotuloBadge(12), "9+");
});

test("ordenação: conversa mais recente primeiro, sem mensagem por último", () => {
  const l = ordenarConversas([{ id: 1, ultimaEm: null }, { id: 2, ultimaEm: "2026-12-14T10:00:00Z" }, { id: 3, ultimaEm: "2026-12-14T12:00:00Z" }]);
  assert.deepEqual(l.map((c) => c.id), [3, 2, 1]);
});

test("datas em Brasília: separador de dia, hoje/ontem e junção sem repetir", () => {
  const agora = Date.parse("2026-12-14T15:00:00Z"); // 12h em Brasília
  assert.equal(rotuloDia("2026-12-14T02:30:00Z", agora), "Ontem"); // 23h30 de 13/12 em Brasília
  assert.equal(rotuloDia("2026-12-14T09:00:00Z", agora), "Hoje");
  assert.equal(rotuloDia("2026-12-10T15:00:00Z", agora), "10/12/2026");
  assert.equal(rotuloLista("2026-12-14T09:05:00Z", agora), "06:05");
  assert.equal(rotuloLista("2026-12-10T15:00:00Z", agora), "10/12");
  const msgs = [
    { id: "1", minha: true, texto: "a", criado: "2026-12-13T14:00:00Z", apagada: false },
    { id: "2", minha: false, texto: "b", criado: "2026-12-14T09:00:00Z", apagada: false },
    { id: "3", minha: true, texto: "c", criado: "2026-12-14T09:01:00Z", apagada: false },
  ];
  const l = comSeparadores(msgs, agora);
  assert.deepEqual(l.map((x) => (x.tipo === "dia" ? x.rotulo : x.m.id)), ["Ontem", "1", "Hoje", "2", "3"]);
  const j = juntarMensagens(msgs.slice(0, 2), [msgs[1], msgs[2]]);
  assert.deepEqual(j.map((m) => m.id), ["1", "2", "3"]);
});

// ---- bancada (armazém local) usa as mesmas regras
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const uuid = () => crypto.randomUUID();

test("bancada: lista com não lidas, abre, envia otimista com cid (reenvio não duplica) e marca como lida", async () => {
  const st = mem();
  const am = criarAmigosLocal("t", { storage: st, semear: true });
  const chat = criarChatLocal("t", { storage: st, amigos: am, premium: true, semear: true });
  const l = await chat.conversas();
  assert.ok(l.itens.length >= 2);
  assert.ok(l.naoLidasTotal > 0);
  assert.deepEqual(l.itens.map((c) => c.id), ordenarConversas(l.itens).map((c) => c.id));
  const ana = l.itens.find((c) => c.com.nome === "Ana");
  const antes = await chat.mensagens({ codigo: ana.com.codigo });
  assert.equal(antes.podeEnviar, true);
  const cid = uuid();
  await chat.enviar({ codigo: ana.com.codigo, texto: "Amém!", cid });
  await chat.enviar({ codigo: ana.com.codigo, texto: "Amém!", cid }); // repetição
  const depois = await chat.mensagens({ codigo: ana.com.codigo });
  assert.equal(depois.itens.length, antes.itens.length + 1);
  await chat.marcarLida(ana.com.codigo);
  assert.equal((await chat.conversas()).itens.find((c) => c.com.nome === "Ana").naoLidas, 0);
  assert.equal(await chat.naoLidas(), (await chat.conversas()).naoLidasTotal);
});

test("bancada: sem Premium não começa conversa nova nem manda a quem não é amigo; responde a conversa de Premium", async () => {
  const st = mem();
  const am = criarAmigosLocal("t", { storage: st, semear: true });
  const chat = criarChatLocal("t", { storage: st, amigos: am, premium: false, semear: true });
  const bruno = (await am.lista()).seguindo.find((p) => p.nome === "Bruno");
  const pagBruno = await chat.mensagens({ codigo: bruno.codigo }); // conversa começada por Bruno (Premium) na prévia
  assert.equal(pagBruno.podeEnviar, true);
  const ana = (await am.lista()).seguindo.find((p) => p.nome === "Ana");
  const pagAna = await chat.mensagens({ codigo: ana.codigo }); // conversa que EU comecei (sem Premium)
  assert.equal(pagAna.podeEnviar, false);
  assert.equal(pagAna.motivo, "premium");
  await assert.rejects(() => chat.enviar({ codigo: ana.codigo, texto: "oi", cid: uuid() }), /Premium/);
  const carla = (await am.lista()).seguindo.find((p) => p.nome === "Carla"); // só sigo: não é amiga mútua
  await assert.rejects(() => chat.mensagens({ codigo: carla.codigo }), /amigo/i);
});

test("bancada: quem não é Premium não começa conversa nova (nem pela Nova conversa) e respeita 1/min e 10/dia ao responder", async () => {
  const st = mem();
  const am = criarAmigosLocal("t", { storage: st, semear: true });
  let agora = Date.parse("2026-12-14T15:00:00Z");
  const chat = criarChatLocal("t", { storage: st, amigos: am, premium: false, semear: true, agora: () => agora });
  assert.equal((await chat.conversas()).podeIniciar, false);
  const amigosLista = (await am.lista()).seguindo;
  const bruno = amigosLista.find((p) => p.nome === "Bruno");
  // nova conversa com um amigo que ainda não tem conversa: recusada
  await st.setItem("chama-acesa:chat:v1:t", JSON.stringify({ convs: [], enviadas: [], denuncias: [] }));
  const pag = await chat.mensagens({ codigo: bruno.codigo });
  assert.equal(pag.podeEnviar, false);
  await assert.rejects(() => chat.enviar({ codigo: bruno.codigo, texto: "oi", cid: uuid() }), /Premium/);
  // volta a conversa que o Bruno (Premium) começou
  chat.dev.semear();
  assert.equal((await chat.mensagens({ codigo: bruno.codigo })).limite.usadasHoje, 0);
  await chat.enviar({ codigo: bruno.codigo, texto: "1", cid: uuid() });
  await assert.rejects(() => chat.enviar({ codigo: bruno.codigo, texto: "2", cid: uuid() }), /1 mensagem por minuto/);
  for (let i = 2; i <= 10; i += 1) { agora += 61_000; await chat.enviar({ codigo: bruno.codigo, texto: String(i), cid: uuid() }); }
  const l = (await chat.mensagens({ codigo: bruno.codigo })).limite;
  assert.equal(l.usadasHoje, 10);
  assert.equal(l.esgotado, true);
  agora += 61_000;
  await assert.rejects(() => chat.enviar({ codigo: bruno.codigo, texto: "11", cid: uuid() }), /Premium/);
});

test("bancada: bloquear corta a conversa na hora e o envio vazio/grande é recusado", async () => {
  const st = mem();
  const am = criarAmigosLocal("t", { storage: st, semear: true });
  const chat = criarChatLocal("t", { storage: st, amigos: am, premium: true, semear: true });
  const ana = (await am.lista()).seguindo.find((p) => p.nome === "Ana");
  await assert.rejects(() => chat.enviar({ codigo: ana.codigo, texto: "   ", cid: uuid() }), /mensagem/i);
  await assert.rejects(() => chat.enviar({ codigo: ana.codigo, texto: "x".repeat(1001), cid: uuid() }), /1000/);
  await am.agir({ tipo: "bloquear", codigo: ana.codigo });
  await assert.rejects(() => chat.enviar({ codigo: ana.codigo, texto: "oi", cid: uuid() }));
  await assert.rejects(() => chat.mensagens({ codigo: ana.codigo }));
  assert.equal((await chat.conversas()).itens.some((c) => c.com.nome === "Ana"), false);
});

test("bancada: denunciar grava e apagarMinha só apaga mensagem minha", async () => {
  const st = mem();
  const am = criarAmigosLocal("t", { storage: st, semear: true });
  const chat = criarChatLocal("t", { storage: st, amigos: am, premium: true, semear: true });
  const ana = (await am.lista()).seguindo.find((p) => p.nome === "Ana");
  const pag = await chat.mensagens({ codigo: ana.codigo });
  const dela = pag.itens.find((m) => !m.minha);
  const minha = pag.itens.find((m) => m.minha);
  await chat.denunciar({ codigo: ana.codigo, mensagem: dela.id, motivo: "spam" });
  await assert.rejects(() => chat.apagarMinha(dela.id));
  await chat.apagarMinha(minha.id);
  const de = await chat.mensagens({ codigo: ana.codigo });
  assert.equal(de.itens.find((m) => m.id === minha.id).apagada, true);
});

// ---------------------------------------------------------------- aba Amigos de Irmãos (lista)
import { filtrarAmigos, ordenarAmigos } from "../lib/chama-acesa/amigos.ts";
const P = (nome, codigo, chama, relacao = "amigos", acendeuHoje = false) => ({ nome, codigo, chama, relacao, acendeuHoje, foto: null });
test("lista de amigos: só mútuos, quem acendeu hoje primeiro, depois maior chama", () => {
  const l = [P("Davi", "d4", 5), P("Ana", "a1", 31), P("Bruno", "b2", 12, "amigos", true), P("Carla", "c3", 75, "seguindo"), P("Elisa", "e5", 9, "amigos", true)];
  assert.deepEqual(ordenarAmigos(l).map((p) => p.nome), ["Bruno", "Elisa", "Ana", "Davi"]);
});
test("busca local de amigos: nome sem acento ou código; vazio = todos", () => {
  const l = [P("José", "a1b2c3d4", 3), P("Ana", "zz99", 4)];
  assert.deepEqual(filtrarAmigos(l, "jose").map((p) => p.nome), ["José"]);
  assert.deepEqual(filtrarAmigos(l, " ZZ9").map((p) => p.nome), ["Ana"]);
  assert.equal(filtrarAmigos(l, "").length, 2);
  assert.equal(filtrarAmigos(l, "xyz").length, 0);
});

import { conversaExcluida, corteExclusao } from "../lib/chama-acesa/chat.ts";
test("excluir conversa: some até chegar mensagem nova e nunca leva junto o que a pessoa não viu", () => {
  const a = "2026-12-26T10:00:00.123456+00:00", b = "2026-12-26T10:05:00.654321+00:00";
  assert.equal(conversaExcluida(a, null), false);
  assert.equal(conversaExcluida(a, a), true);
  assert.equal(conversaExcluida(b, a), false);
  assert.equal(conversaExcluida(null, a), true);
  assert.equal(corteExclusao(a, b), a); // chegou outra que eu não vi: ela fica
  assert.equal(corteExclusao("2099-01-01T00:00:00Z", b), b); // nunca além da última
  assert.equal(corteExclusao("x", b), b);
  assert.equal(corteExclusao(undefined, null), null);
});
