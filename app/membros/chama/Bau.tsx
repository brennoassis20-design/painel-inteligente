"use client";

// Baú surpresa em tela cheia (estilo Duolingo): ele "pula" na tela, a pessoa toca 3 vezes (cada toque sacode e racha mais),
// no 3º abre com um clarão e sai o prêmio. O prêmio é decidido e gravado no servidor (ação abrirBau, idempotente).
// Só transform/opacity; navigator.vibrate quando existe; com "reduzir movimento" não há tremida nem faíscas (só fade).
import { useEffect, useRef, useState } from "react";
import { PREMIO_NIVEL, TOQUES_PARA_ABRIR, type NivelBau, type PremioBau } from "@/lib/chama-acesa/bau";
import { prepararSons, tocarSom } from "@/lib/chama-acesa/sons";
import { Talento } from "./Tesouro";
import "./bau.css";

function menosMovimento(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
/** O prêmio só sobe depois do "ta-dá" da abertura, mesmo que o servidor responda antes. */
const SUSPENSE_MS = 650;
const vibrar = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* sem vibração */ } };

const TITULO: Record<string, string> = { dia: "Um baú surpresa!", passo: "Olha o que apareceu!", meta: "Baú da meta!", juntos: "Baú da dupla!" };

/** Cores do baú por nível: madeira (corpo) e faixas. */
const CORES: Record<NivelBau, { mad: [string, string]; faixa: [string, string]; borda: string }> = {
  comum: { mad: ["#A0703F", "#6B4423"], faixa: ["#BFC5CC", "#7E858E"], borda: "#3E2612" },
  bronze: { mad: ["#D9894A", "#8A461A"], faixa: ["#FFC48A", "#C0702E"], borda: "#5A2A0A" },
  prata: { mad: ["#EEF3F8", "#93A2B4"], faixa: ["#FFFFFF", "#D4DDE8"], borda: "#4A5668" },
  ouro: { mad: ["#F5C94E", "#B7851A"], faixa: ["#FFF3B8", "#E8A020"], borda: "#6E4A08" },
};

