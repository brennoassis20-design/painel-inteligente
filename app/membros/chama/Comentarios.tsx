"use client";

// Comentários prontos numa conquista da Comunidade: as últimas frases embaixo da publicação e a folha para escolher, trocar ou apagar.
import { useEffect, useRef, useState } from "react";
import type { ArmazemAmigos, Comentario, ItemFeed } from "@/lib/chama-acesa/amigos";
import { frasesDe, FRASES } from "@/lib/chama-acesa/frases";
import { Avatar } from "./Avatar";

/** As duas últimas frases, com o atalho para ver todas. */
export function ResumoComentarios({ comentarios, onAbrir }: { comentarios: Comentario[]; onAbrir: () => void }) {
  if (!comentarios.length) return null;
  return (
    <div className="ch-com-resumo">
      {comentarios.slice(-2).map((c) => <p key={c.codigo || c.nome}><b>{c.nome}</b> {c.texto}</p>)}
      {comentarios.length > 2 && <button type="button" className="ch-com-todos" onClick={onAbrir}>Ver todos os {comentarios.length} comentários</button>}
    </div>
  );
}

export function FolhaComentarios({ item, amigos, onMudou, onFechar }: { item: ItemFeed; amigos: ArmazemAmigos; onMudou: (c: Comentario[]) => void; onFechar: () => void }) {
  const lista = item.comentarios ?? [];
  const meu = lista.find((c) => c.voce);
  const minha = item.quem.voce;
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  /** Comentário de outra pessoa que o dono pediu para apagar: o segundo toque confirma. */
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const folha = useRef<HTMLDivElement>(null);
  const fechar = useRef(onFechar);
  useEffect(() => { fechar.current = onFechar; });
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    folha.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fechar.current(); };
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("keydown", tecla); antes?.focus?.({ preventScroll: true }); };
  }, []);

  const agir = async (acao: Parameters<ArmazemAmigos["agir"]>[0], fecha: boolean) => {
    if (ocupado) return;
    setOcupado(true);
    setErro("");
    try {
      const r = await amigos.agir(acao);
      onMudou(r.comentarios ?? lista);
      if (fecha) return onFechar();
      setConfirmar(null);
    } catch (e) { setErro(e instanceof Error ? e.message : "Não deu certo. Tente de novo."); }
    setOcupado(false);
  };

  return (
    <div className="ch-sheet" role="dialog" aria-modal="true" aria-label="Comentários" onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="ch-sheet-rolagem ch-com" ref={folha} tabIndex={-1}>
        <div className="ch-com-topo">
          <h2>Comentários</h2>
          <button type="button" className="ch-com-fechar" onClick={onFechar}>Fechar</button>
        </div>
        {lista.length ? (
          <ul className="ch-com-lista">
            {lista.map((c) => {
              const pedindo = confirmar === c.codigo;
              return (
                <li key={c.codigo || c.nome}>
                  <Avatar nome={c.nome} foto={c.foto} tamanho={36} />
                  <p><b>{c.nome}</b> {c.texto}</p>
                  {c.voce ? (
                    <button type="button" disabled={ocupado} onClick={() => void agir({ tipo: "apagarComentario", feed: item.id }, false)}>Apagar</button>
                  ) : minha && c.codigo ? (
                    <button type="button" className={pedindo ? "certeza" : ""} disabled={ocupado} aria-label={`${pedindo ? "Confirmar: apagar" : "Apagar"} o comentário de ${c.nome}`}
                      onClick={() => (pedindo ? void agir({ tipo: "apagarComentario", feed: item.id, codigo: c.codigo }, false) : setConfirmar(c.codigo))}>{pedindo ? "Apagar mesmo?" : "Apagar"}</button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : <p className="ch-suave">{minha ? "Ninguém comentou ainda." : "Ninguém comentou ainda. Seja o primeiro!"}</p>}
        {erro && <p role="alert" className="ch-nota">{erro}</p>}
        {!minha && (
          <div className="ch-com-frases" role="group" aria-label={meu ? "Trocar meu comentário" : "Escolha uma frase"}>
            <h3>{meu ? "Trocar meu comentário" : `Escolha uma frase para ${item.quem.nome}`}</h3>
            {frasesDe(item.tipo).map((f) => (
              <button key={f} type="button" aria-pressed={meu?.frase === f} disabled={ocupado} onClick={() => (meu?.frase === f ? onFechar() : void agir({ tipo: "comentar", feed: item.id, frase: f }, true))}>{FRASES[f]}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
