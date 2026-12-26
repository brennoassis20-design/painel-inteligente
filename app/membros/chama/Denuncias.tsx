"use client";

// Denúncia (motivo → enviada → bloquear também?) e a revisão, que só o administrador vê no topo da Comunidade.
import { useEffect, useState } from "react";
import type { ArmazemAmigos } from "@/lib/chama-acesa/amigos";
import { MOTIVOS_DENUNCIA, ROTULO_DENUNCIA, type MotivoDenuncia } from "@/lib/chama-acesa/chat-regra";
import type { DecisaoDenuncia, DenunciaFila } from "@/lib/chama-acesa/comentario-livre";

const erroTxt = (e: unknown) => (e instanceof Error ? e.message : "Não deu certo. Tente de novo.");

export function Denunciar({ nome, titulo, enviar, bloquear, onFim }: { nome: string; titulo: string; enviar: (m: MotivoDenuncia) => Promise<void>; bloquear: () => Promise<void>; onFim: () => void }) {
  const [enviada, setEnviada] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const rodar = async (fn: () => Promise<void>, depois: () => void) => {
    setOcupado(true);
    setErro("");
    try { await fn(); depois(); } catch (e) { setErro(erroTxt(e)); }
    setOcupado(false);
  };
  return (
    <div className="ch-den" role="group" aria-label={enviada ? "Denúncia enviada" : titulo}>
      <h3>{enviada ? "Denúncia enviada. Obrigado." : titulo}</h3>
      <p className="ch-suave">{enviada ? `Quer também bloquear ${nome}? Vocês deixam de se ver no app.` : `Qual é o motivo? Nossa equipe vai analisar. ${nome} não saberá que foi você.`}</p>
      {erro && <p role="alert" className="ch-nota">{erro}</p>}
      {enviada ? (
        <div className="ch-am-linha-btn">
          <button type="button" className="ch-btn ch-btn-claro" disabled={ocupado} onClick={onFim}>Agora não</button>
          <button type="button" className="ch-btn" disabled={ocupado} onClick={() => void rodar(bloquear, () => undefined)}>Bloquear</button>
        </div>
      ) : (
        <>
          <div className="ch-den-motivos">
            {MOTIVOS_DENUNCIA.map((m) => <button key={m} type="button" className="ch-btn ch-btn-claro" disabled={ocupado} onClick={() => void rodar(() => enviar(m), () => setEnviada(true))}>{ROTULO_DENUNCIA[m]}</button>)}
          </div>
          <button type="button" className="ch-link" onClick={onFim}>Cancelar</button>
        </>
      )}
    </div>
  );
}

const ORIGEM = { comentario: "Comentário", batepapo: "Bate-papo", perfil: "Perfil" } as const;
const FEITO: Record<DecisaoDenuncia, string> = { manter: "Denúncia encerrada.", apagar: "Comentário apagado.", suspender: "Escrita livre desativada para essa pessoa." };

export function RevisarDenuncias({ amigos }: { amigos: ArmazemAmigos }) {
  const [fila, setFila] = useState<DenunciaFila[]>([]);
  const [aberta, setAberta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [certeza, setCerteza] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => { let vivo = true; amigos.denuncias().then((f) => { if (vivo) setFila(f); }).catch(() => undefined); return () => { vivo = false; }; }, [amigos]);
  const decidir = async (id: string, d: DecisaoDenuncia) => {
    setOcupado(true);
    setMsg("");
    try { setFila(await amigos.revisar(id, d)); setMsg(FEITO[d]); } catch (e) { setMsg(erroTxt(e)); }
    setCerteza(null);
    setOcupado(false);
  };
  if (!fila.length && !msg) return null;
  return (
    <section className="ch-rev" aria-label="Denúncias para revisar">
      <button type="button" className="ch-rev-topo" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>🛡️ {fila.length ? `${fila.length} ${fila.length === 1 ? "denúncia" : "denúncias"} para revisar` : "Tudo revisado"}<small>Só a equipe vê</small></button>
      {msg && <p role="status" className="ch-nota">{msg}</p>}
      {aberta && fila.map((d) => (
        <article key={d.id}>
          <p><b>{d.nome}</b> · {ORIGEM[d.origem]}{d.oculto ? " · escondido" : ""}</p>
          {d.texto && <blockquote>{d.texto}</blockquote>}
          <p className="ch-suave">{d.quantas} {d.quantas === 1 ? "denúncia" : "denúncias"}: {d.motivos.map((m) => ROTULO_DENUNCIA[m as MotivoDenuncia] ?? m).join(", ")}</p>
          <div className="ch-rev-btn">
            <button type="button" disabled={ocupado} onClick={() => void decidir(d.id, "manter")}>{d.texto ? "Manter" : "Encerrar"}</button>
            {d.texto && <button type="button" disabled={ocupado} onClick={() => void decidir(d.id, "apagar")}>Apagar</button>}
            <button type="button" className="perigo" disabled={ocupado} onClick={() => (certeza === d.id ? void decidir(d.id, "suspender") : setCerteza(d.id))}>{certeza === d.id ? "Confirmar: tirar a escrita" : d.texto ? "Apagar e tirar a escrita" : "Tirar a escrita"}</button>
          </div>
        </article>
      ))}
    </section>
  );
}
