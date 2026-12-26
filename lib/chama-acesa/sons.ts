// Sons curtos das animações (baú, maná, passo, chama, conquista, desafio), sintetizados na hora com Web Audio, como a música da
// oração: sem arquivo, sem licença e no mesmo tom (Dó maior). Sempre curtos e baixos; quem não quer desliga em Minha conta.
// `agendarSom` recebe qualquer contexto, então o mesmo código serve para o aparelho e para a conferência fora da tela.
import { contextoDeAudio } from "./musica-oracao.ts";

export const CHAVE_SONS = "chama-sons";
export const VOLUME_SONS = 0.9;

export type NomeSom = "passo" | "bauToque1" | "bauToque2" | "bauAbre" | "premio" | "premioRaro" | "mana" | "chama" | "conquista" | "certo" | "errado" | "compra";

export function lerSonsLigados(): boolean {
  try { return window.localStorage.getItem(CHAVE_SONS) !== "0"; } catch { return true; }
}
export function salvarSonsLigados(v: boolean): void {
  try { window.localStorage.setItem(CHAVE_SONS, v ? "1" : "0"); } catch { /* vale só nesta sessão */ }
}

const nota = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Sino macio: fundamental + dois harmônicos que somem antes. */
function sino(c: BaseAudioContext, out: AudioNode, midi: number, t: number, dur: number, vol: number) {
  for (const [mult, v, d] of [[1, 1, 1], [2, 0.28, 0.6], [3.01, 0.1, 0.35]] as const) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = nota(midi) * mult;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * d);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur * d + 0.03);
  }
}

/** Sopro ou estalo: ruído filtrado que desliza de uma frequência a outra. */
function sopro(c: BaseAudioContext, out: AudioNode, t: number, dur: number, de: number, ate: number, vol: number, ataque = 0.2, q = 0.9) {
  const n = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i += 1) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(de, t);
  f.frequency.exponentialRampToValueAtTime(ate, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out);
  s.start(t);
}

/** Batida de madeira do baú. */
function madeira(c: BaseAudioContext, out: AudioNode, t: number, hz: number, vol: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(hz, t);
  o.frequency.exponentialRampToValueAtTime(hz * 0.5, t + 0.12);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.18);
  sopro(c, out, t, 0.06, 1500, 700, vol * 0.7, 0.05, 1.4);
}

const moedas = (c: BaseAudioContext, out: AudioNode, t: number, quantas: number) => {
  const alturas = [88, 91, 96, 93, 98, 100];
  for (let i = 0; i < quantas; i += 1) sino(c, out, alturas[i % alturas.length], t + i * 0.065, 0.32, 0.17);
};

/** Agenda o som no contexto e devolve quantos segundos ele dura. */
export function agendarSom(c: BaseAudioContext, out: AudioNode, som: NomeSom, t: number): number {
  switch (som) {
    case "passo":
      sino(c, out, 76, t, 0.5, 0.28);
      sino(c, out, 84, t + 0.09, 0.7, 0.26);
      return 0.85;
    case "bauToque1":
      madeira(c, out, t, 210, 0.5);
      return 0.2;
    case "bauToque2":
      madeira(c, out, t, 260, 0.6);
      sino(c, out, 91, t + 0.02, 0.22, 0.07);
      return 0.3;
    case "bauAbre":
      madeira(c, out, t, 160, 0.65);
      sopro(c, out, t + 0.05, 0.6, 400, 4200, 0.16, 0.6);
      [72, 76, 79, 84, 88].forEach((m, i) => sino(c, out, m, t + 0.14 + i * 0.07, 0.8, 0.17));
      return 1.3;
    case "premio":
      moedas(c, out, t, 4);
      return 0.6;
    case "premioRaro":
      moedas(c, out, t, 6);
      [72, 79, 84, 88].forEach((m) => sino(c, out, m, t + 0.4, 1.3, 0.12));
      return 1.8;
    case "mana":
      // Grãos caindo do céu: notas soltas que descem e pousam num acorde.
      sopro(c, out, t, 0.9, 5200, 1800, 0.07, 0.3);
      [100, 96, 98, 93, 96, 91, 88, 91, 84].forEach((m, i) => sino(c, out, m, t + i * 0.075, 0.45, 0.13));
      [72, 76, 79].forEach((m) => sino(c, out, m, t + 0.72, 1.2, 0.15));
      return 2;
    case "chama":
      // O fogo pega (sopro que sobe) e o acorde abre.
      sopro(c, out, t, 0.7, 220, 1700, 0.4, 0.55, 0.7);
      [60, 67, 72, 76, 79].forEach((m, i) => sino(c, out, m, t + 0.32 + i * 0.05, 1.5, 0.15));
      sino(c, out, 84, t + 0.75, 1.3, 0.15);
      return 2.1;
    case "conquista":
      [67, 72, 76, 79].forEach((m, i) => sino(c, out, m, t + i * 0.12, 0.6, 0.22));
      [72, 76, 79, 84].forEach((m) => sino(c, out, m, t + 0.52, 1.6, 0.16));
      return 2.2;
    case "certo":
      sino(c, out, 79, t, 0.3, 0.24);
      sino(c, out, 84, t + 0.08, 0.5, 0.26);
      return 0.6;
    case "errado":
      // Gentil: duas notas baixas, sem buzina.
      sino(c, out, 64, t, 0.3, 0.24);
      sino(c, out, 60, t + 0.13, 0.45, 0.22);
      return 0.6;
    case "compra":
      moedas(c, out, t, 3);
      sino(c, out, 84, t + 0.22, 0.6, 0.16);
      return 0.85;
  }
}

/** Toca o som se a pessoa não desligou. Nunca lança erro nem atrasa a tela. */
export function tocarSom(som: NomeSom): void {
  if (typeof window === "undefined" || !lerSonsLigados()) return;
  try {
    const c = contextoDeAudio();
    if (!c) return;
    const tocar = () => {
      const g = c.createGain();
      g.gain.value = VOLUME_SONS;
      g.connect(c.destination);
      const dur = agendarSom(c, g, som, c.currentTime + 0.01);
      window.setTimeout(() => g.disconnect(), dur * 1000 + 400);
    };
    if (c.state === "running") return tocar();
    // Áudio ainda travado (regra do iPhone): só toca se destravar logo; som atrasado é pior do que nenhum.
    const pedido = Date.now();
    void c.resume().then(() => { if (Date.now() - pedido < 500) tocar(); }).catch(() => undefined);
  } catch { /* sem áudio: segue em silêncio */ }
}
