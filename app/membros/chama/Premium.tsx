"use client";

import { useEffect, useState } from "react";
import { NOME_PREMIUM } from "@/lib/chama-acesa/premium";
import { precosDe } from "@/lib/chama-acesa/precos";
import { precosParaMostrar, type PlanoCompra, type PrecosExibidos, type ResultadoCompra } from "@/lib/chama-acesa/compra";

export const BENEFICIOS_PREMIUM = [
  "Sem anúncios",
  "Devocional narrado: ouça a Palavra do dia",
  "3 brasas guardadas (em vez de 2)",
  "Selo Premium no seu perfil",
  "Escreva os seus próprios comentários na Comunidade",
  "Comece conversas com os irmãos e converse sem limite",
] as const;

/**
 * Tela "Seja Premium" do app ANDROID: cobrança só pelo Google Play (nunca link externo).
 * Com a cobrança desligada (NEXT_PUBLIC_CHAMA_PLAY_BILLING != on) mostra "Premium disponível em breve".
 */
export function PremiumTela({ playLigado, onComprar, onVoltar }: { playLigado: boolean; onComprar: (plano: PlanoCompra) => Promise<ResultadoCompra>; onVoltar: () => void }) {
  const [plano, setPlano] = useState<PlanoCompra>("vitalicio");
  const [precos, setPrecos] = useState<PrecosExibidos>({ mensal: precosDe("android").mensal, vitalicio: precosDe("android").vitalicio, origem: "padrao" });
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ texto: string; tom: "ok" | "erro" } | null>(null);
  useEffect(() => {
    if (!playLigado) return;
    let vivo = true;
    void precosParaMostrar().then((p) => { if (vivo) setPrecos(p); });
    return () => { vivo = false; };
  }, [playLigado]);
  const comprarAgora = async () => {
    if (ocupado) return;
    setOcupado(true);
    setMsg(null);
    const r = await onComprar(plano);
    setOcupado(false);
    if (r.estado === "ok") setMsg({ texto: "Obrigado! Seu Premium já está ativo. 🔥", tom: "ok" });
    else if (r.estado === "cancelado") setMsg({ texto: "Compra cancelada. Nada foi cobrado.", tom: "ok" });
    else setMsg({ texto: r.mensagem, tom: "erro" });
  };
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
      {playLigado ? (
        <div className="ch-ofertas" data-origem-preco={precos.origem}>
          <div role="radiogroup" aria-label="Escolha seu plano" style={{ display: "grid", gap: 10 }}>
            <label className="ch-plano vit" data-plano="vitalicio">
              <input type="radio" name="plano-chama" value="vitalicio" checked={plano === "vitalicio"} onChange={() => setPlano("vitalicio")} />
              <span className="selo">Melhor valor</span>
              <span className="nm">Vitalício</span>
              <span className="grande">{precos.vitalicio}</span>
              <span className="ap">Pagamento único, use para sempre.</span>
            </label>
            <label className="ch-plano" data-plano="mensal">
              <input type="radio" name="plano-chama" value="mensal" checked={plano === "mensal"} onChange={() => setPlano("mensal")} />
              <span className="nm">Mensal</span>
              <span className="ap">{precos.mensal} por mês · cancele quando quiser na Google Play</span>
            </label>
          </div>
          <button type="button" className="ch-btn ch-btn-grande" disabled={ocupado} onClick={() => void comprarAgora()}>
            {ocupado ? "Abrindo a Google Play…" : plano === "vitalicio" ? "Quero o Premium vitalício" : "Quero o Premium mensal"}
          </button>
          <p className="ch-pag-rodape">Pagamento seguro pela Google Play. Todo o resto do app continua grátis, para sempre.</p>
        </div>
      ) : (
        <p className="ch-nota" role="status">Premium disponível em breve. Enquanto isso, todo o app continua grátis para você.</p>
      )}
      {msg && <p role={msg.tom === "erro" ? "alert" : "status"} className={msg.tom === "erro" ? "ch-nota" : "ch-suave"}>{msg.texto}</p>}
      <button type="button" className="ch-link" onClick={onVoltar}>Agora não</button>
    </div>
  );
}

