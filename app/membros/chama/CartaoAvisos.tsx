"use client";

// Cartão em tela cheia "Ative as notificações" (regra de quando mostrar: lib/chama-acesa/avisos-regra.ts).
// Android/iPhone instalado: botão Ativar. iPhone fora da tela de início: o Safari não deixa pedir permissão, então ensina a instalar primeiro.
import { useState } from "react";
import { BENEFICIOS_AVISOS, TEXTO_AVISOS, type Momento, type VarianteAvisos } from "@/lib/chama-acesa/avisos-regra";
import type { VisaoInstalar } from "@/lib/chama-acesa/instalar-regra";
import { InstalarCorpo } from "./Instalar";
import { Chama } from "./Chama";

export function CartaoAvisos({ momento, variante, visao, onAtivar, onDepois }: { momento: Momento; variante: VarianteAvisos; visao: VisaoInstalar; onAtivar: () => Promise<void>; onDepois: () => void }) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const t = TEXTO_AVISOS[momento];
  const instalar = variante === "instalar-primeiro";
  return (
    <div className="ch-avisos-cheio" role="dialog" aria-modal="true" aria-label="Ative as notificações">
      <div className="ch-avisos-col">
        <div className="ch-mascote"><Chama dias={3} tamanho={72} /></div>
        <h2>{t.titulo}</h2>
        <p className="ch-suave">{t.sub}</p>
        <ul className="ch-avisos-lista">
          {BENEFICIOS_AVISOS.map((b) => <li key={b}><span aria-hidden="true">🔔</span> {b}</li>)}
        </ul>
        {instalar ? (
          <>
            <p className="ch-nota"><b>Para receber os avisos no iPhone, instale o app primeiro.</b> O Safari só deixa ligar as notificações com o app na tela de início.</p>
            <InstalarCorpo visao={visao === "nada" ? "ios" : visao} />
          </>
        ) : (
          <button type="button" className="ch-btn" disabled={enviando} onClick={async () => {
            setEnviando(true);
            setErro("");
            try { await onAtivar(); } catch (e) { setErro(e instanceof Error ? e.message : "Não deu para ligar os avisos."); } finally { setEnviando(false); }
          }}>{enviando ? "Ligando…" : "Ativar"}</button>
        )}
        {erro && <p role="alert" className="ch-nota">{erro}</p>}
        <button type="button" className="ch-link" onClick={onDepois}>Agora não</button>
      </div>
    </div>
  );
}
