"use client";

// Foto e áudio no chat: escolher/reduzir a foto, gravar a voz, player e foto em tela cheia.
// Tudo leve de propósito (o servidor guarda por 15 dias): foto até 1280 px em WebP/JPEG 0,72 (~150-250 KB), voz em mono a ~28 kbps.
import { useCallback, useEffect, useRef, useState } from "react";
import { ALVO_FOTO_BYTES, AUDIO_BPS, MAX_AUDIO_S, MAX_FOTO_BYTES, MIN_AUDIO_S, QUALIDADE_FOTO, escolherMimeAudio, ladoReduzido, mimeBase, rotuloDuracao, MAX_LADO_FOTO, type MidiaChat } from "@/lib/chama-acesa/chat-midia";
import { IconeFechar, IconePause, IconePlay } from "./Icones";

export interface FotoPronta { blob: Blob; mime: string; largura: number; altura: number }

async function abrirImagem(file: File): Promise<{ fonte: CanvasImageSource; w: number; h: number; soltar: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const b = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
      return { fonte: b, w: b.width, h: b.height, soltar: () => b.close() };
    } catch { /* tenta pelo <img> */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { fonte: img, w: img.naturalWidth, h: img.naturalHeight, soltar: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("Não conseguimos abrir esta foto. Tente outra (jpg, png, webp ou heic).");
  }
}

const paraBlob = (c: HTMLCanvasElement, tipo: string, q: number) => new Promise<Blob | null>((ok) => c.toBlob(ok, tipo, q));

/** Redimensiona (máx. 1280 px) e comprime (WebP 0,72; JPEG 0,72 quando o aparelho não grava WebP). Refazer a imagem no canvas já tira EXIF/GPS. */
export async function prepararFoto(file: File): Promise<FotoPronta> {
  const img = await abrirImagem(file);
  try {
    let lado = MAX_LADO_FOTO;
    let q = QUALIDADE_FOTO;
    let melhor: FotoPronta | null = null;
    for (let volta = 0; volta < 5; volta++) {
      const { largura, altura } = ladoReduzido(img.w, img.h, lado);
      const c = document.createElement("canvas");
      c.width = largura;
      c.height = altura;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Não conseguimos preparar esta foto.");
      ctx.fillStyle = "#fff"; // PNG com transparência vira fundo branco
      ctx.fillRect(0, 0, largura, altura);
      ctx.drawImage(img.fonte, 0, 0, largura, altura);
      let blob = await paraBlob(c, "image/webp", q);
      if (!blob || blob.type !== "image/webp") blob = await paraBlob(c, "image/jpeg", q); // Safari antigo não grava WebP
      if (!blob) throw new Error("Não conseguimos preparar esta foto.");
      melhor = { blob, mime: mimeBase(blob.type), largura, altura };
      if (blob.size <= ALVO_FOTO_BYTES) break;
      // Ainda pesada: baixa a qualidade um pouco e, se preciso, o tamanho.
      if (q > 0.5) q -= 0.08;
      else lado = Math.round(lado * 0.85);
    }
    if (!melhor || melhor.blob.size > MAX_FOTO_BYTES) throw new Error("Esta foto ficou pesada demais. Tente outra.");
    return melhor;
  } finally {
    img.soltar();
  }
}

// ---------------------------------------------------------------- gravador

type EstadoGrav = "pedindo" | "gravando" | "pronto";

