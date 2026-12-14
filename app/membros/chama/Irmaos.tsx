"use client";

// Aba Irmãos: feed de conquistas (Todos), lista de amigos (Amigos) e Pedidos, faixa de convite e busca por código ou e-mail.
import { useCallback, useEffect, useState } from "react";
import { interpretarBusca, type ArmazemAmigos, type ListaAmigos, type PessoaAmigo } from "@/lib/chama-acesa/amigos";
import { Avatar } from "./Avatar";
import { AmigosLista, Feed, PerfilAmigoTela } from "./Amigos";
import { IconeBalao, IconeBusca, IconeSeta } from "./Icones";
import { ConversaTela, MensagensTela, Selo } from "./Chat";
import type { ArmazemChat } from "@/lib/chama-acesa/chat";
import "./amigos.css";
import "./telas-b.css";

type Segmento = "todos" | "amigos" | "pedidos";
const erroTxt = (e: unknown) => (e instanceof Error ? e.message : "Não deu certo. Tente de novo.");

type VistaMsg = { v: "lista" } | { v: "conversa"; codigo: string };

export function IrmaosTela({ amigos, chat, naoLidas = 0, abrirChat, abrirInicial, onNaoLidas, onPremium, topo, onConvidar, onMudou, onIrHoje, onConversaAberta }: { amigos: ArmazemAmigos; chat?: ArmazemChat; naoLidas?: number; abrirChat?: string | null; abrirInicial?: { v: "lista" } | { v: "conversa"; codigo: string } | null; onNaoLidas?: () => void; onPremium?: () => void; topo: React.ReactNode; onConvidar: () => void; onMudou?: () => void; onIrHoje?: () => void; onConversaAberta?: () => void }) {
  const [msg, setMsg] = useState<VistaMsg | null>(abrirChat ? { v: "conversa", codigo: abrirChat } : abrirInicial ?? null);
  // Toque no aviso (push) com o app já aberto: abre a conversa.
  useEffect(() => { if (abrirChat) setMsg({ v: "conversa", codigo: abrirChat }); }, [abrirChat]);
  // Abrir uma conversa: ChamaApp pode perguntar das notificações (uma vez, se ainda não ligou).
  useEffect(() => { if (msg?.v === "conversa") onConversaAberta?.(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msg?.v === "conversa"]);
  const [seg, setSeg] = useState<Segmento>("todos");
  const [lista, setLista] = useState<ListaAmigos | null>(null);
  const [vez, setVez] = useState(0);
  const [perfil, setPerfil] = useState<string | null>(null);
  const [campo, setCampo] = useState("");
  const [res, setRes] = useState<{ pessoa: PessoaAmigo | null } | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carregarLista = useCallback(() => amigos.lista().then(setLista).catch(() => undefined), [amigos]);
  useEffect(() => { void carregarLista(); }, [carregarLista, vez]);

  const mudou = () => { setVez((v) => v + 1); onMudou?.(); };
  const pedidos = (lista?.seguidores ?? []).filter((p) => p.relacao === "seguidor");
  // Sem pedidos, o segmento "Pedidos" some; se estava nele quando acabaram, volta para Todos.
  useEffect(() => { if (seg === "pedidos" && lista && pedidos.length === 0) setSeg("todos"); }, [seg, lista, pedidos.length]);

  // "Mensagem" na lista de amigos: mesma regra de "Nova conversa". Sem conversa com a pessoa e sem Premium para começar = tela do Premium.
  const abrirMensagem = async (codigo: string) => {
    if (!chat) return;
    try {
      const l = await chat.conversas();
      if (!l.itens.some((c) => c.com.codigo === codigo) && !l.podeIniciar) return onPremium?.();
      setMsg({ v: "conversa", codigo });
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
        <PerfilAmigoTela amigos={amigos} codigo={perfil} onVoltar={() => setPerfil(null)} onMudou={mudou} onMensagem={chat ? (c) => { setPerfil(null); setMsg({ v: "conversa", codigo: c }); } : undefined} />
      </div>
    );
  }
  if (chat && msg) {
    const premiumIr = () => { setMsg(null); onPremium?.(); };
    if (msg.v === "conversa") {
      return <ConversaTela chat={chat} amigos={amigos} codigo={msg.codigo} onVoltar={() => { setMsg({ v: "lista" }); onNaoLidas?.(); }} onPerfil={(c) => setPerfil(c)} onPremium={premiumIr} onMudou={() => { onNaoLidas?.(); mudou(); }} />;
    }
    return (
      <section className="ch-tela ch-irmaos">
        {topo}
        <MensagensTela chat={chat} amigos={amigos} onVoltar={() => { setMsg(null); onNaoLidas?.(); }} onAbrir={(c) => setMsg({ v: "conversa", codigo: c })} onPremium={premiumIr} onMudou={() => onNaoLidas?.()} />
      </section>
    );
  }
  const p = res?.pessoa;
  return (
    <section className="ch-tela ch-irmaos">
      {topo}
      <div className="ch-irm-cab">
        <h1 className="ch-tit-aba">Irmãos</h1>
        {chat && <button type="button" className="ch-msg-btn" onClick={() => setMsg({ v: "lista" })} aria-label={naoLidas > 0 ? `Mensagens, ${naoLidas} não lidas` : "Mensagens"}><IconeBalao tam={20} /> Mensagens<Selo n={naoLidas} /></button>}
      </div>
      <div className="ch-segm cheio" role="radiogroup" aria-label="Quem mostrar">
        <button type="button" role="radio" aria-checked={seg === "todos"} onClick={() => setSeg("todos")}>Todos</button>
        <button type="button" role="radio" aria-checked={seg === "amigos"} onClick={() => setSeg("amigos")}>Amigos</button>
        {pedidos.length > 0 && <button type="button" role="radio" aria-checked={seg === "pedidos"} onClick={() => setSeg("pedidos")}>Pedidos ({pedidos.length})</button>}
      </div>
      <button type="button" className="ch-convite-faixa" onClick={onConvidar}>
        <IconeSeta tam={0} />
        <span className="tx"><b>Convide um irmão</b> · vocês viram amigos na hora</span>
        <IconeSeta tam={18} />
      </button>
      <form className="ch-busca-irmao" onSubmit={(e) => void procurar(e)} role="search">
        <input type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Buscar por código ou e-mail" aria-label="Buscar um irmão por código ou e-mail" value={campo} maxLength={120} onChange={(e) => { setCampo(e.target.value); if (!e.target.value) { setRes(null); setErro(""); } }} />
        <button type="submit" aria-label="Procurar" disabled={ocupado || !campo.trim()}><IconeBusca tam={20} /></button>
      </form>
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

      {seg === "todos" && <Feed key={`t${vez}`} amigos={amigos} modo="todos" onVerPerfil={setPerfil} onAdicionar={onConvidar} onIrHoje={onIrHoje} onMudou={() => { setVez((v) => v); void carregarLista(); }} />}
      {seg === "amigos" && <AmigosLista lista={lista ? lista.seguindo : null} onPerfil={setPerfil} onMensagem={chat ? (c) => void abrirMensagem(c) : undefined} onConvidar={onConvidar} />}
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
