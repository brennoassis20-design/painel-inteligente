// Chat 1 a 1: foto e áudio. Regras PURAS (sem banco, sem tela): quem pode enviar, limites, validação dos bytes, caminho no Storage, textos.
// ENVIAR foto/áudio é só do Premium (decisão do dono). Quem não é Premium VÊ e OUVE o que recebe. O servidor garante; a tela só reflete.
import { diaSP, podeEnviarPorPremium, previaTexto, type ModoChat, type SituacaoEnvio } from "./chat-regra.ts";

export type TipoMidia = "foto" | "audio";
export type TipoMensagem = "texto" | TipoMidia;

// Mídia LEVE (o dono não quer o Storage pesado): foto ~150-250 KB (teto 600 KB), áudio de voz ~200-250 KB por minuto (teto 500 KB).
export const MAX_FOTO_BYTES = 600 * 1024;
export const MAX_AUDIO_BYTES = 500 * 1024;
export const MAX_MIDIA_BYTES = MAX_FOTO_BYTES; // maior teto individual (limite do bucket)
export const MIDIA_DIAS = 15; // depois disto o arquivo é apagado e a mensagem vira "Foto expirada" / "Áudio expirado"
export const AUDIO_BPS = 28_000; // voz, mono
export const MAX_AUDIO_S = 60;
export const MIN_AUDIO_S = 1;
export const MAX_LADO_FOTO = 1280; // o aparelho reduz para isto antes de enviar
export const ALVO_FOTO_BYTES = 250 * 1024; // o aparelho comprime (WebP/JPEG 0,72) até chegar perto disto
export const QUALIDADE_FOTO = 0.72;
export const MAX_LADO_SERVIDOR = 4096;
export const LIMITE_MIDIA_POR_DIA = 30;
export const URL_MIDIA_SEGUNDOS = 3600; // URL assinada: 1 h
export const BUCKET_CHAT = "chama-chat";
/** Tamanho máximo do texto base64 aceito (o maior teto, em base64). */
export const MAX_BASE64 = Math.ceil(MAX_MIDIA_BYTES / 3) * 4;

export const MIMES_FOTO = ["image/jpeg", "image/webp"] as const;
export const MIMES_AUDIO = ["audio/mp4", "audio/webm"] as const;
/** Tipos aceitos pelo bucket (a migração usa a mesma lista). */
export const MIMES_BUCKET: readonly string[] = [...MIMES_FOTO, ...MIMES_AUDIO];

// ---------------------------------------------------------------- quem pode

/** Foto e áudio: SÓ Premium, em qualquer modo de REGRA_CHAT (e ainda precisa poder enviar na conversa). Quem não é Premium só recebe. */
export function podeEnviarMidia(modo: ModoChat, s: SituacaoEnvio): { ok: true } | { ok: false; motivo: "premium" } {
  if (!s.premium) return { ok: false, motivo: "premium" };
  const base = podeEnviarPorPremium(modo, s);
  return base.ok ? { ok: true } : { ok: false, motivo: "premium" };
}

/** 30 fotos/áudios por dia (dia de Brasília) por pessoa. `momentos` = instantes (ms) das mídias que ela enviou. */
export function checarLimiteMidia(momentos: readonly number[], agora: number): { ok: true; usadas: number } | { ok: false; usadas: number; erro: string } {
  const hoje = diaSP(agora);
  const usadas = momentos.filter((m) => m <= agora && diaSP(m) === hoje).length;
  if (usadas >= LIMITE_MIDIA_POR_DIA) return { ok: false, usadas, erro: `Você chegou ao limite de ${LIMITE_MIDIA_POR_DIA} fotos e áudios por dia. Volte amanhã.` };
  return { ok: true, usadas };
}

// ---------------------------------------------------------------- bytes

const eq = (b: Uint8Array, off: number, txt: string) => txt.length + off <= b.length && [...txt].every((c, i) => b[off + i] === c.charCodeAt(0));
const u16 = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const l16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const l24 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
const l32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const put32 = (b: Uint8Array, o: number, v: number) => { b[o] = v & 255; b[o + 1] = (v >>> 8) & 255; b[o + 2] = (v >>> 16) & 255; b[o + 3] = (v >>> 24) & 255; };