/** Barra de gravação: toque no microfone começa; aqui se vê o tempo e a onda, e dá para cancelar ou enviar. Para sozinho em 60 s. */
export function Gravador({ onEnviar, onCancelar, onErro }: { onEnviar: (r: { blob: Blob; mime: string; duracao: number }) => void; onCancelar: () => void; onErro: (m: string) => void }) {
  const [estado, setEstado] = useState<EstadoGrav>("pedindo");
  const [seg, setSeg] = useState(0);
  const [barras, setBarras] = useState<number[]>(() => Array(28).fill(0.1));
  const rec = useRef<MediaRecorder | null>(null);
  const pedacos = useRef<Blob[]>([]);
  const fluxo = useRef<MediaStream | null>(null);
  const inicio = useRef(0);
  const acao = useRef<"enviar" | "cancelar" | "parar">("parar");
  const resultado = useRef<{ blob: Blob; mime: string; duracao: number } | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const raf = useRef(0);

  const soltar = useCallback(() => {
    cancelAnimationFrame(raf.current);
    fluxo.current?.getTracks().forEach((t) => t.stop());
    fluxo.current = null;
    void audioCtx.current?.close().catch(() => undefined);
    audioCtx.current = null;
  }, []);

  const parar = useCallback((a: "enviar" | "cancelar" | "parar") => {
    acao.current = a;
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
    else { soltar(); if (a === "cancelar") onCancelar(); }
  }, [onCancelar, soltar]);

  useEffect(() => {
    // Uma "execução" por montagem: se a tela sair (ou o React remontar em desenvolvimento) antes do microfone abrir, esta execução se encerra sozinha.
    const exec = { vivo: true };
    acao.current = "parar";
    (async () => {
      const mime = typeof MediaRecorder !== "undefined" ? escolherMimeAudio((m) => MediaRecorder.isTypeSupported(m)) : null;
      if (!mime || !navigator.mediaDevices?.getUserMedia) { onErro("Este aparelho não grava áudio aqui. Atualize o navegador."); onCancelar(); return; }
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      } catch {
        onErro("Sem acesso ao microfone. Permita o microfone nos ajustes do aparelho para gravar.");
        onCancelar();
        return;
      }
      if (!exec.vivo) { stream.getTracks().forEach((t) => t.stop()); return; }
      fluxo.current = stream;
      const r = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: AUDIO_BPS });
      rec.current = r;
      pedacos.current = [];
      r.ondataavailable = (e) => { if (e.data.size) pedacos.current.push(e.data); };
      r.onstop = () => {
        soltar();
        const duracao = Math.max(1, Math.round((Date.now() - inicio.current) / 1000));
        if (acao.current === "cancelar") return onCancelar();
        const blob = new Blob(pedacos.current, { type: mimeBase(r.mimeType || mime) });
        if (Date.now() - inicio.current < MIN_AUDIO_S * 700) { onErro("Áudio curto demais. Toque no microfone e fale um pouco mais."); return onCancelar(); }
        resultado.current = { blob, mime: mimeBase(r.mimeType || mime), duracao: Math.min(duracao, MAX_AUDIO_S) };
        if (acao.current === "enviar") onEnviar(resultado.current);
        else setEstado("pronto");
      };
      inicio.current = Date.now();
      r.start(1000);
      setEstado("gravando");
      // Onda simples: volume ao vivo (se o aparelho deixar medir) em barras que andam para a esquerda.
      try {
        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          audioCtx.current = ctx;
          const an = ctx.createAnalyser();
          an.fftSize = 256;
          ctx.createMediaStreamSource(stream).connect(an);
          const buf = new Uint8Array(an.fftSize);
          let ultimo = 0;
          const passo = (t: number) => {
            if (t - ultimo > 90) {
              ultimo = t;
              an.getByteTimeDomainData(buf);
              let max = 0;
              for (const v of buf) max = Math.max(max, Math.abs(v - 128));
              setBarras((b) => [...b.slice(1), Math.min(1, 0.1 + max / 60)]);
            }
            raf.current = requestAnimationFrame(passo);
          };
          raf.current = requestAnimationFrame(passo);
        }
      } catch { /* sem onda: o tempo continua */ }
    })();
    return () => { exec.vivo = false; if (rec.current && rec.current.state !== "inactive") { rec.current.onstop = null; rec.current.stop(); } soltar(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uma gravação por montagem
  }, []);

  // Relógio e parada automática em 60 s.
  useEffect(() => {
    if (estado !== "gravando") return;
    const t = setInterval(() => {
      const s = Math.floor((Date.now() - inicio.current) / 1000);
      setSeg(s);
      if (s >= MAX_AUDIO_S) { clearInterval(t); parar("parar"); }
    }, 250);
    return () => clearInterval(t);
  }, [estado, parar]);

  return (
    <div className="ch-grav" role="group" aria-label="Gravando áudio">
      <button type="button" className="ch-grav-x" aria-label="Cancelar gravação" onClick={() => (estado === "gravando" ? parar("cancelar") : onCancelar())}><IconeFechar tam={22} /></button>
      <span className={`ch-grav-ponto${estado === "gravando" ? " viva" : ""}`} aria-hidden="true" />
      <span className="ch-grav-tempo" aria-live="off">{estado === "pedindo" ? "Abrindo o microfone…" : `${rotuloDuracao(seg)} / ${rotuloDuracao(MAX_AUDIO_S)}`}</span>
      <span className="ch-grav-onda" aria-hidden="true">{barras.map((b, i) => <i key={i} style={{ height: `${Math.round(b * 100)}%` }} />)}</span>
      <button type="button" className="ch-conv-enviar" aria-label="Enviar áudio" disabled={estado === "pedindo"} onClick={() => (estado === "gravando" ? parar("enviar") : resultado.current && onEnviar(resultado.current))}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12l16-8-6 16-2-6-8-2z" /></svg>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- player

let tocandoAgora: HTMLAudioElement | null = null;

/** Balão de áudio: play/pause, barra e duração. O arquivo só é baixado ao tocar. Se a URL venceu (1 h), pede outra uma vez. */
export function PlayerAudio({ midia, onRenovar, minha }: { midia: MidiaChat; onRenovar: () => Promise<string | null>; minha: boolean }) {
  const el = useRef<HTMLAudioElement | null>(null);
  const [nova, setNova] = useState<{ de: string; url: string } | null>(null);
  const url = nova && nova.de === midia.url ? nova.url : midia.url;
  const setUrl = (u: string) => setNova({ de: midia.url, url: u });
  const [tocando, setTocando] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(midia.duracao ?? 0);
  const [falha, setFalha] = useState(false);
  const renovou = useRef(false);
  const querTocar = useRef(false);

  useEffect(() => () => { if (tocandoAgora === el.current) tocandoAgora = null; }, []);

  // Pior caso: o aparelho não sabe tocar este formato (ex.: WebM em iPhone antigo).
  const naoToca = typeof document !== "undefined" && midia.mime && !/wav/.test(midia.mime) && (() => { const a = document.createElement("audio"); return a.canPlayType(midia.mime) === ""; })();

  const alternar = async () => {
    const a = el.current;
    if (!a) return;
    if (!a.paused) return a.pause();
    if (tocandoAgora && tocandoAgora !== a) tocandoAgora.pause();
    tocandoAgora = a;
    querTocar.current = true;
    try { await a.play(); } catch { /* o onError cuida */ }
  };
  const erro = async () => {
    if (!renovou.current) {
      renovou.current = true;
      const n = await onRenovar().catch(() => null);
      if (n) { setUrl(n); if (querTocar.current) setTimeout(() => void el.current?.play().catch(() => setFalha(true)), 80); return; }
    }
    setFalha(true);
  };
  const total = dur > 0 && Number.isFinite(dur) ? dur : midia.duracao ?? 0;
  return (
    <div className={`ch-player${minha ? " minha" : ""}`}>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption -- recado de voz do chat: não há legenda */}
      <audio ref={el} src={naoToca ? undefined : url} preload="none"
        onPlay={() => setTocando(true)} onPause={() => setTocando(false)} onEnded={() => { setTocando(false); setPos(0); }}
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setDur(d); }}
        onError={() => void erro()} />
      <button type="button" className="ch-player-btn" aria-label={tocando ? "Pausar áudio" : "Tocar áudio"} disabled={Boolean(naoToca) || falha} onClick={() => void alternar()}>{tocando ? <IconePause tam={20} /> : <IconePlay tam={20} />}</button>
      <input type="range" className="ch-player-barra" min={0} max={Math.max(1, Math.round(total * 10))} value={Math.min(Math.round(pos * 10), Math.round(total * 10))} aria-label="Posição do áudio" disabled={Boolean(naoToca) || falha || total <= 0}
        onChange={(e) => { if (el.current) { el.current.currentTime = Number(e.target.value) / 10; setPos(Number(e.target.value) / 10); } }} />
      <span className="ch-player-tempo">{falha || naoToca ? "Não toca aqui" : tocando || pos > 0 ? `${rotuloDuracao(pos)} / ${rotuloDuracao(total)}` : rotuloDuracao(total)}</span>
    </div>
  );
}

