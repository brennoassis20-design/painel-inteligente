"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ROTULO_AMIZADE, filtrarAmigos, interpretarBusca, ordenarAmigos, vazioDoFeed, type ArmazemAmigos, type ItemFeed, type ListaAmigos, type PerfilAmigo, type PessoaAmigo, type Relacao, type TipoReacao } from "@/lib/chama-acesa/amigos";
import { prepararSons, tocarSom } from "@/lib/chama-acesa/sons";
import { Avatar } from "./Avatar";
import { Comemoracao } from "./Comemoracao";
import { Denunciar } from "./Denuncias";
import { FolhaComentarios, ResumoComentarios } from "./Comentarios";
import { IconeBusca, IconeVoltar } from "./Icones";
import "./amigos.css";

export type AbaAmigos = "feed" | "amigos" | "adicionar";

const ROTULO_RELACAO: Record<Relacao, string> = ROTULO_AMIZADE;
const erroTxt = (e: unknown) => (e instanceof Error ? e.message : "Não deu certo. Tente de novo.");

/** "há 5 min", "há 3 h", "ontem", "há 4 dias". */
export function tempoRelativo(iso: string, agora = Date.now()): string {
  const s = Math.max(0, Math.floor((agora - Date.parse(iso)) / 1000));
  if (s < 90) return "agora";
  const m = Math.floor(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

/** "Seu código: XXXX" com copiar e compartilhar (link de convite + código). Usado na tela Amigos e em Minha conta. */
export function CodigoConta({ codigo, link, texto, aviso }: { codigo: string; link: string; texto: string; aviso?: (t: string) => void }) {
  const [msg, setMsg] = useState("");
  const dizer = (t: string) => { setMsg(t); aviso?.(t); window.setTimeout(() => setMsg(""), 3000); };
  const copiar = async () => {
    try { await navigator.clipboard.writeText(codigo); dizer("Código copiado."); } catch { dizer(`Seu código: ${codigo}`); }
  };
  const compartilhar = async () => {
    const t = `${texto}\nMeu código no Chama Acesa: ${codigo}`;
    try {
      if (navigator.share) await navigator.share({ text: t, url: link });
      else { await navigator.clipboard.writeText(`${t}`); dizer("Convite copiado."); }
    } catch { /* a pessoa cancelou */ }
  };
  return (
    <div className="ch-am-codigo">
      <span className="ch-etiqueta">Seu código</span>
      <b className="ch-am-codigo-n" aria-label={`Seu código: ${codigo.split("").join(" ")}`}>{codigo.toUpperCase()}</b>
      <p className="ch-suave" style={{ margin: 0, fontSize: 14 }}>Passe para um amigo te achar e te adicionar.</p>
      <div className="ch-am-linha-btn">
        <button type="button" className="ch-btn ch-btn-claro" onClick={() => void copiar()}>Copiar código</button>
        <button type="button" className="ch-btn" onClick={() => void compartilhar()}>Compartilhar convite</button>
      </div>
      {msg && <small role="status" className="ch-suave">{msg}</small>}
    </div>
  );
}

function BotaoRelacao({ p, ocupado, onAcao }: { p: PessoaAmigo; ocupado: boolean; onAcao: (a: "seguir" | "deixarDeSeguir") => void }) {
  if (p.relacao === "voce" || p.relacao === "bloqueado") return null;
  if (p.relacao === "amigos") return <span className="ch-am-amigo-ok">Amigo ✓</span>;
  const enviado = p.relacao === "seguindo";
  return (
    <button type="button" className={`ch-am-btn${enviado ? " on" : ""}`} disabled={ocupado} onClick={(e) => { e.stopPropagation(); onAcao(enviado ? "deixarDeSeguir" : "seguir"); }}>
      {enviado ? "Enviado" : p.relacao === "seguidor" ? "Aceitar" : "+ Adicionar"}
    </button>
  );
}

export function LinhaPessoa({ p, ocupado, onAbrir, onAcao }: { p: PessoaAmigo; ocupado: boolean; onAbrir: () => void; onAcao: (a: "seguir" | "deixarDeSeguir") => void }) {
  return (
    <li className="ch-am-pessoa">
      <button type="button" className="ch-am-abrir" onClick={onAbrir} aria-label={`Ver o perfil de ${p.nome}`}>
        <Avatar nome={p.nome} foto={p.foto} tamanho={44} />
        <span className="ch-am-nome"><b>{p.nome}</b><small>🔥 {p.chama} {p.chama === 1 ? "dia" : "dias"}{ROTULO_RELACAO[p.relacao] ? ` · ${ROTULO_RELACAO[p.relacao]}` : ""}</small></span>
      </button>
      <BotaoRelacao p={p} ocupado={ocupado} onAcao={onAcao} />
    </li>
  );
}

// ---------------------------------------------------------------- feed

const REACOES: { tipo: TipoReacao; emoji: string; nome: string }[] = [
  { tipo: "aquecer", emoji: "🔥", nome: "Aquecer" },
  { tipo: "amem", emoji: "🙏", nome: "Amém" },
];

/** Feed de conquistas. modo "todos" = todos os irmãos (feed global); "amigos" = só quem eu sigo. */
export function Feed({ amigos, modo = "amigos", onVerPerfil, onAdicionar, onMudou, onIrHoje, onPersonagem, premium = false, onPremium, listaAmigos }: { amigos: ArmazemAmigos; modo?: "todos" | "amigos"; onVerPerfil: (codigo: string) => void; onAdicionar: () => void; onMudou?: () => void; onIrHoje?: () => void; onPersonagem?: () => void; premium?: boolean; onPremium?: () => void; listaAmigos?: PessoaAmigo[] }) {
  const [itens, setItens] = useState<ItemFeed[] | null>(null);
  const buscarPagina = useCallback((cursor?: string | null) => (modo === "todos" ? amigos.feedGlobal(cursor) : amigos.feed(cursor)), [amigos, modo]);
  const [proximo, setProximo] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [animando, setAnimando] = useState<string | null>(null);
  /** Quantas vezes cada publicação foi festejada por uma ação minha (mudar = o personagem comemora de novo). */
  const [festas, setFestas] = useState<Record<string, number>>({});
  const comemorar = (id: string) => setFestas((f) => ({ ...f, [id]: (f[id] ?? 0) + 1 }));
  const [comentando, setComentando] = useState<string | null>(null);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const ocupado = useRef(false);

  useEffect(() => prepararSons(["aquecer", "amem"]), []);
  useEffect(() => {
    let vivo = true;
    buscarPagina().then((p) => { if (vivo) { setItens(p.itens); setProximo(p.proximo); } }).catch((e) => vivo && setErro(erroTxt(e)));
    return () => { vivo = false; };
  }, [buscarPagina]);

  const mais = async () => {
    if (!proximo || carregandoMais) return;
    setCarregandoMais(true);
    try {
      const p = await buscarPagina(proximo);
      setItens((a) => [...(a ?? []), ...p.itens.filter((n) => !(a ?? []).some((x) => x.id === n.id))]);
      setProximo(p.proximo);
    } catch (e) { setErro(erroTxt(e)); } finally { setCarregandoMais(false); }
  };

  // Reação instantânea: o contador e o botão mudam no toque; o servidor grava em segundo plano. Se falhar, volta ao que estava.
  const emVoo = useRef(new Set<string>());
  const reagir = (item: ItemFeed, tipo: TipoReacao) => {
    const chave = `${item.id}:${tipo}`;
    if (item.quem.voce || emVoo.current.has(chave)) return;
    emVoo.current.add(chave);
    setErro("");
    const jaTinha = item.minhas.includes(tipo);
    const mexer = (x: ItemFeed): ItemFeed => ({ ...x, minhas: jaTinha ? x.minhas.filter((t) => t !== tipo) : [...x.minhas, tipo], reacoes: { ...x.reacoes, [tipo]: Math.max(0, x.reacoes[tipo] + (jaTinha ? -1 : 1)) } });
    setItens((l) => (l ?? []).map((x) => (x.id === item.id ? mexer(x) : x)));
    if (!jaTinha) { tocarSom(tipo); comemorar(item.id); setAnimando(chave); window.setTimeout(() => setAnimando(null), 700); if (typeof navigator !== "undefined") navigator.vibrate?.(10); }
    amigos.agir({ tipo: "reagir", feed: item.id, reacao: tipo })
      .then((r) => setItens((l) => (l ?? []).map((x) => (x.id === item.id ? { ...x, reacoes: r.reacoes ?? x.reacoes, minhas: r.minhas ?? x.minhas } : x))))
      .catch((e) => {
        setItens((l) => (l ?? []).map((x) => (x.id === item.id ? { ...x, minhas: item.minhas, reacoes: item.reacoes } : x)));
        setErro(`Não deu para salvar a reação. ${erroTxt(e)}`);
      })
      .finally(() => emVoo.current.delete(chave));
  };

  const adicionar = async (item: ItemFeed) => {
    if (ocupado.current || !item.quem.codigo) return;
    ocupado.current = true;
    setErro("");
    try {
      const r = await amigos.agir({ tipo: "seguir", codigo: item.quem.codigo });
      setItens((l) => (l ?? []).map((x) => (x.quem.codigo === item.quem.codigo ? { ...x, relacao: r.relacao ?? "seguindo" } : x)));
      onMudou?.();
    } catch (e) { setErro(erroTxt(e)); } finally { ocupado.current = false; }
  };

  if (!itens) return erro ? <p role="alert" className="ch-nota">{erro}</p> : <p className="ch-suave">Abrindo o feed…</p>;
  if (!itens.length) {
    const v = vazioDoFeed(modo, listaAmigos?.length ?? 0);
    return (
      <div className="ch-card ch-am-vazio">
        <h2>{v.titulo}</h2>
        <p className="ch-suave">{v.texto}</p>
        {v.mostrarLista && (
          <ul className="ch-am-lista" aria-label="Seus amigos">
            {(listaAmigos ?? []).map((p) => (
              <li key={p.codigo} className="ch-am-pessoa">
                <button type="button" className="ch-am-abrir" onClick={() => onVerPerfil(p.codigo)} aria-label={`Ver o perfil de ${p.nome}`}>
                  <Avatar nome={p.nome} foto={p.foto} tamanho={44} />
                  <span className="ch-am-nome"><b>{p.nome}</b><small>🔥 {p.chama} {p.chama === 1 ? "dia" : "dias"}</small></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {onIrHoje && <button type="button" className="ch-btn" onClick={onIrHoje}>Ir para o Hoje</button>}
        <button type="button" className="ch-btn ch-btn-claro" onClick={onAdicionar}>{modo === "todos" ? "Convidar um irmão" : "Adicionar um amigo"}</button>
      </div>
    );
  }
  const aberto = itens.find((x) => x.id === comentando);
  return (
    <div className="ch-am-feed">
      {erro && <p role="alert" className="ch-nota">{erro}</p>}
      <ul className="ch-am-posts">
        {itens.map((it) => (
          <li key={it.id} className="ch-am-post">
            <div className="ch-am-post-topo">
              <button type="button" className="ch-am-abrir" disabled={it.quem.voce || !it.quem.codigo} onClick={() => onVerPerfil(it.quem.codigo)} aria-label={it.quem.voce ? "Você" : `Ver o perfil de ${it.quem.nome}`}>
                <Avatar nome={it.quem.nome} foto={it.quem.foto} tamanho={42} />
                <span className="ch-am-nome"><b>{it.quem.nome}</b><small>{tempoRelativo(it.criado)}</small></span>
              </button>
              {!it.quem.voce && it.quem.codigo && (it.relacao === "amigos" ? (
                <span className="ch-am-amigo-ok" aria-label="Já é seu amigo">Amigo ✓</span>
              ) : it.relacao === "seguindo" ? (
                <span className="ch-am-amigo-ok pendente" aria-label="Pedido de amizade enviado">Enviado</span>
              ) : it.relacao === "bloqueado" ? null : (
                <button type="button" className="ch-am-add" onClick={() => void adicionar(it)} aria-label={`Adicionar ${it.quem.nome} como amigo`}>+ Adicionar</button>
              ))}
            </div>
            <Comemoracao item={it} sinal={festas[it.id]} onToqueDuplo={it.quem.voce ? undefined : () => (it.minhas.includes("aquecer") ? comemorar(it.id) : reagir(it, "aquecer"))} />
            <div className="ch-am-reacoes" role="group" aria-label="Reações">
              {REACOES.map((r) => {
                const on = it.minhas.includes(r.tipo);
                const n = it.reacoes[r.tipo];
                return (
                  <button key={r.tipo} type="button" className={`ch-am-reacao${on ? " on" : ""}${animando === `${it.id}:${r.tipo}` ? " anima" : ""}`} aria-pressed={on} disabled={it.quem.voce} onClick={() => reagir(it, r.tipo)}
                    aria-label={`${r.nome}${n ? `: ${n}` : ""}`}>
                    <span className="e" aria-hidden="true">{r.emoji}</span> {r.nome}{n > 0 && <b>{n}</b>}
                  </button>
                );
              })}
              {it.comentarios && !(it.quem.voce && !it.comentarios.length) && (
                <button type="button" className="ch-am-reacao" onClick={() => setComentando(it.id)} aria-label={`${it.quem.voce ? "Ver comentários" : "Comentar"}${it.comentarios.length ? `: ${it.comentarios.length}` : ""}`}>
                  <span className="e" aria-hidden="true">💬</span>{it.comentarios.length > 0 ? <b>{it.comentarios.length}</b> : " Comentar"}
                </button>
              )}
            </div>
            <p className="ch-am-legenda">{it.texto.startsWith(it.quem.nome) ? <><b>{it.quem.nome}</b>{it.texto.slice(it.quem.nome.length)}</> : it.texto}</p>
            {it.quem.voce && !it.quem.avatar && onPersonagem && <button type="button" className="ch-am-criar" onClick={onPersonagem}>Crie seu personagem para ele comemorar aqui</button>}
            <ResumoComentarios comentarios={it.comentarios ?? []} onAbrir={() => setComentando(it.id)} />
          </li>
        ))}
      </ul>
      {aberto && <FolhaComentarios item={aberto} amigos={amigos} premium={premium} onPremium={onPremium} onBloqueou={() => { buscarPagina().then((p) => { setItens(p.itens); setProximo(p.proximo); }).catch(() => undefined); onMudou?.(); }} onFechar={() => setComentando(null)} onMudou={(comentarios) => { setItens((l) => (l ?? []).map((x) => (x.id === aberto.id ? { ...x, comentarios } : x))); const novo = comentarios.find((c) => c.voce)?.texto; if (novo && novo !== aberto.comentarios?.find((c) => c.voce)?.texto) comemorar(aberto.id); }} />}
      {proximo && <button type="button" className="ch-btn ch-btn-claro" disabled={carregandoMais} onClick={() => void mais()}>{carregandoMais ? "Carregando…" : "Ver mais"}</button>}
    </div>
  );
}

// ---------------------------------------------------------------- perfil

export function PerfilAmigoTela({ amigos, codigo, onVoltar, onMudou, onMensagem }: { amigos: ArmazemAmigos; codigo: string; onVoltar: () => void; onMudou: () => void; onMensagem?: (codigo: string) => void }) {
  const [p, setP] = useState<PerfilAmigo | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [denunciando, setDenunciando] = useState(false);

  const recarregar = useCallback(() => amigos.perfil(codigo).then(setP).catch((e) => setErro(erroTxt(e))), [amigos, codigo]);
  useEffect(() => { void recarregar(); }, [recarregar]);

  const agir = async (tipo: "seguir" | "deixarDeSeguir" | "removerSeguidor" | "desfazerAmizade" | "bloquear") => {
    setOcupado(true);
    setErro("");
    try {
      await amigos.agir({ tipo, codigo });
      onMudou();
      if (tipo === "bloquear") return onVoltar();
      await recarregar();
    } catch (e) { setErro(erroTxt(e)); } finally { setOcupado(false); setConfirmar(false); }
  };

  if (!p) return (
    <div>
      <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
      {erro ? <p role="alert" className="ch-nota">{erro}</p> : <p className="ch-suave">Abrindo o perfil…</p>}
    </div>
  );
  return (
    <div className="ch-am-perfil">
      <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
      <div className="ch-am-perfil-topo">
        <Avatar nome={p.nome} foto={p.foto} tamanho={96} />
        <h2>{p.nome}</h2>
        {ROTULO_RELACAO[p.relacao] && <span className="ch-am-selo">{ROTULO_RELACAO[p.relacao]}</span>}
      </div>
      <div className="ch-am-numeros">
        <div><b>🔥 {p.chama}</b><small>chama atual</small></div>
        {p.completo && <div><b>{p.maiorChama}</b><small>maior chama</small></div>}
        {p.completo && <div><b>{p.diasFeitos}</b><small>dias feitos</small></div>}
      </div>
      {p.completo ? (
        p.medalhas && p.medalhas.length > 0 && (
          <div className="ch-cartao">
            <span className="ch-etiqueta">Metas e medalhas</span>
            <p className="ch-am-medalhas">{p.medalhas.map((m) => <span key={m} className="ch-am-medalha">{m.startsWith("meta") ? `${m.slice(4)} dias` : m === "jornada" ? "Jornada de 21 dias" : m}</span>)}</p>
          </div>
        )
      ) : <p className="ch-nota">Este perfil é privado. Os detalhes aparecem quando vocês forem amigos.</p>}
      {erro && <p role="alert" className="ch-nota">{erro}</p>}
      <div className="ch-am-acoes">
        {onMensagem && p.relacao === "amigos" && <button type="button" className="ch-btn" onClick={() => onMensagem(codigo)}>Mensagem</button>}
        {p.relacao === "nenhuma" && <button type="button" className="ch-btn" disabled={ocupado} onClick={() => void agir("seguir")}>Adicionar amigo</button>}
        {p.relacao === "seguindo" && <button type="button" className="ch-btn ch-btn-claro" disabled={ocupado} onClick={() => void agir("deixarDeSeguir")}>Cancelar pedido</button>}
        {p.relacao === "seguidor" && <button type="button" className="ch-btn" disabled={ocupado} onClick={() => void agir("seguir")}>Aceitar pedido</button>}
        {p.relacao === "seguidor" && <button type="button" className="ch-btn ch-btn-claro" disabled={ocupado} onClick={() => void agir("removerSeguidor")}>Recusar</button>}
        {p.relacao === "amigos" && <button type="button" className="ch-link" disabled={ocupado} onClick={() => void agir("desfazerAmizade")}>Desfazer amizade</button>}
        {denunciando ? (
          <Denunciar nome={p.nome} titulo={`Denunciar ${p.nome}`} onFim={() => setDenunciando(false)}
            enviar={async (motivo) => { await amigos.agir({ tipo: "denunciarPessoa", codigo, motivo }); }}
            bloquear={async () => { await amigos.agir({ tipo: "bloquear", codigo }); onMudou(); onVoltar(); }} />
        ) : !confirmar ? (
          <div className="ch-am-linha-btn">
            <button type="button" className="ch-link" onClick={() => setDenunciando(true)}>Denunciar</button>
            <button type="button" className="ch-link" onClick={() => setConfirmar(true)}>Bloquear</button>
          </div>
        ) : (
          <div className="ch-nota">
            <p style={{ margin: "0 0 8px" }}>Bloquear desfaz a amizade e vocês não se veem mais. Continuar?</p>
            <div className="ch-am-linha-btn">
              <button type="button" className="ch-btn ch-btn-claro" onClick={() => setConfirmar(false)}>Cancelar</button>
              <button type="button" className="ch-btn" disabled={ocupado} onClick={() => void agir("bloquear")}>Bloquear</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- amigos (listas) e adicionar

export function Listas({ amigos, onAbrir, atualizar, vez }: { amigos: ArmazemAmigos; onAbrir: (c: string) => void; atualizar: () => void; vez: number }) {
  const [lista, setLista] = useState<ListaAmigos | null>(null);
  const [qual, setQual] = useState<"seguindo" | "seguidores">("seguindo");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    let vivo = true;
    amigos.lista().then((l) => vivo && setLista(l)).catch((e) => vivo && setErro(erroTxt(e)));
    return () => { vivo = false; };
  }, [amigos, vez]);

  const agir = async (codigo: string, tipo: "seguir" | "deixarDeSeguir") => {
    setOcupado(true);
    setErro("");
    try { await amigos.agir({ tipo, codigo }); setLista(await amigos.lista()); atualizar(); } catch (e) { setErro(erroTxt(e)); } finally { setOcupado(false); }
  };
  if (!lista) return erro ? <p role="alert" className="ch-nota">{erro}</p> : <p className="ch-suave">Abrindo a lista…</p>;
  const itens = lista[qual];
  return (
    <div className="ch-am-listas">
      <div className="ch-segm" role="radiogroup" aria-label="Lista">
        <button type="button" role="radio" aria-checked={qual === "seguindo"} onClick={() => setQual("seguindo")}>Seguindo {lista.seguindo.length}</button>
        <button type="button" role="radio" aria-checked={qual === "seguidores"} onClick={() => setQual("seguidores")}>Seguidores {lista.seguidores.length}</button>
      </div>
      {erro && <p role="alert" className="ch-nota">{erro}</p>}
      {itens.length ? (
        <ul className="ch-am-lista">{itens.map((p) => <LinhaPessoa key={p.codigo} p={p} ocupado={ocupado} onAbrir={() => onAbrir(p.codigo)} onAcao={(a) => void agir(p.codigo, a)} />)}</ul>
      ) : <p className="ch-nota">{qual === "seguindo" ? "Você ainda não segue ninguém. Use a aba Adicionar." : "Ninguém te segue ainda. Compartilhe o seu código."}</p>}
    </div>
  );
}

export function Adicionar({ amigos, codigo, link, texto, onAbrir, atualizar }: { amigos: ArmazemAmigos; codigo: string; link: string; texto: string; onAbrir: (c: string) => void; atualizar: () => void }) {
  const [campo, setCampo] = useState("");
  const [res, setRes] = useState<{ pessoa: PessoaAmigo | null; restantes: number } | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const procurar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    setRes(null);
    const b = interpretarBusca(campo);
    if (b.tipo === "invalida") return setErro(b.erro);
    setOcupado(true);
    try { setRes(await amigos.buscar(campo)); } catch (x) { setErro(erroTxt(x)); } finally { setOcupado(false); }
  };
  const agir = async (tipo: "seguir" | "deixarDeSeguir") => {
    if (!res?.pessoa) return;
    setOcupado(true);
    setErro("");
    try {
      const r = await amigos.agir({ tipo, codigo: res.pessoa.codigo });
      setRes({ ...res, pessoa: { ...res.pessoa, relacao: r.relacao ?? res.pessoa.relacao } });
      atualizar();
    } catch (x) { setErro(erroTxt(x)); } finally { setOcupado(false); }
  };
  return (
    <div className="ch-am-adicionar">
      <form className="ch-cartao" onSubmit={(e) => void procurar(e)}>
        <label className="ch-campo">
          <span>Código da conta ou e-mail</span>
          <input type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="2fc45b7b ou nome@exemplo.com" value={campo} maxLength={120} onChange={(e) => setCampo(e.target.value)} />
          <small className="ch-suave" style={{ fontWeight: 400, fontSize: 14 }}>Para achar pelo e-mail, digite ele inteiro.</small>
        </label>
        <button type="submit" className="ch-btn" disabled={ocupado || !campo.trim()}><IconeBusca tam={18} /> {ocupado ? "Procurando…" : "Procurar"}</button>
      </form>
      {erro && <p role="alert" className="ch-nota">{erro}</p>}
      {res && (res.pessoa ? (
        <ul className="ch-am-lista"><LinhaPessoa p={res.pessoa} ocupado={ocupado} onAbrir={() => onAbrir(res.pessoa!.codigo)} onAcao={(a) => void agir(a)} /></ul>
      ) : <p className="ch-nota">Não encontramos ninguém com esse código ou e-mail.</p>)}
      <CodigoConta codigo={codigo} link={link} texto={texto} />
    </div>
  );
}

// ---------------------------------------------------------------- tela

export function AmigosTela({ amigos, codigo, linkConvite, textoConvite, abrirEm = "feed", onVoltar, rodapeFeed, premium, onPremium }: { amigos: ArmazemAmigos; codigo: string; linkConvite: string; textoConvite: string; abrirEm?: AbaAmigos; onVoltar: () => void; rodapeFeed?: React.ReactNode; premium?: boolean; onPremium?: () => void }) {
  const [aba, setAba] = useState<AbaAmigos>(abrirEm);
  const [perfil, setPerfil] = useState<string | null>(null);
  const [vez, setVez] = useState(0);
  const mudou = () => setVez((v) => v + 1);

  if (perfil) {
    return (
      <div className="ch-cheia ch-passo ch-amigos">
        <PerfilAmigoTela amigos={amigos} codigo={perfil} onVoltar={() => setPerfil(null)} onMudou={mudou} />
      </div>
    );
  }
  return (
    <div className="ch-cheia ch-passo ch-amigos">
      <header className="ch-conta-cab">
        <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
        <h1>Amigos</h1>
      </header>
      <div className="ch-segm ch-am-abas" role="radiogroup" aria-label="Seção">
        <button type="button" role="radio" aria-checked={aba === "feed"} onClick={() => setAba("feed")}>Feed</button>
        <button type="button" role="radio" aria-checked={aba === "amigos"} onClick={() => setAba("amigos")}>Amigos</button>
        <button type="button" role="radio" aria-checked={aba === "adicionar"} onClick={() => setAba("adicionar")}>Adicionar</button>
      </div>
      {aba === "feed" && <Feed key={vez} amigos={amigos} modo="amigos" premium={premium} onPremium={onPremium} onVerPerfil={setPerfil} onAdicionar={() => setAba("adicionar")} />}
      {aba === "feed" && rodapeFeed}
      {aba === "amigos" && <Listas amigos={amigos} onAbrir={setPerfil} atualizar={mudou} vez={vez} />}
      {aba === "adicionar" && <Adicionar amigos={amigos} codigo={codigo} link={linkConvite} texto={textoConvite} onAbrir={setPerfil} atualizar={mudou} />}
    </div>
  );
}

// ---------------------------------------------------------------- lista de amigos (aba Amigos de Irmãos)

/** Lista de amigos (mútuos): busca local por nome ou código, "acendeu hoje", botão Mensagem e toque na linha abre o perfil. */
export function AmigosLista({ lista, onPerfil, onMensagem, onConvidar }: { lista: PessoaAmigo[] | null; onPerfil: (codigo: string) => void; onMensagem?: (codigo: string) => void; onConvidar: () => void }) {
  const [q, setQ] = useState("");
  const todos = useMemo(() => ordenarAmigos(lista ?? []), [lista]);
  const vistos = useMemo(() => filtrarAmigos(todos, q), [todos, q]);
  if (!lista) return <p className="ch-suave">Abrindo seus amigos…</p>;
  if (!todos.length) {
    return (
      <div className="ch-card ch-am-vazio">
        <h2>Você ainda não tem amigos aqui</h2>
        <p className="ch-suave">Adicione um irmão pela busca ou pela Liga: quando ele aceitar, vocês viram amigos. Quem você convida já entra como amigo na hora.</p>
        <button type="button" className="ch-btn" onClick={onConvidar}>Convidar um irmão</button>
      </div>
    );
  }
  return (
    <div className="ch-am-amigos">
      <div className="ch-busca-irmao" role="search">
        <input type="text" placeholder="Buscar por nome ou código" aria-label="Buscar entre seus amigos" value={q} maxLength={60} autoCapitalize="none" autoCorrect="off" onChange={(e) => setQ(e.target.value)} />
        <span aria-hidden="true" className="ch-chat-lupa"><IconeBusca tam={20} /></span>
      </div>
      {vistos.length === 0 && <p className="ch-nota">Nenhum amigo com esse nome ou código.</p>}
      <ul className="ch-am-lista" aria-label="Seus amigos">
        {vistos.map((p) => (
          <li key={p.codigo} className="ch-am-pessoa">
            <button type="button" className="ch-am-abrir" onClick={() => onPerfil(p.codigo)} aria-label={`Ver o perfil de ${p.nome}`}>
              <Avatar nome={p.nome} foto={p.foto} tamanho={44} />
              <span className="ch-am-nome">
                <b>{p.nome}</b>
                <small>🔥 {p.chama} {p.chama === 1 ? "dia" : "dias"}{p.acendeuHoje && <em className="ch-am-hoje"> · acendeu hoje</em>}</small>
              </span>
            </button>
            {onMensagem && <button type="button" className="ch-am-add" onClick={() => onMensagem(p.codigo)} aria-label={`Enviar mensagem para ${p.nome}`}>Mensagem</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}
