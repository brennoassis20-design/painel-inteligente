"use client";

// Tour do app (coach marks): escurece a tela, destaca o elemento real e mostra um balão curto.
// Sem elemento na tela (ex.: sem conta), vira cartão central. Troca de aba sozinho. Teclado: Enter/→ próximo, ← voltar, Esc pula.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PASSOS_TOUR, passosDoTour, type AbaTour, type PassoTour } from "@/lib/chama-acesa/tour";
import type { VisaoInstalar } from "@/lib/chama-acesa/instalar-regra";
import { InstalarCorpo } from "./Instalar";
import "./tour.css";

interface Retangulo { top: number; left: number; width: number; height: number }

function menosMovimento(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function achar(passo: PassoTour): HTMLElement | null {
  for (const s of passo.alvo) {
    const el = document.querySelector<HTMLElement>(s);
    if (el && el.getClientRects().length > 0) return el;
  }
  return null;
}

export interface TourProps {
  aba: AbaTour;
  onAba: (aba: AbaTour) => void;
  /** Fim do tour. `acender` = a pessoa tocou no botão final e ainda não fez o dia de hoje. */
  onFim: (acender: boolean) => void;
  feitoHoje: boolean;
  passos?: readonly PassoTour[];
  /** Como instalar neste celular; "nada" (já instalado, computador, app da Play Store) pula o passo de instalar. */
  visaoInstalar?: VisaoInstalar;
}

export function Tour({ aba, onAba, onFim, feitoHoje, passos: passosBase = PASSOS_TOUR, visaoInstalar = "nada" }: TourProps) {
  const passos = passosDoTour(visaoInstalar, passosBase);
  const [i, setI] = useState(0);
  const [ret, setRet] = useState<Retangulo | null>(null);
  const balaoRef = useRef<HTMLDivElement>(null);
  const passo = passos[i];
  const ultimo = i === passos.length - 1;

  // Troca de aba quando o passo é de outra.
  useEffect(() => {
    if (passo.aba !== aba) onAba(passo.aba);
  }, [passo, aba, onAba]);

  // Mede o elemento (a aba pode demorar um quadro para montar); repete em resize/scroll.
  const medir = useCallback(() => {
    const el = achar(passo);
    if (!el) return setRet(null);
    const r = el.getBoundingClientRect();
    setRet({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [passo]);
  useLayoutEffect(() => {
    if (passo.aba !== aba) return;
    let tentativas = 0;
    let quadro = 0;
    const tentar = () => {
      const el = achar(passo);
      if (!el && tentativas++ < 12) {
        quadro = requestAnimationFrame(tentar);
        return;
      }
      if (el) {
        const altura = el.getBoundingClientRect().height;
        el.scrollIntoView({ block: altura > window.innerHeight * 0.55 ? "start" : "center", behavior: "instant" as ScrollBehavior });
      }
      medir();
    };
    tentar();
    const aoMexer = () => medir();
    window.addEventListener("resize", aoMexer);
    window.addEventListener("scroll", aoMexer, { passive: true });
    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener("resize", aoMexer);
      window.removeEventListener("scroll", aoMexer);
    };
  }, [passo, aba, medir]);

  // Trava a rolagem do fundo e devolve o foco ao botão principal a cada passo.
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = antes; };
  }, []);
  useEffect(() => {
    balaoRef.current?.querySelector<HTMLButtonElement>("[data-principal]")?.focus({ preventScroll: true });
  }, [i]);

  const proximo = () => (ultimo ? onFim(!feitoHoje) : setI((n) => n + 1));
  const voltar = () => setI((n) => Math.max(0, n - 1));
  const aoTeclar = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onFim(false); }
    else if (e.key === "ArrowRight") { e.preventDefault(); proximo(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); voltar(); }
    else if (e.key === "Tab") {
      // Foco preso no balão.
      const bs = Array.from(balaoRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
      if (bs.length === 0) return;
      const pos = bs.indexOf(document.activeElement as HTMLButtonElement);
      const alvo = e.shiftKey ? (pos <= 0 ? bs[bs.length - 1] : bs[pos - 1]) : pos === bs.length - 1 ? bs[0] : bs[pos + 1];
      e.preventDefault();
      alvo.focus();
    }
  };

  const teclaRef = useRef(aoTeclar);
  useEffect(() => { teclaRef.current = aoTeclar; });
  useEffect(() => {
    const f = (e: KeyboardEvent) => teclaRef.current(e);
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, []);

  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const emCima = ret ? ret.top + ret.height / 2 > vh * 0.5 : false; // elemento embaixo → balão no alto
  const pad = 6;
  const foco = ret
    ? { top: Math.max(0, ret.top - pad), left: Math.max(0, ret.left - pad), width: ret.width + pad * 2, height: Math.min(ret.height + pad * 2, vh) }
    : null;
  const ultimoRotulo = feitoHoje ? "Concluir" : "Acender a chama de hoje";

  return (
    <div className={`ch-tour${menosMovimento() ? " calmo" : ""}`} role="dialog" aria-modal="true" aria-labelledby="ch-tour-titulo">
      {foco ? <div className="ch-tour-foco" style={foco} aria-hidden="true" /> : <div className="ch-tour-fundo" aria-hidden="true" />}
      <div ref={balaoRef} className={`ch-tour-balao ${foco ? (emCima ? "no-alto" : "embaixo") : "central"}${passo.instalar ? " instalar" : ""}`} key={passo.id}>
        <button type="button" className="ch-tour-pular" onClick={() => onFim(false)}>Pular tour</button>
        <h2 id="ch-tour-titulo">{passo.titulo}</h2>
        <p aria-live="polite">{passo.texto}</p>
        {passo.instalar && visaoInstalar !== "nada" && <div className="ch-tour-instalar"><InstalarCorpo visao={visaoInstalar} /></div>}
        <div className="ch-tour-rodape">
          <div className="ch-tour-bolinhas" role="img" aria-label={`Passo ${i + 1} de ${passos.length}`}>
            {passos.map((p, n) => <i key={p.id} className={n === i ? "on" : n < i ? "feito" : ""} />)}
          </div>
          <div className="ch-tour-botoes">
            {i > 0 && <button type="button" className="ch-tour-voltar" onClick={voltar}>Voltar</button>}
            <button type="button" className="ch-tour-proximo" data-principal onClick={proximo}>{ultimo ? ultimoRotulo : passo.id === "boas-vindas" ? "Começar" : passo.instalar ? "Continuar" : "Próximo"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
