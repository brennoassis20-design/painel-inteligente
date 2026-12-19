"use client";

// Baú surpresa em tela cheia (estilo Duolingo): ele "pula" na tela, a pessoa toca 3 vezes (cada toque sacode e racha mais),
// no 3º abre com um clarão e sai o prêmio. O prêmio é decidido e gravado no servidor (ação abrirBau, idempotente).
// Só transform/opacity; navigator.vibrate quando existe; com "reduzir movimento" não há tremida nem faíscas (só fade).
import { useRef, useState } from "react";
import { TOQUES_PARA_ABRIR, type PremioBau } from "@/lib/chama-acesa/bau";
import { Talento } from "./Tesouro";
import "./bau.css";

function menosMovimento(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
const vibrar = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* sem vibração */ } };

const TITULO: Record<string, string> = { dia: "Um baú surpresa!", passo: "Olha o que apareceu!", meta: "Baú da meta!", juntos: "Baú da dupla!" };

/** Uma cena por baú; o pai troca o `key` quando passa ao próximo. */
function BauUm({ origem, rotulo, onAbrir, onColetar }: { origem: string; rotulo: string; onAbrir: () => Promise<PremioBau | null>; onColetar: () => void }) {
  const [toques, setToques] = useState(0);
  const [sacode, setSacode] = useState(0);
  const [premio, setPremio] = useState<PremioBau | null>(null);
  const [erro, setErro] = useState("");
  const [abrindo, setAbrindo] = useState(false);
  const ocupado = useRef(false);
  const aberto = toques >= TOQUES_PARA_ABRIR;
  const reduzido = menosMovimento();

  const abrirNoServidor = async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    setAbrindo(true);
    setErro("");
    try {
      const p = await onAbrir();
      if (p) setPremio(p);
      else setErro("Não deu para abrir o baú agora. Toque para tentar de novo.");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para abrir o baú agora. Toque para tentar de novo.");
    } finally {
      ocupado.current = false;
      setAbrindo(false);
    }
  };

  const tocar = () => {
    if (aberto) {
      if (!premio && !abrindo) void abrirNoServidor(); // falhou antes: tenta de novo
      return;
    }
    const n = toques + 1;
    setToques(n);
    setSacode((s) => s + 1);
    vibrar(n >= TOQUES_PARA_ABRIR ? [30, 40, 70] : 18);
    if (n >= TOQUES_PARA_ABRIR) void abrirNoServidor();
  };

  return (
    <div className={`ch-cheia ch-bau-cena${aberto ? " aberto" : ""}${reduzido ? " reduzido" : ""}`} data-toques={toques}>
      <h1>{aberto ? (premio ? "Você ganhou!" : "Abrindo…") : TITULO[origem] ?? TITULO.dia}</h1>
      <p className="ch-suave">{aberto ? (premio ? "Uma recompensa pela sua fidelidade." : erro || "Só um instante…") : toques === 0 ? `${rotulo} Toque no baú ${TOQUES_PARA_ABRIR} vezes para abrir.` : `Mais ${TOQUES_PARA_ABRIR - toques} ${TOQUES_PARA_ABRIR - toques === 1 ? "toque" : "toques"}!`}</p>

      <div className="ch-bau-palco">
        <div className="ch-bau-luz" aria-hidden="true" />
        <button type="button" className="ch-bau-btn" onClick={tocar} aria-label={aberto ? "Baú aberto" : `Tocar no baú (${toques} de ${TOQUES_PARA_ABRIR})`} disabled={aberto && (Boolean(premio) || abrindo)}>
          <span className="ch-bau-pulo">
            <span key={sacode} className={`ch-bau-corpo${sacode > 0 && !aberto ? " sacode" : ""}`}>
              <svg viewBox="0 0 160 140" width="190" height="166" aria-hidden="true" focusable="false">
                <defs>
                  <linearGradient id="bauMad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B9722F" /><stop offset="1" stopColor="#7A4318" /></linearGradient>
                  <linearGradient id="bauOuro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFE08A" /><stop offset="1" stopColor="#E8A020" /></linearGradient>
                </defs>
                <rect x="14" y="62" width="132" height="66" rx="10" fill="url(#bauMad)" stroke="#4A260C" strokeWidth="3" />
                <rect x="14" y="80" width="132" height="8" fill="url(#bauOuro)" opacity="0.9" />
                <g className="ch-bau-tampa">
                  <path d="M14 66V50a36 36 0 0 1 36-36h60a36 36 0 0 1 36 36v16z" fill="url(#bauMad)" stroke="#4A260C" strokeWidth="3" />
                  <rect x="14" y="52" width="132" height="10" fill="url(#bauOuro)" />
                </g>
                <rect x="68" y="58" width="24" height="26" rx="5" fill="url(#bauOuro)" stroke="#8A5A10" strokeWidth="2.5" />
                <circle cx="80" cy="70" r="3.4" fill="#4A260C" />
                <g className="ch-bau-rachas" fill="none" stroke="#2A1305" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path className="r1" d="M40 66l8 14-6 10 8 12" />
                  <path className="r2" d="M112 64l-6 12 8 10-6 14" />
                  <path className="r3" d="M80 22l-6 12 10 8-8 12" />
                </g>
              </svg>
            </span>
          </span>
        </button>
        {aberto && (
          <div className="ch-bau-faiscas" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ["--a" as string]: `${i * (360 / 14)}deg`, ["--d" as string]: `${90 + (i % 4) * 26}px`, animationDelay: `${(i % 5) * 30}ms` }} />)}
          </div>
        )}
        {premio && (
          <div className="ch-bau-premio" role="status">
            <div className="item"><Talento tam={34} /><b>+{premio.talentos}</b><span>talentos</span></div>
            {premio.brasa && <div className="item brasa"><i className="ch-brasa-i" aria-hidden="true" /><b>+1</b><span>brasa guardada</span></div>}
          </div>
        )}
      </div>

      {premio ? (
        <button type="button" className="ch-btn ch-btn-grande" onClick={onColetar}>Coletar</button>
      ) : aberto && erro ? (
        <p className="ch-nota" role="alert">{erro}</p>
      ) : (
        <div className="ch-bau-pontos" aria-hidden="true">{Array.from({ length: TOQUES_PARA_ABRIR }, (_, i) => <i key={i} className={i < toques ? "on" : ""} />)}</div>
      )}
    </div>
  );
}

/** Mostra os baús da lista, um depois do outro. `onAbrir(id)` pede ao servidor e devolve o prêmio. */
export function BauTela({ baus, onAbrir, onFim }: { baus: { id: string; origem: string }[]; onAbrir: (id: string) => Promise<PremioBau | null>; onFim: () => void }) {
  const [i, setI] = useState(0);
  const b = baus[i];
  if (!b) return null;
  const textoOrigem = b.origem === "meta" ? "Você bateu uma meta de chama." : b.origem === "passo" ? "Um passo a mais com Deus." : b.origem === "juntos" ? "Vocês fizeram o devocional juntos." : "Você cumpriu o dia de hoje.";
  return (
    <BauUm
      key={b.id}
      origem={b.origem}
      rotulo={textoOrigem}
      onAbrir={() => onAbrir(b.id)}
      onColetar={() => (i + 1 < baus.length ? setI(i + 1) : onFim())}
    />
  );
}
