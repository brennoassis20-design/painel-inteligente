"use client";

// Publicação da Comunidade: o personagem da pessoa comemorando a conquista. O cenário muda com o tipo; quem não tem personagem
// aparece com a foto (ou a inicial) dentro da chama. Corpo e cabeça são imagens separadas, para a cabeça se mexer sozinha.
// A festa roda ao aparecer na tela, ao tocar e quando `sinal` muda; depois o personagem só respira. Só transform/opacity.
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { ItemFeed } from "@/lib/chama-acesa/amigos";
import type { Avatar3 } from "@/lib/chama-acesa/avatar3d";
import { CHAMA_ALTURA, CHAMA_EXTERNA, CHAMA_INTERNA, CHAMA_LARGURA } from "@/lib/chama-acesa/chama-svg";
import { inicialDe } from "@/lib/chama-acesa/conta";
import { partesAvatar3 } from "./Boneco3";
import "./comemoracao.css";

const FESTA_MS = 3100;
const TOQUE_DUPLO_MS = 320;
const semMovimento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const n = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
const seguidos = (d: number) => (d > 1 ? `${d} dias seguidos` : "Acendeu a chama hoje");

function Fogo({ classe }: { classe: string }) {
  const id = useId();
  return (
    <div className={`fogo ${classe}`}>
      <svg viewBox={`0 0 ${CHAMA_LARGURA} ${CHAMA_ALTURA}`} focusable="false">
        <defs>
          <linearGradient id={`${id}o`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD36B" /><stop offset="0.5" stopColor="#FF8A1F" /><stop offset="1" stopColor="#E5421A" /></linearGradient>
          <linearGradient id={`${id}i`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF3C4" /><stop offset="1" stopColor="#FFC247" /></linearGradient>
        </defs>
        <path d={CHAMA_EXTERNA} fill={`url(#${id}o)`} />
        <path d={CHAMA_INTERNA} fill={`url(#${id}i)`} />
      </svg>
    </div>
  );
}

const Livro = () => (
  <div className="livro">
    <svg viewBox="0 0 200 92" focusable="false">
      <path fill="#7a3a16" d="M4 22 L100 34 L196 22 V84 L100 92 L4 84Z" />
      <path fill="#fffaf0" d="M12 14 Q60 6 100 28 V86 Q60 66 12 76Z" />
      <path fill="#f3e4c8" d="M188 14 Q140 6 100 28 V86 Q140 66 188 76Z" />
      <path stroke="#c9a878" strokeWidth="3" strokeLinecap="round" fill="none" d="M26 28q30-3 58 10M26 42q30-3 58 10M26 56q30-3 58 10M174 28q-30-3-58 10M174 42q-30-3-58 10M174 56q-30-3-58 10" />
    </svg>
  </div>
);

/** Personagem em duas partes (ou a foto/inicial num disco). Só monta quando a publicação está perto de aparecer. */
function Figura({ quem, perto }: { quem: ItemFeed["quem"]; perto: boolean }) {
  const [partes, setPartes] = useState<{ corpo: string; cabeca: string } | null>(null);
  const a = quem.avatar ?? null;
  const chave = a ? JSON.stringify(a) : "";
  useEffect(() => {
    if (!chave || !perto) return;
    let vivo = true;
    partesAvatar3(JSON.parse(chave) as Avatar3, 260).then((p) => { if (vivo) setPartes(p); }).catch(() => undefined);
    return () => { vivo = false; };
  }, [chave, perto]);
  return (
    <div className="fig">
      <div className="sombra" />
      <div className="pulo">
        {a ? (
          partes && <div className="corpo"><img src={partes.corpo} alt="" draggable={false} /><img className="cabeca" src={partes.cabeca} alt="" draggable={false} /></div>
        ) : (
          <div className="corpo disco">{quem.foto ? <img src={quem.foto} alt="" loading="lazy" draggable={false} /> : inicialDe(quem.nome)}</div>
        )}
      </div>
    </div>
  );
}

type Particula = "confete" | "brasas" | "coracoes" | "luzes";
interface Cena { classe: string; particula: Particula; quantas: number; legenda: string; fundo: ReactNode; frente?: ReactNode }

/** O dia cumprido é a conquista mais comum: quatro cenários, sempre o mesmo para a mesma publicação. */
const DIAS = ["tarde", "manha", "noite", "campo"] as const;
export const cenarioDoDia = (id: string) => DIAS[[...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % DIAS.length];

function cenaDe(item: ItemFeed): Cena {
  const d = item.dados ?? {};
  const grande = (v: number) => <div className={`num t${Math.min(5, String(v).length)}`}>{v}</div>;
  switch (item.tipo) {
    case "meta": return { classe: "meta", particula: "confete", quantas: 46, legenda: `${n(d.dia)} dias de chama`, fundo: <><div className="raios" />{grande(n(d.dia))}<div className="chao" /></> };
    case "liga": return { classe: "liga subida", particula: "confete", quantas: 34, legenda: `🏆 Liga ${String(d.liga ?? "").slice(0, 40)}`.trim(), fundo: <><div className="raios" /><div className="degrau" /></> };
    case "restaurada": return { classe: "restaurada renasce", particula: "brasas", quantas: 26, legenda: n(d.chama) ? `A chama voltou: ${n(d.chama)} ${n(d.chama) === 1 ? "dia" : "dias"}` : "A chama voltou", fundo: <><div className="chao" /><div className="luz" /><Fogo classe="tras" /></> };
    case "versos": return { classe: "versos danca", particula: "coracoes", quantas: 16, legenda: `${n(d.n).toLocaleString("pt-BR")} versículos no coração`, fundo: <>{grande(n(d.n))}<div className="chao" /></> };
    case "plano": return { classe: "plano danca", particula: "luzes", quantas: 16, legenda: `${String(d.nome ?? "Plano de leitura").slice(0, 60)}, completo`, fundo: <><div className="raios" /><div className="chao" /></>, frente: <Livro /> };
    default: {
      const comum = <><div className="morro" /><div className="morro b" /><div className="chao" /><div className="luz" /></>;
      const base = { classe: `dia ${cenarioDoDia(item.id)}`, particula: "brasas" as const, quantas: 16, legenda: item.tipo === "dia" ? seguidos(n(d.chama)) : "Nova conquista" };
      return item.quem.avatar ? { ...base, fundo: comum, frente: <Fogo classe="lado" /> } : { ...base, fundo: comum };
    }
  }
}

const CONFETE = ["#ff5a3c", "#ffd23f", "#3bb7a4", "#6c7bff", "#ff8ac0", "#ffffff"];

function soltar(palco: HTMLElement, tipo: Particula, quantas: number, xFogo: number) {
  const L = palco.clientWidth, A = palco.clientHeight, r = Math.random;
  for (let k = 0; k < quantas; k++) {
    const e = document.createElement("span");
    e.className = `voa ${tipo}`;
    const x = r() * L;
    let q: Keyframe[], dur: number, espera: number, curva = "ease-out";
    if (tipo === "confete") {
      const w = 6 + r() * 7;
      Object.assign(e.style, { width: `${w}px`, height: `${w * (1 + r())}px`, borderRadius: r() < 0.3 ? "50%" : "2px", background: CONFETE[k % CONFETE.length] });
      const lado = k % 2 ? L * 1.02 : -L * 0.02;
      q = [{ transform: `translate(${lado}px,${A * 0.7}px)`, opacity: 1 }, { transform: `translate(${(lado + x) / 2}px,${A * (0.02 + r() * 0.25)}px) rotate(${r() * 500}deg)`, opacity: 1, offset: 0.32, easing: "ease-in" }, { transform: `translate(${x}px,${A * 1.05}px) rotate(${r() * 1100}deg)`, opacity: 1 }];
      dur = 2200 + r() * 1300; espera = r() * 500; curva = "cubic-bezier(.1,.7,.4,1)";
    } else if (tipo === "coracoes") {
      e.textContent = "💛";
      e.style.fontSize = `${18 + r() * 22}px`;
      q = [{ transform: `translate(${x}px,${A}px) scale(.4)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${x + (r() - 0.5) * 90}px,${-A * 0.1}px) rotate(${(r() - 0.5) * 50}deg)`, opacity: 0 }];
      dur = 2300 + r() * 1200; espera = r() * 900;
    } else {
      const w = 4 + r() * 6, cx = L * xFogo;
      Object.assign(e.style, { width: `${w}px`, height: `${w}px` });
      q = [{ transform: `translate(${cx + (r() - 0.5) * L * 0.3}px,${A * 0.78}px)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${cx + (r() - 0.5) * L * 0.9}px,${A * r() * 0.35}px) scale(.3)`, opacity: 0 }];
      dur = 1700 + r() * 1400; espera = r() * 1100;
    }
    palco.append(e);
    e.animate(q, { duration: dur, delay: espera, easing: curva, fill: "backwards" }).onfinish = () => e.remove();
  }
}

export function Comemoracao({ item, sinal = 0, onToqueDuplo }: { item: ItemFeed; /** Muda = comemora de novo (reagiu, comentou). */ sinal?: number; onToqueDuplo?: () => void }) {
  const palco = useRef<HTMLButtonElement>(null);
  const [perto, setPerto] = useState(false);
  const fim = useRef(0);
  const ultimo = useRef(0);
  const cena = cenaDe(item);
  const { particula, quantas } = cena;
  const xFogo = item.tipo === "dia" && item.quem.avatar ? 0.8 : 0.5;

  const festa = useCallback(() => {
    const p = palco.current;
    if (!p || semMovimento()) return;
    window.clearTimeout(fim.current);
    p.querySelectorAll(".voa:not(.enorme)").forEach((e) => e.remove());
    p.classList.remove("festa");
    void p.offsetWidth; // recomeça as animações do zero
    p.classList.add("festa");
    soltar(p, particula, quantas, xFogo);
    fim.current = window.setTimeout(() => p.classList.remove("festa"), FESTA_MS);
  }, [particula, quantas, xFogo]);

  useEffect(() => {
    const p = palco.current;
    if (!p) return;
    if (typeof IntersectionObserver === "undefined") { const t = window.setTimeout(() => setPerto(true), 0); return () => window.clearTimeout(t); }
    let dentro = false;
    // Monta a imagem um pouco antes de aparecer.
    const chega = new IntersectionObserver((l) => { if (l.some((x) => x.isIntersecting)) { setPerto(true); chega.disconnect(); } }, { rootMargin: "500px 0px" });
    const ve = new IntersectionObserver(([x]) => {
      if (!dentro && x.intersectionRatio >= 0.55) { dentro = true; p.classList.add("viva"); festa(); }
      else if (dentro && x.intersectionRatio < 0.2) { dentro = false; p.classList.remove("viva", "festa"); }
    }, { threshold: [0, 0.2, 0.55] });
    chega.observe(p);
    ve.observe(p);
    return () => { chega.disconnect(); ve.disconnect(); window.clearTimeout(fim.current); };
  }, [festa]);

  const sinalVisto = useRef(sinal);
  useEffect(() => { if (sinal !== sinalVisto.current) { sinalVisto.current = sinal; festa(); } }, [sinal, festa]);

  const tocar = () => {
    const agora = Date.now();
    const duplo = agora - ultimo.current < TOQUE_DUPLO_MS;
    ultimo.current = duplo ? 0 : agora;
    if (!duplo || !onToqueDuplo) return festa();
    onToqueDuplo();
    const p = palco.current;
    if (!p || semMovimento()) return;
    const g = document.createElement("span");
    g.className = "voa enorme";
    g.textContent = "🔥";
    p.append(g);
    g.animate([{ transform: "scale(.2)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: 0.25 }, { transform: "scale(1)", opacity: 1, offset: 0.65 }, { transform: "scale(1.2) translateY(-30%)", opacity: 0 }], { duration: 900, easing: "ease-out" }).onfinish = () => g.remove();
  };

  return (
    <button ref={palco} type="button" className={`ch-cm ${cena.classe}${item.quem.avatar ? "" : " semboneco"}`} style={{ "--ch-cm-num": "var(--ch-f-bric)" } as CSSProperties} onClick={tocar} aria-label={`${item.texto}. Toque para ver a comemoração de novo.`}>
      {cena.fundo}
      {!item.quem.avatar && item.tipo !== "restaurada" && item.tipo !== "liga" && <Fogo classe="tras" />}
      <Figura quem={item.quem} perto={perto} />
      {cena.frente}
      <span className="leg"><span>{cena.legenda}</span></span>
    </button>
  );
}
