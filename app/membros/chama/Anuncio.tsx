"use client";

// Banner discreto, DESLIGADO por padrão. Só renderiza (e só carrega script) com NEXT_PUBLIC_CHAMA_ADS=adsense,
// para quem não é Premium e nas telas permitidas (fim do dia concluído, Liga, feed). Ver lib/chama-acesa/premium.ts.
import { useEffect } from "react";
import { modoAnuncio, podeMostrarAnuncio, type TelaAnuncio } from "@/lib/chama-acesa/premium";

const CLIENT = process.env.NEXT_PUBLIC_CHAMA_ADS_CLIENT || "";
const SLOT = process.env.NEXT_PUBLIC_CHAMA_ADS_SLOT || "";

export function Anuncio({ tela, premium }: { tela: TelaAnuncio; premium: boolean }) {
  const modo = modoAnuncio(process.env.NEXT_PUBLIC_CHAMA_ADS);
  const mostrar = podeMostrarAnuncio({ premium, tela, modo }) && Boolean(CLIENT && SLOT);
  useEffect(() => {
    if (!mostrar) return;
    // TODO(ads): confirmar política do AdSense para PWA/app instalado antes de ligar em produção.
    if (!document.querySelector("script[data-chama-ads]")) {
      const s = document.createElement("script");
      s.async = true;
      s.crossOrigin = "anonymous";
      s.dataset.chamaAds = "1";
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(CLIENT)}`;
      document.head.appendChild(s);
    }
    try {
      ((window as unknown as { adsbygoogle?: unknown[] }).adsbygoogle ||= []).push({});
    } catch { /* sem anúncio */ }
  }, [mostrar]);
  if (!mostrar) return null;
  return (
    <aside className="ch-anuncio" aria-label="Anúncio">
      <small>Anúncio</small>
      <ins className="adsbygoogle" style={{ display: "block", minHeight: 60 }} data-ad-client={CLIENT} data-ad-slot={SLOT} data-ad-format="horizontal" data-full-width-responsive="true" />
    </aside>
  );
}

/** "Assista e ganhe" (recompensado): esqueleto DESLIGADO (NEXT_PUBLIC_CHAMA_RECOMPENSADO=on liga o botão). A regra (1/dia) está em premium.ts. */
export function AssistaEGanhe({ premium, onAssistir }: { premium: boolean; onAssistir?: () => void }) {
  if (premium || process.env.NEXT_PUBLIC_CHAMA_RECOMPENSADO !== "on") return null;
  // TODO(ads): chamar o anúncio recompensado do provedor; ao concluir, chamar a ação do servidor que usa aplicarAssistaEGanha().
  return <button type="button" className="ch-btn ch-btn-claro" onClick={onAssistir}>Assista e ganhe +1 brasa ou +20 talentos</button>;
}
