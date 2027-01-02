"use client";
// Mantém o menu e os botões do rodapé colados embaixo no iPhone (app instalado), mesmo quando o iOS não devolve a altura
// da tela depois do teclado. Regras em lib/chama-acesa/area-fixa.ts.
import { useEffect } from "react";
import { abreTeclado, faltaNaTela, maiorAltura } from "@/lib/chama-acesa/area-fixa";

const VAR = "--ch-falta";

const campoEmFoco = (): HTMLElement | null => {
  const a = document.activeElement;
  return a instanceof HTMLElement && (a.isContentEditable || abreTeclado(a.tagName, a.getAttribute("type") ?? "text")) ? a : null;
};

export function MenuNoLugar() {
  // 1) Tocar num botão fora do campo fecha o teclado do jeito certo, antes de o campo sumir da tela.
  // No bate-papo, a barra de escrever segura o teclado de propósito (enviar várias seguidas).
  useEffect(() => {
    const toque = (e: MouseEvent) => {
      const campo = campoEmFoco();
      const alvo = e.target instanceof Element ? e.target.closest("button, a, [role=button]") : null;
      if (!campo || !alvo || alvo.contains(campo) || !campo.closest(".ch") || alvo.closest(".ch-conv-campo")) return;
      campo.blur();
    };
    document.addEventListener("click", toque, true);
    return () => document.removeEventListener("click", toque, true);
  }, []);

  // 2) Se mesmo assim a área fixa ficou encolhida, empurra o menu de volta para baixo até o iOS se acertar.
  useEffect(() => {
    if ((navigator as Navigator & { standalone?: boolean }).standalone !== true) return;
    const raiz = document.documentElement;
    const regua = document.createElement("div");
    regua.setAttribute("aria-hidden", "true");
    regua.style.cssText = "position:fixed;inset:0;visibility:hidden;pointer-events:none;z-index:-1";
    document.body.appendChild(regua);
    let vistas: Record<number, number> = {};
    let aplicado = 0;
    let quadro = 0;
    const esperas = new Set<number>();
    const conferir = () => {
      quadro = 0;
      const r = regua.getBoundingClientRect();
      const m = { largura: r.width, altura: r.height, digitando: Boolean(campoEmFoco()) };
      vistas = maiorAltura(vistas, m);
      const falta = faltaNaTela(vistas, m);
      if (falta === aplicado) return;
      aplicado = falta;
      if (falta) raiz.style.setProperty(VAR, `${falta}px`);
      else raiz.style.removeProperty(VAR);
    };
    const jaJa = () => { if (!quadro) quadro = requestAnimationFrame(conferir); };
    const depois = (ms: number) => { const t = window.setTimeout(() => { esperas.delete(t); jaJa(); }, ms); esperas.add(t); };
    // Fechou o teclado: um empurrãozinho de 1 px faz o iOS recalcular a área; depois confere o resultado.
    const soltou = () => {
      const t = window.setTimeout(() => {
        esperas.delete(t);
        if (campoEmFoco()) return;
        const y = window.scrollY;
        window.scrollTo({ top: y > 0 ? y - 1 : 1, behavior: "instant" as ScrollBehavior });
        window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
        jaJa();
      }, 350);
      esperas.add(t);
      depois(900);
    };
    const voltou = () => { jaJa(); depois(500); };
    const vv = window.visualViewport;
    conferir();
    document.addEventListener("focusin", jaJa);
    document.addEventListener("focusout", soltou);
    document.addEventListener("visibilitychange", voltou);
    window.addEventListener("resize", jaJa);
    window.addEventListener("scroll", jaJa, { passive: true });
    vv?.addEventListener("resize", jaJa);
    vv?.addEventListener("scroll", jaJa);
    return () => {
      cancelAnimationFrame(quadro);
      esperas.forEach((t) => window.clearTimeout(t));
      document.removeEventListener("focusin", jaJa);
      document.removeEventListener("focusout", soltou);
      document.removeEventListener("visibilitychange", voltou);
      window.removeEventListener("resize", jaJa);
      window.removeEventListener("scroll", jaJa);
      vv?.removeEventListener("resize", jaJa);
      vv?.removeEventListener("scroll", jaJa);
      regua.remove();
      raiz.style.removeProperty(VAR);
    };
  }, []);
  return null;
}
