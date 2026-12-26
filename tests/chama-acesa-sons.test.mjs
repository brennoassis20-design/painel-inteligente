// Sons das animações: todos agendam algo curto, o ajuste de ligar/desligar funciona e, sem áudio, nada quebra.
import { test } from "node:test";
import assert from "node:assert/strict";
import { agendarSom, CHAVE_SONS, lerSonsLigados, salvarSonsLigados, tocarSom } from "../lib/chama-acesa/sons.ts";

const SONS = ["passo", "bauToque1", "bauToque2", "bauAbre", "premio", "premioRaro", "mana", "chama", "conquista", "certo", "errado", "compra"];
function contextoFalso() {
  let iniciados = 0;
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(v) { assert.ok(v > 0, "rampa exponencial precisa ser maior que zero"); } });
  const no = () => ({ gain: param(), frequency: param(), Q: param(), connect(x) { return x; }, disconnect() {}, start() { iniciados += 1; }, stop() {} });
  return { sampleRate: 8000, currentTime: 0, state: "running", destination: no(), createOscillator: no, createGain: no, createBiquadFilter: no, createBufferSource: no,
    createBuffer: (_c, n) => ({ getChannelData: () => new Float32Array(n) }), iniciados: () => iniciados };
}

test("todo som toca alguma coisa e dura no máximo 2,5 s", () => {
  for (const s of SONS) {
    const c = contextoFalso();
    const dur = agendarSom(c, c.destination, s, 0);
    assert.ok(c.iniciados() > 0, s);
    assert.ok(dur > 0 && dur <= 2.5, `${s}: ${dur}`);
  }
});

test("ligado por padrão, desliga e liga; desligado não abre o áudio", () => {
  const dados = new Map();
  let abertos = 0;
  globalThis.window = { localStorage: { getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => dados.set(k, v) }, AudioContext: class { constructor() { abertos += 1; return contextoFalso(); } }, setTimeout: () => 0 };
  try {
    assert.equal(lerSonsLigados(), true);
    salvarSonsLigados(false);
    assert.equal(dados.get(CHAVE_SONS), "0");
    tocarSom("mana");
    assert.equal(abertos, 0);
    salvarSonsLigados(true);
    tocarSom("mana");
    assert.equal(abertos, 1);
  } finally { delete globalThis.window; }
});

test("aparelho sem Web Audio segue em silêncio, sem erro", () => {
  tocarSom("bauAbre");
});
