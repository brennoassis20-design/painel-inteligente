"use client";

// Player do devocional em áudio (botão "Ouvir o devocional"): play/pause, barra arrastável, tempo e velocidade 1x/1,25x.
// Sem autoplay (o iPhone exige um toque), playsinline e parada automática ao sair da tela. Só aparece nos dias com áudio (lib/chama-acesa/audios.ts).
import { useEffect, useRef, useState } from "react";
import { audioDoDia, formatarTempo } from "@/lib/chama-acesa/audios";
import "./cenas.css";

/** O áudio é Premium: quem é grátis vê o botão com cadeado e um convite. */
export function OuvirDevocional({ dia, premium = false, onPremium }: { dia: number; premium?: boolean; onPremium?: () => void }) {
  const src = audioDoDia(dia);
  const ref = useRef<HTMLAudioElement>(null);
  const arrastando = useRef(false);
  const [tocando, setTocando] = useState(false);
  const [atual, setAtual] = useState(0);
  const [total, setTotal] = useState(0);
  const [vel, setVel] = useState<1 | 1.25>(1);
  const [erro, setErro] = useState("");
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    const a = ref.current;
    a?.setAttribute("playsinline", "");
    a?.setAttribute("webkit-playsinline", "");
    // Sai da tela (ou muda de dia): para o áudio.
    return () => {
      a?.pause();
    };
  }, [src]);

  if (!src) return null;
  if (!premium) {
    return (
      <section className="ch-ouvir ch-ouvir-trava" aria-label="Ouvir o devocional (Premium)">
        <button type="button" className="ch-ouvir-play" onClick={onPremium} aria-label="Ouvir o devocional: recurso Premium">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1zm2 0h6V8a3 3 0 0 0-6 0v2z" /></svg>
        </button>
        <span className="ch-ouvir-tit">Ouvir o devocional · Premium</span>
        <p className="ch-ouvir-conv">Ouça a Palavra narrada, no trânsito ou antes de dormir. Conheça o Chama Acesa Premium.</p>
      </section>
    );
  }

  const alternar = async () => {
    const a = ref.current;
    if (!a) return;
    setErro("");
    setAberto(true);
    if (!a.paused) return a.pause();
    try {
      a.playbackRate = vel;
      await a.play();
    } catch {
      setErro("Não deu para tocar o áudio agora. Confira a conexão e tente de novo.");
    }
  };
  const mudarVelocidade = () => {
    const prox = vel === 1 ? 1.25 : 1;
    setVel(prox);
    if (ref.current) ref.current.playbackRate = prox;
  };

  return (
    <section className="ch-ouvir" aria-label="Ouvir o devocional">
      {/* eslint-disable-next-line jsx-a11y/media-has-caption -- narração do texto que já está na tela */}
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => setTotal(e.currentTarget.duration || 0)}
        onDurationChange={(e) => setTotal(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => { if (!arrastando.current) setAtual(e.currentTarget.currentTime); }}
        onPlay={() => setTocando(true)}
        onPause={() => setTocando(false)}
        onEnded={() => { setTocando(false); setAtual(0); }}
        onError={() => setErro("Não deu para carregar o áudio deste dia.")}
      />
      <button type="button" className="ch-ouvir-play" onClick={() => void alternar()} aria-label={tocando ? "Pausar o devocional" : "Ouvir o devocional"}>
        {tocando ? (
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.5" /><rect x="14" y="4" width="5" height="16" rx="1.5" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" /></svg>
        )}
      </button>
      <span className="ch-ouvir-tit">{tocando ? "Tocando o devocional" : aberto ? "Devocional em áudio" : "Ouvir o devocional"}</span>
      <button type="button" className="ch-ouvir-vel" aria-pressed={vel !== 1} aria-label={`Velocidade ${vel === 1 ? "normal" : "1,25 vezes"}. Trocar`} onClick={mudarVelocidade}>{vel === 1 ? "1x" : "1,25x"}</button>
      <div className="ch-ouvir-barra">
        <span aria-hidden="true">{formatarTempo(atual)}</span>
        <input
          type="range"
          min={0}
          max={total || 1}
          step={0.1}
          value={Math.min(atual, total || 1)}
          aria-label="Posição do áudio"
          aria-valuetext={`${formatarTempo(atual)} de ${formatarTempo(total)}`}
          onPointerDown={() => { arrastando.current = true; }}
          onPointerUp={() => { arrastando.current = false; }}
          onPointerCancel={() => { arrastando.current = false; }}
          onChange={(e) => {
            const v = Number(e.target.value);
            setAtual(v);
            if (ref.current) ref.current.currentTime = v;
          }}
        />
        <span aria-hidden="true">{formatarTempo(total)}</span>
      </div>
      {erro && <p className="ch-ouvir-erro" role="alert">{erro}</p>}
    </section>
  );
}