export const ehJpeg = (b: Uint8Array) => b.length > 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
export const ehWebp = (b: Uint8Array) => b.length > 20 && eq(b, 0, "RIFF") && eq(b, 8, "WEBP");
/** MP4/M4A: "ftyp" a partir do 5º byte. */
export const ehMp4 = (b: Uint8Array) => b.length > 12 && eq(b, 4, "ftyp");
/** WebM/Matroska: cabeçalho EBML. */
export const ehWebm = (b: Uint8Array) => b.length > 8 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;

/** Normaliza o tipo: sem parâmetros (";codecs=…"), minúsculo. */
export const mimeBase = (m: unknown): string => String(m ?? "").split(";")[0].trim().toLowerCase();

interface Jpeg { bytes: Uint8Array; largura: number; altura: number }

/** Lê o JPEG segmento a segmento: tira EXIF/GPS (APP1), APP13 e comentários; devolve as dimensões. Estrutura quebrada = null. */
export function limparJpeg(b: Uint8Array): Jpeg | null {
  if (!ehJpeg(b) || b[b.length - 2] !== 0xff || b[b.length - 1] !== 0xd9) return null;
  const partes: Uint8Array[] = [b.subarray(0, 2)];
  let i = 2;
  let dim: { largura: number; altura: number } | null = null;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    const len = u16(b, i + 2);
    if (len < 2 || i + 2 + len > b.length) return null;
    const fim = i + 2 + len;
    const sof = m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;
    if (sof) {
      if (len < 8) return null;
      dim = { altura: u16(b, i + 5), largura: u16(b, i + 7) };
    }
    if (m === 0xda) {
      // Início da imagem: o resto (dados comprimidos) segue idêntico.
      if (!dim) return null;
      partes.push(b.subarray(i));
      break;
    }
    // Fora: EXIF/GPS/XMP (APP1), APP13 (Photoshop/IPTC) e comentário.
    if (m !== 0xe1 && m !== 0xed && m !== 0xfe) partes.push(b.subarray(i, fim));
    i = fim;
  }
  if (!dim || partes.length < 2) return null;
  const total = partes.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of partes) { out.set(p, o); o += p.length; }
  return { bytes: out, ...dim };
}

/** WebP: confere o contêiner, tira EXIF e XMP (VP8X) e devolve as dimensões. Estrutura quebrada = null. */
export function limparWebp(b: Uint8Array): Jpeg | null {
  if (!ehWebp(b)) return null;
  const riff = l32(b, 4) + 8;
  if (riff > b.length || riff < 20) return null;
  const chunks: { id: string; ini: number; tam: number }[] = [];
  let i = 12;
  while (i + 8 <= riff) {
    const id = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
    const tam = l32(b, i + 4);
    if (i + 8 + tam > riff) return null;
    chunks.push({ id, ini: i + 8, tam });
    i += 8 + tam + (tam & 1);
  }
  if (!chunks.length) return null;
  let largura = 0;
  let altura = 0;
  const c = chunks.find((x) => x.id === "VP8X" || x.id === "VP8 " || x.id === "VP8L");
  if (!c) return null;
  if (c.id === "VP8X") {
    if (c.tam < 10) return null;
    largura = l24(b, c.ini + 4) + 1;
    altura = l24(b, c.ini + 7) + 1;
  } else if (c.id === "VP8 ") {
    if (c.tam < 10 || b[c.ini + 3] !== 0x9d || b[c.ini + 4] !== 0x01 || b[c.ini + 5] !== 0x2a) return null;
    largura = l16(b, c.ini + 6) & 0x3fff;
    altura = l16(b, c.ini + 8) & 0x3fff;
  } else {
    if (c.tam < 5 || b[c.ini] !== 0x2f) return null;
    const v = l32(b, c.ini + 1);
    largura = (v & 0x3fff) + 1;
    altura = ((v >>> 14) & 0x3fff) + 1;
  }
  if (!largura || !altura) return null;
  const mantidos = chunks.filter((x) => x.id !== "EXIF" && x.id !== "XMP ");
  const partes: Uint8Array[] = [];
  for (const x of mantidos) {
    const dados = b.slice(x.ini - 8, x.ini + x.tam + (x.tam & 1 && x.ini + x.tam < b.length ? 1 : 0));
    if (x.id === "VP8X") dados[8] = dados[8] & ~(0x08 | 0x04);
    partes.push(dados);
  }
  const corpo = partes.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(12 + corpo);
  out.set(b.subarray(0, 12), 0);
  put32(out, 4, 4 + corpo);
  let o = 12;
  for (const p of partes) { out.set(p, o); o += p.length; }
  return { bytes: out, largura, altura };
}