// ---------------------------------------------------------------- foto

/** Miniatura no balão. Toque abre em tela cheia. A caixa já tem a proporção da foto (sem pulo ao carregar). */
export function FotoMiniatura({ midia, onAbrir, onRenovar }: { midia: MidiaChat; onAbrir: (url: string) => void; onRenovar: () => Promise<string | null> }) {
  const [nova, setNova] = useState<{ de: string; url: string } | null>(null);
  const url = nova && nova.de === midia.url ? nova.url : midia.url;
  const setUrl = (u: string) => setNova({ de: midia.url, url: u });
  const [falha, setFalha] = useState(false);
  const renovou = useRef(false);
  const l = midia.largura && midia.altura ? midia.largura : 4;
  const a = midia.largura && midia.altura ? midia.altura : 3;
  return (
    <button type="button" className="ch-foto" style={{ aspectRatio: `${l} / ${a}` }} onClick={() => onAbrir(url)} aria-label="Abrir a foto em tela cheia" disabled={falha}>
      {falha ? <span className="ch-foto-erro">Foto indisponível</span> : (
        // eslint-disable-next-line @next/next/no-img-element -- URL assinada de outro domínio; a foto já vem reduzida
        <img src={url} alt="Foto enviada na conversa" loading="lazy" decoding="async" onError={async () => {
          if (!renovou.current) { renovou.current = true; const n = await onRenovar().catch(() => null); if (n) return setUrl(n); }
          setFalha(true);
        }} />
      )}
    </button>
  );
}

/** Foto em tela cheia, com botão de fechar (e Esc / toque no fundo). */
export function FotoCheia({ url, onFechar }: { url: string; onFechar: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onFechar(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onFechar]);
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- Esc fecha pelo teclado (document) e há botão Fechar
    <div className="ch-foto-cheia" role="dialog" aria-label="Foto em tela cheia" onClick={onFechar}>
      <button type="button" className="ch-foto-fechar" aria-label="Fechar" onClick={onFechar}><IconeFechar tam={26} /></button>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- foto privada por URL assinada; o clique só impede que o toque na foto feche */}
      <img src={url} alt="Foto enviada na conversa" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}
