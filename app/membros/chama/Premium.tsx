"use client";

import { NOME_PREMIUM } from "@/lib/chama-acesa/premium";
import type { OfertasChama } from "@/lib/chama-acesa/precos";
import { OfertasBloco } from "./Ofertas";

export const BENEFICIOS_PREMIUM = [
  "Sem anúncios",
  "Devocional narrado: ouça a Palavra do dia",
  "3 brasas guardadas (em vez de 2)",
  "Selo Premium no seu perfil",
] as const;

/** Tela "Seja Premium": benefícios + mensal e vitalício (vitalício em destaque). O núcleo do app continua grátis. */
export function PremiumTela({ ofertas, hrefs, onVoltar, semLinks }: { ofertas: OfertasChama; hrefs: { vitalicio: string | null; mensal: string | null }; onVoltar: () => void; semLinks?: React.ReactNode }) {
  return (
    <div className="ch-cheia ch-pag ch-premium">
      <header className="ch-pag-cab">
        <span className="ch-pag-selo">★ {NOME_PREMIUM}</span>
        <h1>O Chama Acesa é grátis.<br />O Premium ajuda a mantê-lo.</h1>
        <p>Sua chama, os 21 dias, a Bíblia, a liga e os amigos continuam grátis para sempre. O Premium acrescenta conforto e apoia o projeto.</p>
      </header>
      <ul className="ch-beneficios">
        {BENEFICIOS_PREMIUM.map((b) => <li key={b}>{b}</li>)}
      </ul>
      {hrefs.vitalicio || hrefs.mensal ? <OfertasBloco ofertas={ofertas} hrefs={hrefs} /> : (semLinks ?? <p className="ch-nota">Os links de compra ainda não foram configurados (CHAMA_CHECKOUT_VITALICIO_URL e CHAMA_CHECKOUT_MENSAL_URL).</p>)}
      <button type="button" className="ch-link" onClick={onVoltar}>Agora não</button>
    </div>
  );
}

/** Convite leve depois de completar o dia (o chamador controla a frequência: 1x a cada 3 dias). */
export function ConvitePremium({ onVer }: { onVer: () => void }) {
  return (
    <div className="ch-card ch-convite-premium">
      <span className="ch-etiqueta">★ Premium</span>
      <p className="ch-suave">Quer ouvir o devocional narrado e ficar sem anúncios? Conheça o Chama Acesa Premium.</p>
      <button type="button" className="ch-btn ch-btn-claro" onClick={onVer}>Conhecer o Premium</button>
    </div>
  );
}