export type MidiaValida =
  | { ok: true; tipo: "foto"; mime: "image/jpeg" | "image/webp"; bytes: Uint8Array; largura: number; altura: number; duracao: null }
  | { ok: true; tipo: "audio"; mime: "audio/mp4" | "audio/webm"; bytes: Uint8Array; largura: null; altura: null; duracao: number };

/** Confere tipo, tamanho e bytes mágicos. Foto: JPEG/WebP válido, sem EXIF/GPS, até 4096 px. Áudio: MP4/M4A ou WebM, 1 a 60 s. */
export function validarMidia(p: { tipo: unknown; mime: unknown; bytes: Uint8Array; duracao?: unknown }): MidiaValida | { ok: false; erro: string } {
  const mime = mimeBase(p.mime);
  if (!p.bytes.length) return { ok: false, erro: "Arquivo vazio." };
  if (p.tipo === "foto" && p.bytes.length > MAX_FOTO_BYTES) return { ok: false, erro: "A foto passou de 600 KB." };
  if (p.tipo === "audio" && p.bytes.length > MAX_AUDIO_BYTES) return { ok: false, erro: "O áudio passou de 500 KB." };
  if (p.bytes.length > MAX_MIDIA_BYTES) return { ok: false, erro: "O arquivo é grande demais." };
  if (p.tipo === "foto") {
    if (mime !== "image/jpeg" && mime !== "image/webp") return { ok: false, erro: "Só enviamos fotos em JPEG ou WebP." };
    const r = mime === "image/jpeg" ? limparJpeg(p.bytes) : limparWebp(p.bytes);
    if (!r) return { ok: false, erro: "Esta foto não é válida. Escolha outra." };
    if (r.largura > MAX_LADO_SERVIDOR || r.altura > MAX_LADO_SERVIDOR) return { ok: false, erro: "A foto é grande demais." };
    return { ok: true, tipo: "foto", mime, bytes: r.bytes, largura: r.largura, altura: r.altura, duracao: null };
  }
  if (p.tipo === "audio") {
    if (mime !== "audio/mp4" && mime !== "audio/webm") return { ok: false, erro: "Formato de áudio não aceito." };
    if (mime === "audio/mp4" ? !ehMp4(p.bytes) : !ehWebm(p.bytes)) return { ok: false, erro: "Este áudio não é válido." };
    const d = Math.round(Number(p.duracao));
    if (!Number.isFinite(d) || d < MIN_AUDIO_S) return { ok: false, erro: "Áudio curto demais." };
    if (d > MAX_AUDIO_S + 1) return { ok: false, erro: `O áudio pode ter no máximo ${MAX_AUDIO_S} segundos.` };
    return { ok: true, tipo: "audio", mime, bytes: p.bytes, largura: null, altura: null, duracao: Math.min(d, MAX_AUDIO_S) };
  }
  return { ok: false, erro: "Tipo de arquivo não aceito." };
}

// ---------------------------------------------------------------- caminho e textos

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const extensaoDe = (mime: string): string => ({ "image/jpeg": "jpg", "image/webp": "webp", "audio/mp4": "m4a", "audio/webm": "webm" } as Record<string, string>)[mime] ?? "bin";

/** <conversa_id>/<mensagem_id>.<ext>. Só uuid válido (nunca aceita ".." nem texto livre). */
export function caminhoMidia(conversaId: string, mensagemId: string, mime: string): string | null {
  if (!UUID.test(conversaId) || !UUID.test(mensagemId)) return null;
  const ext = extensaoDe(mimeBase(mime));
  return ext === "bin" ? null : `${conversaId.toLowerCase()}/${mensagemId.toLowerCase()}.${ext}`;
}

