// Sons das animações: os arquivos existem e são leves, o ajuste de ligar/desligar funciona e, sem áudio ou internet, nada quebra.
import { test } from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { botaoComSom, CHAVE_SONS, lerSonsLigados, PASTA_SONS, prepararSons, salvarSonsLigados, SONS, SONS_DA_LIGA, tocarSom } from "../lib/chama-acesa/sons.ts";

const espera = () => new Promise((r) => setTimeout(r, 10));

test("todo som tem arquivo, e o conjunto é leve", () => {
  let total = 0;
  for (const s of SONS) {
    const { size } = statSync(new URL(`../public${PASTA_SONS}/${s}.mp3`, import.meta.url));
    assert.ok(size > 2000, s);
    if (SONS_DA_LIGA.includes(s)) assert.ok(size < 90_000, `${s}: ${size}`);
    else total += size;
  }
  assert.ok(total < 600_000, `${total} bytes`);
});

test("sem Web Audio segue em silêncio, sem erro", () => {
  tocarSom("bauAbre");
  prepararSons();
});

test("liga e desliga; baixa uma vez só; falha de internet não quebra e tenta de novo", async () => {
  const dados = new Map();
  let baixados = 0, tocados = 0, rede = false;
  const no = () => ({ gain: { value: 1 }, connect: (x) => x, disconnect() {}, start() { tocados += 1; } });
  globalThis.window = {
    localStorage: { getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, v) },
    AudioContext: class { state = "running"; destination = {}; createGain = no; createBufferSource = no; decodeAudioData = async () => ({}); },
  };
  const fetchAntes = globalThis.fetch;
  globalThis.fetch = async () => { baixados += 1; if (!rede) throw new Error("sem internet"); return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }; };
  try {
    assert.equal(lerSonsLigados(), true);
    salvarSonsLigados(false);
    assert.equal(dados.get(CHAVE_SONS), "0");
    tocarSom("mana"); prepararSons(); await espera();
    assert.deepEqual([baixados, tocados], [0, 0]);
    salvarSonsLigados(true);
    tocarSom("mana"); await espera();
    assert.deepEqual([baixados, tocados], [1, 0]);
    rede = true;
    tocarSom("mana"); await espera();
    tocarSom("mana"); await espera();
    assert.deepEqual([baixados, tocados], [2, 2]);
  } finally { delete globalThis.window; globalThis.fetch = fetchAntes; }
});

test("só o botão laranja tem som; claro, desligado, gravação e player ficam em silêncio", () => {
  // Elemento falso: responde ao closest pelos seletores que ele "tem".
  const el = (tem, disabled = false) => { const e = { disabled, closest: (s) => (tem.some((t) => s.split(", ").includes(t)) ? e : null) }; return e; };
  const laranja = ".ch-btn:not(.ch-btn-claro)";
  assert.equal(botaoComSom(null), false);
  assert.equal(botaoComSom(el(["button"])), false);
  assert.equal(botaoComSom(el([laranja])), true);
  assert.equal(botaoComSom(el([".ch-btn-duo"])), true);
  assert.equal(botaoComSom(el([laranja], true)), false);
  for (const s of ["[data-sem-som]", ".ch-grav", ".ch-player", ".ch-ouvir"]) assert.equal(botaoComSom(el([laranja, s])), false, s);
});