/** Uma cena por baú; o pai troca o `key` quando passa ao próximo. */
function BauUm({ origem, rotulo, nivel, onAbrir, onColetar, onFechar }: { origem: string; rotulo: string; nivel: NivelBau; onAbrir: () => Promise<PremioBau | null>; onColetar: () => void; /** Sai da cena; o baú que não abriu continua guardado. */ onFechar: () => void }) {
  const cor = CORES[nivel] ?? CORES.comum;
  const nomeNivel = PREMIO_NIVEL[nivel]?.nome ?? "Comum";
  const [toques, setToques] = useState(0);
  // Trava a rolagem da página de trás enquanto o baú está na tela (senão "puxar" a tela mostra um vão embaixo).
  useEffect(() => {
    prepararSons(["bauToque1", "bauToque2", "bauAbre", "premio", "premioRaro"]);
    const html = document.documentElement, body = document.body;
    const antes = [html.style.overflow, body.style.overflow];
    html.style.overflow = "hidden"; body.style.overflow = "hidden";
    return () => { html.style.overflow = antes[0]; body.style.overflow = antes[1]; };
  }, []);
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
    const inicio = Date.now();
    try {
      const p = await onAbrir();
      if (p) {
        await new Promise((r) => window.setTimeout(r, Math.max(0, SUSPENSE_MS - (Date.now() - inicio))));
        setPremio(p);
        tocarSom(nivel === "ouro" || nivel === "prata" || p.brasa ? "premioRaro" : "premio");
      }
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
    tocarSom(n >= TOQUES_PARA_ABRIR ? "bauAbre" : n === 1 ? "bauToque1" : "bauToque2");
    if (n >= TOQUES_PARA_ABRIR) void abrirNoServidor();
  };

  return (
    <div className={`ch-cheia ch-bau-cena nivel-${nivel}${aberto ? " aberto" : ""}${reduzido ? " reduzido" : ""}`} data-toques={toques}>
      {!premio && <button type="button" className="ch-bau-fechar" onClick={onFechar} aria-label="Fechar. O baú fica guardado para abrir depois">✕</button>}
      <span className={`ch-bau-nivel nivel-${nivel}`}>Baú {nomeNivel}</span>
      <h1>{aberto ? (premio ? "Você ganhou!" : "Abrindo…") : TITULO[origem] ?? TITULO.dia}</h1>
      <p className="ch-suave">{aberto ? (premio ? "Uma recompensa pela sua fidelidade." : erro || "Só um instante…") : toques === 0 ? `${rotulo} Toque no baú ${TOQUES_PARA_ABRIR} vezes para abrir.` : `Mais ${TOQUES_PARA_ABRIR - toques} ${TOQUES_PARA_ABRIR - toques === 1 ? "toque" : "toques"}!`}</p>

      <div className="ch-bau-palco">
        <div className="ch-bau-luz" aria-hidden="true" />
        <button type="button" className="ch-bau-btn" onClick={tocar} aria-label={aberto ? "Baú aberto" : `Tocar no baú (${toques} de ${TOQUES_PARA_ABRIR})`} disabled={aberto && (Boolean(premio) || abrindo)}>
          <span className="ch-bau-pulo">
            <span key={sacode} className={`ch-bau-corpo${sacode > 0 && !aberto ? " sacode" : ""}`}>
              <svg viewBox="0 0 160 140" width="190" height="166" aria-hidden="true" focusable="false">
                <defs>
                  <linearGradient id="bauMad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={cor.mad[0]} /><stop offset="1" stopColor={cor.mad[1]} /></linearGradient>
                  <linearGradient id="bauOuro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={cor.faixa[0]} /><stop offset="1" stopColor={cor.faixa[1]} /></linearGradient>
                </defs>
                <rect x="14" y="62" width="132" height="66" rx="10" fill="url(#bauMad)" stroke={cor.borda} strokeWidth="3" />
                <rect x="14" y="80" width="132" height="8" fill="url(#bauOuro)" opacity="0.9" />
                <g className="ch-bau-tampa">
                  <path d="M14 66V50a36 36 0 0 1 36-36h60a36 36 0 0 1 36 36v16z" fill="url(#bauMad)" stroke={cor.borda} strokeWidth="3" />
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
        <>
          <p className="ch-nota" role="alert">{erro}</p>
          <button type="button" className="ch-btn ch-btn-claro" onClick={onFechar}>Fechar e abrir depois</button>
        </>
      ) : (
        <div className="ch-bau-pontos" aria-hidden="true">{Array.from({ length: TOQUES_PARA_ABRIR }, (_, i) => <i key={i} className={i < toques ? "on" : ""} />)}</div>
      )}
    </div>
  );
}

/** Mostra os baús da lista, um depois do outro. `onAbrir(id)` pede ao servidor e devolve o prêmio. */
export function BauTela({ baus, onAbrir, onFim }: { baus: { id: string; origem: string; nivel?: NivelBau }[]; onAbrir: (id: string) => Promise<PremioBau | null>; onFim: () => void }) {
  const [i, setI] = useState(0);
  const b = baus[i];
  if (!b) return null;
  const textoOrigem = b.origem === "meta" ? "Você bateu uma meta de chama." : b.origem === "passo" ? "Um passo a mais com Deus." : b.origem === "juntos" ? "Vocês fizeram o devocional juntos." : "Você cumpriu o dia de hoje.";
  return (
    <BauUm
      key={b.id}
      origem={b.origem}
      nivel={b.nivel ?? (b.origem === "meta" || b.origem === "juntos" ? "prata" : "comum")}
      rotulo={textoOrigem}
      onAbrir={() => onAbrir(b.id)}
      onColetar={() => (i + 1 < baus.length ? setI(i + 1) : onFim())}
      onFechar={onFim}
    />
  );
}