/**
 * Tela "Seja Premium" da WEB/iPhone: o Premium é cobrado pela Eduzz (link com origem/UTM montado pelo chamador).
 * Nunca é usada no app Android (lá só Google Play).
 */
export function PremiumWebTela({ hrefs, onVoltar }: { hrefs: { vitalicio: string | null; mensal: string | null }; onVoltar: () => void }) {
  const [plano, setPlano] = useState<"vitalicio" | "mensal">("vitalicio");
  const p = precosDe("web");
  const href = hrefs[plano];
  const temLink = Boolean(hrefs.vitalicio || hrefs.mensal);
  return (
    <div className="ch-cheia ch-pag ch-premium">
      <header className="ch-pag-cab">
        <span className="ch-pag-selo">★ {NOME_PREMIUM}</span>
        <h1>O Chama Acesa é grátis.<br />O Premium ajuda a mantê-lo.</h1>
        <p>Sua chama, os 21 dias, a Bíblia, a liga e os irmãos continuam grátis para sempre. O Premium acrescenta conforto e apoia o projeto.</p>
      </header>
      <ul className="ch-beneficios">
        {BENEFICIOS_PREMIUM.map((b) => <li key={b}>{b}</li>)}
      </ul>
      {temLink ? (
        <div className="ch-ofertas">
          <div role="radiogroup" aria-label="Escolha seu plano" style={{ display: "grid", gap: 10 }}>
            <label className="ch-plano vit" data-plano="vitalicio">
              <input type="radio" name="plano-chama-web" value="vitalicio" checked={plano === "vitalicio"} onChange={() => setPlano("vitalicio")} />
              <span className="selo">Melhor valor</span>
              <span className="nm">Vitalício</span>
              <span className="grande">{p.vitalicio}</span>
              <span className="ap">Pagamento único, use para sempre.</span>
            </label>
            <label className="ch-plano" data-plano="mensal">
              <input type="radio" name="plano-chama-web" value="mensal" checked={plano === "mensal"} onChange={() => setPlano("mensal")} />
              <span className="nm">Mensal</span>
              <span className="ap">{p.mensal} por mês · cancele quando quiser</span>
            </label>
          </div>
          {href ? (
            <a className="ch-btn ch-btn-grande" href={href} target="_blank" rel="noreferrer">{plano === "vitalicio" ? "Quero o Premium vitalício" : "Quero o Premium mensal"}</a>
          ) : (
            <p className="ch-nota">Este plano ainda não está disponível. Escolha o outro.</p>
          )}
          <p className="ch-pag-rodape">Pagamento seguro pela Eduzz. Todo o resto do app continua grátis, para sempre.</p>
        </div>
      ) : (
        <p className="ch-nota" role="status">Premium disponível em breve. Enquanto isso, todo o app continua grátis para você.</p>
      )}
      <button type="button" className="ch-link" onClick={onVoltar}>Agora não</button>
    </div>
  );
}

/** Botão "Restaurar compras" (Minha conta, só no Android com a cobrança ligada). */
export function RestaurarCompras({ onRestaurar }: { onRestaurar: () => Promise<string> }) {
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  return (
    <div className="ch-card">
      <span className="ch-etiqueta">Compras</span>
      <p className="ch-suave">Já comprou o Premium e ele não apareceu (reinstalou o app ou trocou de celular)? Restaure aqui.</p>
      <button type="button" className="ch-btn ch-btn-claro" disabled={ocupado} onClick={() => { setOcupado(true); setMsg(""); void onRestaurar().then(setMsg).finally(() => setOcupado(false)); }}>Restaurar compras</button>
      {msg && <p role="status" className="ch-suave">{msg}</p>}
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
