"use client";

// Aba Irmãos: feed de conquistas (Todos), lista de amigos (Amigos) e Pedidos, faixa de convite e busca por código ou e-mail.
import { useCallback, useEffect, useState } from "react";
import { interpretarBusca, type ArmazemAmigos, type ListaAmigos, type PessoaAmigo } from "@/lib/chama-acesa/amigos";
import { Avatar } from "./Avatar";
import { AmigosLista, Feed, PerfilAmigoTela } from "./Amigos";
import { RevisarDenuncias } from "./Denuncias";
import { IconeBusca, IconeConvidar } from "./Icones";
import { ConversaTela, MensagensTela } from "./Chat";
import type { ArmazemChat } from "@/lib/chama-acesa/chat";
import "./amigos.css";
import "./telas-b.css";

export type Segmento = "todos" | "amigos" | "pedidos";
const erroTxt = (e: unknown) => (e instanceof Error ? e.message : "Não deu certo. Tente de novo.");

type VistaMsg = { v: "lista" } | { v: "conversa"; codigo: string };

/** Comunidade: feed (Todos), lista de amigos (Amigos) e Pedidos. As conversas ficam na aba Bate-papo. */
export function IrmaosTela({ amigos, chat, abrirPerfil, abrirSeg, onUsado, onMensagem, onPremium, topo, onConvidar, onMudou, onIrHoje, onPersonagem, premium, admin }: { amigos: ArmazemAmigos; chat?: ArmazemChat; abrirPerfil?: string | null; abrirSeg?: Segmento | null; onUsado?: () => void; onMensagem?: (codigo: string) => void; onPremium?: () => void; topo: React.ReactNode; onConvidar: () => void; onMudou?: () => void; onIrHoje?: () => void; onPersonagem?: () => void; premium?: boolean; admin?: boolean }) {
  const [seg, setSeg] = useState<Segmento>(abrirSeg ?? "todos");
  const [lista, setLista] = useState<ListaAmigos | null>(null);
  const [vez, setVez] = useState(0);
  const [perfil, setPerfil] = useState<string | null>(abrirPerfil ?? null);
  // Vindo de outra aba (perfil de quem está no Bate-papo; "ver meus amigos" do Bate-papo vazio).
  useEffect(() => { if (abrirPerfil) setPerfil(abrirPerfil); if (abrirSeg) setSeg(abrirSeg); if (abrirPerfil || abrirSeg) onUsado?.(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abrirPerfil, abrirSeg]);
  const [campo, setCampo] = useState("");
  const [res, setRes] = useState<{ pessoa: PessoaAmigo | null } | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [buscando, setBuscando] = useState(false);

  const carregarLista = useCallback(() => amigos.lista().then(setLista).catch(() => undefined), [amigos]);
  useEffect(() => { void carregarLista(); }, [carregarLista, vez]);

  const mudou = () => { setVez((v) => v + 1); onMudou?.(); };
  const pedidos = (lista?.seguidores ?? []).filter((p) => p.relacao === "seguidor");
  // Sem pedidos, o segmento "Pedidos" some; se estava nele quando acabaram, volta para Todos.
  useEffect(() => { if (seg === "pedidos" && lista && pedidos.length === 0) setSeg("todos"); }, [seg, lista, pedidos.length]);
  // Pedidos que eu mandei e ainda não foram aceitos (não entram em Amigos até a pessoa aceitar).
  const enviados = (lista?.seguindo ?? []).filter((p) => p.relacao === "seguindo");

  // "Mensagem" na lista de amigos: mesma regra de "Nova conversa". Sem conversa com a pessoa e sem Premium para começar = tela do Premium.
  const abrirMensagem = async (codigo: string) => {
    if (!chat) return;
    try {
      const l = await chat.conversas();
      if (!l.itens.some((c) => c.com.codigo === codigo) && !l.podeIniciar) return onPremium?.();
      onMensagem?.(codigo);
    } catch (x) { setErro(erroTxt(x)); }
  };

  const procurar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    setRes(null);
    const b = interpretarBusca(campo);
    if (b.tipo === "invalida") return setErro(b.erro);
    setOcupado(true);
    try { setRes({ pessoa: (await amigos.buscar(campo)).pessoa }); } catch (x) { setErro(erroTxt(x)); } finally { setOcupado(false); }
  };
  const agirRes = async (tipo: "seguir" | "deixarDeSeguir") => {
    if (!res?.pessoa) return;
    setOcupado(true);
    setErro("");
    try {
      const r = await amigos.agir({ tipo, codigo: res.pessoa.codigo });
      setRes({ pessoa: { ...res.pessoa, relacao: r.relacao ?? res.pessoa.relacao } });
      mudou();
    } catch (x) { setErro(erroTxt(x)); } finally { setOcupado(false); }
  };
  const agirPedido = async (p: PessoaAmigo, tipo: "seguir" | "removerSeguidor") => {
    setOcupado(true);
    setErro("");
    try { await amigos.agir({ tipo, codigo: p.codigo }); mudou(); } catch (x) { setErro(erroTxt(x)); } finally { setOcupado(false); }
  };

  if (perfil) {
    return (
      <div className="ch-cheia ch-passo ch-amigos">
        <PerfilAmigoTela amigos={amigos} codigo={perfil} onVoltar={() => setPerfil(null)} onMudou={mudou} onMensagem={chat ? (c) => { setPerfil(null); onMensagem?.(c); } : undefined} />
      </div>
    );
  }
  const p = res?.pessoa;
  return (
    <section className="ch-tela ch-irmaos">
      {topo}
      <div className="ch-irm-cab">
        <h1 className="ch-tit-aba">Comunidade</h1>
        <span className="ch-irm-icones">
          <button type="button" aria-label="Buscar um irmão" aria-expanded={buscando} onClick={() => { setBuscando(!buscando); setRes(null); setErro(""); }}><IconeBusca tam={25} /></button>
          <button type="button" aria-label="Convidar um irmão" onClick={onConvidar}><IconeConvidar tam={26} /></button>
        </span>
      </div>
      {admin && <RevisarDenuncias amigos={amigos} />}
      <div className="ch-segm cheio" role="radiogroup" aria-label="Quem mostrar">
        <button type="button" role="radio" aria-checked={seg === "todos"} onClick={() => setSeg("todos")}>Todos</button>
        <button type="button" role="radio" aria-checked={seg === "amigos"} onClick={() => setSeg("amigos")}>Amigos</button>
        {pedidos.length > 0 && <button type="button" role="radio" aria-checked={seg === "pedidos"} onClick={() => setSeg("pedidos")}>Pedidos ({pedidos.length})</button>}
      </div>
      {buscando && (
        <form className="ch-busca-irmao" onSubmit={(e) => void procurar(e)} role="search">
          {/* eslint-disable-next-line jsx-a11y/no-autofocus -- o campo só existe depois do toque na lupa */}
          <input type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus placeholder="Buscar por código ou e-mail" aria-label="Buscar um irmão por código ou e-mail" value={campo} maxLength={120} onChange={(e) => { setCampo(e.target.value); if (!e.target.value) { setRes(null); setErro(""); } }} />
          <button type="submit" aria-label="Procurar" disabled={ocupado || !campo.trim()}><IconeBusca tam={20} /></button>
        </form>
      )}
      {erro && <p role="alert" className="ch-nota">{erro}</p>}
      {res && (p ? (
        <ul className="ch-am-lista">
          <li className="ch-am-pessoa">
            <button type="button" className="ch-am-abrir" onClick={() => setPerfil(p.codigo)} aria-label={`Ver o perfil de ${p.nome}`}>
              <Avatar nome={p.nome} foto={p.foto} tamanho={44} />
              <span className="ch-am-nome"><b>{p.nome}</b><small>🔥 {p.chama} {p.chama === 1 ? "dia" : "dias"}</small></span>
            </button>
            {p.relacao === "amigos" ? <span className="ch-am-amigo-ok">Amigo ✓</span>
              : p.relacao === "seguindo" ? <button type="button" className="ch-am-add on" disabled={ocupado} onClick={() => void agirRes("deixarDeSeguir")}>Enviado</button>
                : p.relacao === "voce" ? null
                  : <button type="button" className="ch-am-add" disabled={ocupado} onClick={() => void agirRes("seguir")}>+ Adicionar</button>}
          </li>
        </ul>
      ) : <p className="ch-nota">Não encontramos ninguém com esse código ou e-mail.</p>)}

      {seg === "todos" && <Feed key={`t${vez}`} amigos={amigos} modo="todos" premium={premium} onPremium={onPremium} onPersonagem={onPersonagem} onVerPerfil={setPerfil} onAdicionar={onConvidar} onIrHoje={onIrHoje} onMudou={() => { setVez((v) => v); void carregarLista(); }} />}
      {seg === "amigos" && <AmigosLista lista={lista ? lista.seguindo.filter((x) => x.relacao === "amigos") : null} onPerfil={setPerfil} onMensagem={chat ? (c) => void abrirMensagem(c) : undefined} onConvidar={onConvidar} />}
      {seg === "amigos" && enviados.length > 0 && (
        <p className="ch-nota">Esperando aceitar: {enviados.map((q) => q.nome).join(", ")}. Quando aceitarem, aparecem aqui.</p>
      )}
      {seg === "pedidos" && (
        <ul className="ch-am-lista" aria-label="Pedidos de amizade">
          {pedidos.map((q) => (
            <li key={q.codigo} className="ch-am-pessoa">
              <button type="button" className="ch-am-abrir" onClick={() => setPerfil(q.codigo)} aria-label={`Ver o perfil de ${q.nome}`}>
                <Avatar nome={q.nome} foto={q.foto} tamanho={44} />
                <span className="ch-am-nome"><b>{q.nome}</b><small>🔥 {q.chama} {q.chama === 1 ? "dia" : "dias"} · quer ser seu amigo</small></span>
              </button>
              <button type="button" className="ch-am-add" disabled={ocupado} onClick={() => void agirPedido(q, "seguir")}>Aceitar</button>
              <button type="button" className="ch-am-add on" disabled={ocupado} onClick={() => void agirPedido(q, "removerSeguidor")} aria-label={`Recusar ${q.nome}`}>Recusar</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}


/** Bate-papo: abre direto a lista de conversas; a conversa aberta ocupa a tela. */
export function BatepapoTela({ amigos, chat, abrirChat, onUsado, onNaoLidas, onPremium, onPerfil, onVerAmigos, topo, onMudou, onConversaAberta }: { amigos: ArmazemAmigos; chat: ArmazemChat; abrirChat?: string | null; onUsado?: () => void; onNaoLidas?: () => void; onPremium?: () => void; onPerfil: (codigo: string) => void; onVerAmigos: () => void; topo: React.ReactNode; onMudou?: () => void; onConversaAberta?: () => void }) {
  const [codigo, setCodigo] = useState<string | null>(abrirChat ?? null);
  // Toque no aviso (?chat=) ou "Mensagem" na Comunidade com o app já aberto: abre a conversa.
  useEffect(() => { if (abrirChat) { setCodigo(abrirChat); onUsado?.(); } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abrirChat]);
  // Abrir uma conversa: o app pode perguntar das notificações (uma vez, se ainda não ligou).
  useEffect(() => { if (codigo) onConversaAberta?.(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigo !== null]);
  if (codigo) {
    return <ConversaTela chat={chat} amigos={amigos} codigo={codigo} onVoltar={() => { setCodigo(null); onNaoLidas?.(); }} onPerfil={onPerfil} onPremium={() => { setCodigo(null); onPremium?.(); }} onMudou={() => { onNaoLidas?.(); onMudou?.(); }} />;
  }
  return (
    <section className="ch-tela ch-irmaos">
      {topo}
      <MensagensTela chat={chat} amigos={amigos} onAbrir={setCodigo} onPremium={() => onPremium?.()} onMudou={() => onNaoLidas?.()} onVerAmigos={onVerAmigos} />
    </section>
  );
}