/** "0:23" */
export function rotuloDuracao(s: number): string {
  const t = Math.max(0, Math.round(Number.isFinite(s) ? s : 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

/** Texto da lista de conversas: "📷 Foto" / "🎤 Áudio 0:23". */
export function previaMidia(tipo: TipoMidia, duracao?: number | null): string {
  return tipo === "foto" ? "📷 Foto" : `🎤 Áudio ${rotuloDuracao(duracao ?? 0)}`;
}

/** Aviso (push): "Fulano enviou uma foto 📷" / "Fulano enviou um áudio 🎤". */
export function textoPushMidia(nome: string, tipo: TipoMidia): { titulo: string; corpo: string } {
  const n = previaTexto(nome, 40) || "Um irmão";
  return { titulo: "Nova mensagem 💬", corpo: tipo === "foto" ? `${n} enviou uma foto 📷` : `${n} enviou um áudio 🎤` };
}

/** Mensagem de mídia como a tela recebe. A URL é assinada e curta; nunca há URL pública. */
export interface MidiaChat {
  tipo: TipoMidia;
  url: string;
  mime: string;
  duracao?: number | null;
  largura?: number | null;
  altura?: number | null;
}

/** Cópia de mídia denunciada: guardada 7 dias para o Brenno avaliar (não segue os 15 dias nem o "apagar mensagem"). */
export const DENUNCIA_DIAS = 7;
/** denuncias/<id_denuncia>.<ext> no mesmo bucket. O id da denúncia + o tipo da mensagem bastam para achar a cópia (não há coluna nova). */
export function caminhoDenuncia(denunciaId: string, mime: string): string | null {
  const ext = extensaoDe(mimeBase(mime));
  return UUID.test(denunciaId) && ext !== "bin" ? `denuncias/${denunciaId.toLowerCase()}.${ext}` : null;
}
export const copiaDenunciaVencida = (criadoMs: number, agoraMs: number): boolean => agoraMs - criadoMs >= DENUNCIA_DIAS * 86_400_000;

/** Ainda dentro do prazo de guarda? (a limpeza apaga o arquivo depois de MIDIA_DIAS). */
export const midiaVencida = (criadoMs: number, agoraMs: number): boolean => agoraMs - criadoMs >= MIDIA_DIAS * 86_400_000;
/** Instante (ISO) antes do qual as mídias já venceram. */
export const corteExpiracao = (agoraMs: number): string => new Date(agoraMs - MIDIA_DIAS * 86_400_000).toISOString();

// ---------------------------------------------------------------- ajudas do aparelho (puras, testáveis)

/** Reduz mantendo a proporção: o maior lado vira no máximo `max`. Nunca aumenta. */
export function ladoReduzido(largura: number, altura: number, max = MAX_LADO_FOTO): { largura: number; altura: number } {
  const maior = Math.max(largura, altura);
  if (maior <= max || maior <= 0) return { largura: Math.round(largura), altura: Math.round(altura) };
  const f = max / maior;
  return { largura: Math.max(1, Math.round(largura * f)), altura: Math.max(1, Math.round(altura * f)) };
}

/**
 * Formato da gravação. Prefere audio/mp4 (AAC): o iPhone grava e toca, o Android (Chrome recente) grava e toca, e o iPhone toca o que o Android mandou.
 * Pior caso (Chrome antigo, só WebM): grava audio/webm (Opus); toca no Android e no desktop, e no iPhone só nas versões novas do Safari.
 * Se o iPhone não conseguir tocar, o player avisa "Este áudio não toca neste aparelho". Sem nenhum suporte = null (esconde o microfone).
 */
export function escolherMimeAudio(suporta: (mime: string) => boolean): string | null {
  for (const m of ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"]) if (suporta(m)) return m;
  return null;
}

/** Fotos aceitas na escolha (o aparelho converte para WebP/JPEG leve antes de enviar). */
export const ACEITA_FOTO = "image/jpeg,image/png,image/webp,image/heic,image/heif";
