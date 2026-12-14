// Chat: foto e áudio (regras puras). node --test --experimental-strip-types tests/chama-acesa-chat-midia.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITE_MIDIA_POR_DIA, MAX_AUDIO_BYTES, MAX_FOTO_BYTES, MIDIA_DIAS, caminhoMidia, checarLimiteMidia, corteExpiracao, escolherMimeAudio, ladoReduzido, limparJpeg, limparWebp,
  midiaVencida, podeEnviarMidia, previaMidia, rotuloDuracao, textoPushMidia, validarMidia,
} from "../lib/chama-acesa/chat-midia.ts";
import { MODOS_CHAT } from "../lib/chama-acesa/chat-regra.ts";
import { criarChatLocal, audioExemplo } from "../lib/chama-acesa/armazem-chat.ts";
import { criarAmigosLocal } from "../lib/chama-acesa/armazem-amigos.ts";

const S = (o = {}) => ({ premium: true, conversaExiste: true, criadaPorMim: true, criadaPremium: true, ...o });
const u8 = (...a) => new Uint8Array(a);
const cat = (...p) => { const o = new Uint8Array(p.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const txt = (t) => new TextEncoder().encode(t);

/** JPEG mínimo válido: SOI, APP1 (EXIF falso com "GPS"), SOF0 (w x h), SOS, dados, EOI. */
const jpeg = (w = 640, h = 480, comExif = true) => cat(
  u8(0xff, 0xd8),
  comExif ? cat(u8(0xff, 0xe1, 0x00, 0x0a), txt("Exif\0GPS")) : u8(),
  u8(0xff, 0xc0, 0x00, 0x0b, 0x08, h >> 8, h & 255, w >> 8, w & 255, 0x01, 0x01, 0x11, 0x00),
  u8(0xff, 0xda, 0x00, 0x04, 0x00, 0x00, 1, 2, 3, 4, 5, 6),
  u8(0xff, 0xd9),
);
const le32 = (n) => u8(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255);
/** WebP VP8X com EXIF + VP8L. */
function webp(comExif = true) {
  const vp8x = cat(txt("VP8X"), le32(10), u8(comExif ? 0x08 : 0, 0, 0, 0), u8(99, 0, 0), u8(49, 0, 0)); // 100x50
  const vp8l = cat(txt("VP8L"), le32(6), u8(0x2f, 0, 0, 0, 0, 0));
  const exif = comExif ? cat(txt("EXIF"), le32(4), txt("GPS!")) : u8();
  const corpo = cat(txt("WEBP"), vp8x, vp8l, exif);
  return cat(txt("RIFF"), le32(corpo.length), corpo);
}
const mp4 = () => cat(u8(0, 0, 0, 0x18), txt("ftypisom"), u8(0, 0, 2, 0), txt("isomiso2"));
const webm = () => cat(u8(0x1a, 0x45, 0xdf, 0xa3), u8(1, 2, 3, 4, 5, 6, 7, 8, 9));

test("quem pode ENVIAR mídia: só Premium, em todos os modos; grátis só recebe", () => {
  for (const modo of MODOS_CHAT) {
    assert.deepEqual(podeEnviarMidia(modo, S()), { ok: true }, modo);
    assert.equal(podeEnviarMidia(modo, S({ premium: false })).ok, false, modo);
  }
  // Premium ainda precisa poder enviar naquela conversa (premium_total/premium_inicia: Premium sempre pode).
  assert.equal(podeEnviarMidia("premium_inicia", S({ premium: false, criadaPorMim: false })).ok, false);
});

test("limite de mídia: 30 por dia de Brasília, por pessoa", () => {
  const agora = Date.parse("2026-12-14T15:00:00Z");
  const hoje = Array.from({ length: LIMITE_MIDIA_POR_DIA - 1 }, (_, i) => agora - i * 60_000);
  assert.equal(checarLimiteMidia(hoje, agora).ok, true);
  assert.equal(checarLimiteMidia([...hoje, agora - 5000], agora).ok, false);
  // as de ontem não contam
  assert.equal(checarLimiteMidia(Array(40).fill(Date.parse("2026-12-13T12:00:00Z")), agora).ok, true);
});

test("foto: JPEG válido passa, EXIF/GPS é removido, tipo e bytes errados são recusados", () => {
  const r = validarMidia({ tipo: "foto", mime: "image/jpeg", bytes: jpeg() });
  assert.equal(r.ok, true);
  assert.equal(r.largura, 640);
  assert.equal(r.altura, 480);
  assert.ok(!new TextDecoder("latin1").decode(r.bytes).includes("GPS"), "EXIF removido");
  assert.ok(r.bytes.length < jpeg().length);
  assert.equal(validarMidia({ tipo: "foto", mime: "image/png", bytes: jpeg() }).ok, false);
  assert.equal(validarMidia({ tipo: "foto", mime: "image/jpeg", bytes: webp() }).ok, false); // bytes não batem com o tipo
  assert.equal(validarMidia({ tipo: "foto", mime: "image/jpeg", bytes: txt("<html>oi</html> aaaaaaaa") }).ok, false);
  assert.equal(validarMidia({ tipo: "foto", mime: "image/jpeg", bytes: u8(0xff, 0xd8, 0xff, 0xe0, 0, 1) }).ok, false); // quebrado
  assert.equal(validarMidia({ tipo: "foto", mime: "image/jpeg", bytes: jpeg(9000, 9000) }).ok, false); // grande demais
});

test("foto: WebP válido passa e perde o EXIF; tamanho máximo 600 KB", () => {
  const r = validarMidia({ tipo: "foto", mime: "image/webp", bytes: webp() });
  assert.equal(r.ok, true);
  assert.equal(r.largura, 100);
  assert.equal(r.altura, 50);
  assert.ok(!new TextDecoder("latin1").decode(r.bytes).includes("GPS!"));
  assert.equal(r.bytes[20] & 0x08, 0, "flag EXIF zerada");
  assert.equal(limparWebp(r.bytes) !== null, true, "continua válido");
  const grande = cat(jpeg(), new Uint8Array(MAX_FOTO_BYTES));
  assert.equal(validarMidia({ tipo: "foto", mime: "image/jpeg", bytes: grande }).ok, false);
  assert.equal(limparJpeg(jpeg(10, 10, false)) !== null, true);
});

test("áudio: mp4 e webm com os bytes certos, 1 a 60 s, até 500 KB", () => {
  assert.equal(validarMidia({ tipo: "audio", mime: "audio/mp4", bytes: mp4(), duracao: 23 }).ok, true);
  assert.equal(validarMidia({ tipo: "audio", mime: "audio/mp4;codecs=mp4a.40.2", bytes: mp4(), duracao: 23 }).mime, "audio/mp4");
  assert.equal(validarMidia({ tipo: "audio", mime: "audio/webm;codecs=opus", bytes: webm(), duracao: 60 }).ok, true);
  assert.equal(validarMidia({ tipo: "audio", mime: "audio/webm", bytes: mp4(), duracao: 10 }).ok, false); // tipo diz webm, bytes são mp4
  assert.equal(validarMidia({ tipo: "audio", mime: "audio/mpeg", bytes: mp4(), duracao: 10 }).ok, false);
  assert.equal(validarMidia({ tipo: "audio", mime: "audio/mp4", bytes: mp4(), duracao: 0 }).ok, false);
  assert.equal(validarMidia({ tipo: "audio", mime: "audio/mp4", bytes: mp4(), duracao: 90 }).ok, false);
  assert.equal(validarMidia({ tipo: "audio", mime: "audio/mp4", bytes: cat(mp4(), new Uint8Array(MAX_AUDIO_BYTES)), duracao: 10 }).ok, false);
  assert.equal(validarMidia({ tipo: "video", mime: "audio/mp4", bytes: mp4(), duracao: 10 }).ok, false);
});

test("caminho no Storage: <conversa>/<mensagem>.<ext>, só uuid válido", () => {
  const c = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const m = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
  assert.equal(caminhoMidia(c, m, "image/jpeg"), `${c}/${m}.jpg`);
  assert.equal(caminhoMidia(c, m, "image/webp"), `${c}/${m}.webp`);
  assert.equal(caminhoMidia(c, m, "audio/mp4"), `${c}/${m}.m4a`);
  assert.equal(caminhoMidia(c, m, "audio/webm;codecs=opus"), `${c}/${m}.webm`);
  assert.equal(caminhoMidia("../x", m, "image/jpeg"), null);
  assert.equal(caminhoMidia(c, m, "text/html"), null);
});

test("textos: push, lista e duração", () => {
  assert.equal(textoPushMidia("Ana", "foto").corpo, "Ana enviou uma foto 📷");
  assert.equal(textoPushMidia("Ana", "audio").corpo, "Ana enviou um áudio 🎤");
  assert.equal(previaMidia("foto"), "📷 Foto");
  assert.equal(previaMidia("audio", 23), "🎤 Áudio 0:23");
  assert.equal(rotuloDuracao(60), "1:00");
});

test("ajudas do aparelho: redução da foto e formato do áudio (mp4 primeiro)", () => {
  assert.deepEqual(ladoReduzido(4000, 3000), { largura: 1280, altura: 960 });
  assert.deepEqual(ladoReduzido(800, 600), { largura: 800, altura: 600 });
  assert.deepEqual(ladoReduzido(1000, 3000), { largura: 427, altura: 1280 });
  assert.equal(escolherMimeAudio(() => true), "audio/mp4");
  assert.equal(escolherMimeAudio((m) => m.startsWith("audio/webm")), "audio/webm;codecs=opus");
  assert.equal(escolherMimeAudio(() => false), null);
});

test("expiração: 15 dias", () => {
  assert.equal(MIDIA_DIAS, 15);
  const agora = Date.parse("2026-12-14T12:00:00Z");
  assert.equal(midiaVencida(agora - 14 * 86400_000, agora), false);
  assert.equal(midiaVencida(agora - 15 * 86400_000, agora), true);
  assert.equal(corteExpiracao(agora), "2026-11-29T12:00:00.000Z");
});

test("armazém local: grátis não envia mídia, Premium envia e a lista mostra 📷/🎤; apagar tira o arquivo", async () => {
  const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
  const montar = (premium) => {
    const st = mem();
    const amigos = criarAmigosLocal("t", { storage: st, semear: true });
    return criarChatLocal("t", { storage: st, amigos, premium, semear: true });
  };
  const gratis = montar(false);
  const p1 = await gratis.mensagens({ codigo: "a1b2c3d4" });
  assert.equal(p1.podeMidia, false);
  await assert.rejects(gratis.enviarMidia({ codigo: "a1b2c3d4", cid: "11111111-1111-4111-8111-111111111111", tipo: "foto", arquivo: new Blob([u8(1, 2, 3)]), mime: "image/webp" }), /Premium/);
  assert.ok(p1.itens.some((m) => m.tipo === "foto" && m.midia?.url), "grátis VÊ a foto recebida");
  assert.ok(p1.itens.some((m) => m.tipo === "audio" && m.midia?.url), "grátis OUVE o áudio");
  const pr = montar(true);
  assert.equal((await pr.mensagens({ codigo: "a1b2c3d4" })).podeMidia, true);
  const r = await pr.enviarMidia({ codigo: "a1b2c3d4", cid: "22222222-2222-4222-8222-222222222222", tipo: "audio", arquivo: new Blob([u8(1, 2, 3)]), mime: "audio/mp4", duracao: 7 });
  assert.equal(r.mensagem.tipo, "audio");
  const l = await pr.conversas();
  assert.equal(l.itens.find((c) => c.com.codigo === "a1b2c3d4").ultima, "🎤 Áudio 0:07");
  assert.equal(l.itens.find((c) => c.com.codigo === "b2c3d4e5").ultima, "📷 Foto");
  await pr.apagarMinha("22222222-2222-4222-8222-222222222222");
  const depois = (await pr.mensagens({ codigo: "a1b2c3d4" })).itens.find((m) => m.id === "22222222-2222-4222-8222-222222222222");
  assert.equal(depois.apagada, true);
  assert.equal(depois.midia, undefined);
  assert.ok(audioExemplo(2).startsWith("data:audio/wav;base64,"));
});

import { DENUNCIA_DIAS, caminhoDenuncia, copiaDenunciaVencida } from "../lib/chama-acesa/chat-midia.ts";
test("denúncia: cópia em denuncias/<id>.<ext>, guardada 7 dias (independe dos 15 da mensagem)", () => {
  const id = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
  assert.equal(caminhoDenuncia(id, "image/webp"), `denuncias/${id}.webp`);
  assert.equal(caminhoDenuncia(id, "audio/mp4"), `denuncias/${id}.m4a`);
  assert.equal(caminhoDenuncia("../x", "image/webp"), null);
  assert.equal(caminhoDenuncia(id, "text/html"), null);
  assert.equal(DENUNCIA_DIAS, 7);
  const agora = Date.parse("2026-12-14T12:00:00Z");
  assert.equal(copiaDenunciaVencida(agora - 6 * 86400_000, agora), false);
  assert.equal(copiaDenunciaVencida(agora - 7 * 86400_000, agora), true);
});
