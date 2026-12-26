"use client";

// Comentários numa conquista da Comunidade: os últimos embaixo da publicação e a folha para escolher uma frase, escrever (Premium), trocar, apagar ou denunciar.
import { useEffect, useRef, useState } from "react";
import type { ArmazemAmigos, Comentario, ItemFeed } from "@/lib/chama-acesa/amigos";
import { frasesDe, FRASES } from "@/lib/chama-acesa/frases";
import { MAX_COMENTARIO, limparComentario, tamanhoComentario, validarComentario } from "@/lib/chama-acesa/comentario-livre";
import { Avatar } from "./Avatar";
import { Denunciar } from "./Denuncias";
import { IconeCadeado } from "./Icones";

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

const REGRAS_OK = "chama-regras-comunidade";
const lerRegras = () => { try { return window.localStorage.getItem(REGRAS_OK) === "1"; } catch { return false; } };

/** Campo do comentário livre. O aceite das regras aparece uma vez (o servidor é quem manda: se ele pedir, volta a aparecer). */
function Escrever({ meu, nome, ocupado, enviar }: { meu?: Comentario; nome: string; ocupado: boolean; enviar: (texto: string, aceito: boolean) => Promise<string> }) {
  const [texto, setTexto] = useState(meu?.livre ? meu.texto : "");
  const [pedirRegras, setPedirRegras] = useState(() => !lerRegras());
  const [aceito, setAceito] = useState(false);
  const [erro, setErro] = useState("");
  const limpo = limparComentario(texto);
  const resta = MAX_COMENTARIO - tamanhoComentario(limpo);
  const mandar = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validarComentario(texto);
    if (!v.ok) return setErro(v.erro);
    if (pedirRegras && !aceito) return setErro("Marque que você aceita as regras da Comunidade.");
    setErro("");
    const falha = await enviar(v.texto, aceito);
    if (!falha) { try { window.localStorage.setItem(REGRAS_OK, "1"); } catch { /* segue */ } return; }
    if (/regras da Comunidade/.test(falha)) setPedirRegras(true);
    setErro(falha);
  };
  return (
    <form className="ch-com-livre" onSubmit={(e) => void mandar(e)}>
      <label htmlFor="ch-com-texto">{meu?.livre ? "Mudar o que escrevi" : `Escreva para ${nome}`}</label>
      <textarea id="ch-com-texto" rows={2} value={texto} maxLength={400} placeholder="Uma palavra de ânimo…" aria-describedby="ch-com-resta" onChange={(e) => { setTexto(e.target.value); setErro(""); }} />
      {pedirRegras && (
        <div className="ch-com-regras">
          <label><input type="checkbox" checked={aceito} onChange={(e) => { setAceito(e.target.checked); setErro(""); }} /> Aceito as regras</label>
          <a href="/chama-acesa/regras" target="_blank" rel="noreferrer">Ler as regras</a>
        </div>
      )}
      {erro && <p role="alert" className="ch-nota">{erro}</p>}
      <div className="ch-com-enviar">
        <small id="ch-com-resta" className={resta < 0 ? "passou" : ""}>{resta < 0 ? `${-resta} a mais` : `Restam ${resta}`}</small>
        <button type="submit" className="ch-btn" disabled={ocupado || !limpo || resta < 0}>{meu ? "Trocar" : "Comentar"}</button>
      </div>
    </form>
  );
}

export function FolhaComentarios({ item, amigos, premium, onPremium, onMudou, onBloqueou, onFechar }: { item: ItemFeed; amigos: ArmazemAmigos; premium: boolean; onPremium?: () => void; onBloqueou?: () => void; onMudou: (c: Comentario[]) => void; onFechar: () => void }) {
  const lista = item.comentarios ?? [];
  const meu = lista.find((c) => c.voce);
  const minha = item.quem.voce;
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  /** Comentário de outra pessoa que o dono pediu para apagar: o segundo toque confirma. */
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [denunciando, setDenunciando] = useState<Comentario | null>(null);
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

  if (denunciando) return (
    <div className="ch-sheet" role="dialog" aria-modal="true" aria-label="Denunciar">
      <div className="ch-sheet-rolagem ch-com" ref={folha} tabIndex={-1}>
        <Denunciar nome={denunciando.nome} titulo="Denunciar este comentário" onFim={() => setDenunciando(null)}
          enviar={async (motivo) => onMudou((await amigos.agir({ tipo: "denunciarComentario", feed: item.id, codigo: denunciando.codigo, motivo })).comentarios ?? lista)}
          bloquear={async () => { await amigos.agir({ tipo: "bloquear", codigo: denunciando.codigo }); onFechar(); onBloqueou?.(); }} />
      </div>
    </div>
  );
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
                  <div className="ch-com-corpo">
                  <p><b>{c.nome}</b>{c.livre && <span className="ch-selo-premium">★ Premium</span>} {c.texto}</p>
                  {c.emAnalise && <small className="ch-suave">Em análise. Só você está vendo.</small>}
                  <div className="ch-com-acoes">
                  {c.voce ? (
                    <button type="button" disabled={ocupado} onClick={() => void agir({ tipo: "apagarComentario", feed: item.id }, false)}>Apagar</button>
                  ) : minha && c.codigo ? (
                    <button type="button" className={pedindo ? "certeza" : ""} disabled={ocupado} aria-label={`${pedindo ? "Confirmar: apagar" : "Apagar"} o comentário de ${c.nome}`}
                      onClick={() => (pedindo ? void agir({ tipo: "apagarComentario", feed: item.id, codigo: c.codigo }, false) : setConfirmar(c.codigo))}>{pedindo ? "Apagar mesmo?" : "Apagar"}</button>
                  ) : null}
                  {!c.voce && c.livre && c.codigo && <button type="button" disabled={ocupado} aria-label={`Denunciar o comentário de ${c.nome}`} onClick={() => setDenunciando(c)}>Denunciar</button>}
                  </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <p className="ch-suave">{minha ? "Ninguém comentou ainda." : "Ninguém comentou ainda. Seja o primeiro!"}</p>}
        {erro && <p role="alert" className="ch-nota">{erro}</p>}
        {!minha && premium && !meu?.emAnalise && (
          <Escrever meu={meu} nome={item.quem.nome} ocupado={ocupado} enviar={async (texto, aceito) => {
            setOcupado(true);
            setErro("");
            try { onMudou((await amigos.agir({ tipo: "comentarLivre", feed: item.id, texto, aceito })).comentarios ?? lista); onFechar(); return ""; }
            catch (e) { setOcupado(false); return e instanceof Error ? e.message : "Não deu certo. Tente de novo."; }
          }} />
        )}
        {!minha && !meu?.emAnalise && (
          <div className="ch-com-frases" role="group" aria-label={meu ? "Trocar meu comentário" : "Escolha uma frase"}>
            <h3>{premium ? "Ou escolha uma frase" : meu ? "Trocar meu comentário" : `Escolha uma frase para ${item.quem.nome}`}</h3>
            {frasesDe(item.tipo).map((f) => (
              <button key={f} type="button" aria-pressed={meu?.frase === f} disabled={ocupado} onClick={() => (meu?.frase === f ? onFechar() : void agir({ tipo: "comentar", feed: item.id, frase: f }, true))}>{FRASES[f]}</button>
            ))}
            {!premium && onPremium && <button type="button" className="ch-com-trava" onClick={onPremium}>✍️ Escrever o meu <span><IconeCadeado tam={15} /> Premium</span></button>}
          </div>
        )}
      </div>
    </div>
  );
}
