"use client";

// Mensagens 1 a 1 entre irmãos: lista de conversas, nova conversa e a conversa em si. Só texto; tudo renderizado como texto puro.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ArmazemAmigos, PessoaAmigo } from "@/lib/chama-acesa/amigos";
import { MAX_TEXTO, MOTIVOS_DENUNCIA, ROTULO_DENUNCIA, temLink, type MotivoDenuncia } from "@/lib/chama-acesa/chat-regra";
import { comSeparadores, juntarMensagens, hora, rotuloBadge, rotuloLista, type ArmazemChat, type ListaConversas, type MensagemChat, type PessoaChat } from "@/lib/chama-acesa/chat";
import type { InfoLimite } from "@/lib/chama-acesa/chat-regra";
import { Avatar } from "./Avatar";
import { IconeBusca, IconeCadeado, IconeCamera, IconeEnvio, IconeMais, IconeMais3, IconeMicrofone, IconeVoltar } from "./Icones";
import { FotoCheia, FotoMiniatura, Gravador, PlayerAudio, prepararFoto, type FotoPronta } from "./ChatMidia";
import { ACEITA_FOTO, type TipoMidia } from "@/lib/chama-acesa/chat-midia";
import "./chat.css";

const erroTxt = (e: unknown) => (e instanceof Error ? e.message : "Não deu certo. Tente de novo.");
const novoId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16); }));
const contagem = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export function Selo({ n }: { n: number }) {
  if (n <= 0) return null;
  return <i className="ch-selo-n" aria-label={`${n} não lidas`}>{rotuloBadge(n)}</i>;
}

// ---------------------------------------------------------------- lista de conversas + nova conversa

export function MensagensTela({ chat, amigos, onAbrir, onPremium, onMudou, onVerAmigos }: { chat: ArmazemChat; amigos: ArmazemAmigos; onAbrir: (codigo: string) => void; onPremium: () => void; onMudou: () => void; onVerAmigos?: () => void }) {
  const [lista, setLista] = useState<ListaConversas | null>(null);
  const [erro, setErro] = useState("");
  const [nova, setNova] = useState(false);
  const [excluindo, setExcluindo] = useState<ListaConversas["itens"][number] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const excluir = async () => {
    if (!excluindo) return;
    setOcupado(true);
    setErro("");
    try { await chat.excluirConversa(excluindo.com.codigo, excluindo.ultimaEm); setLista(await chat.conversas()); onMudou(); } catch (e) { setErro(erroTxt(e)); }
    setExcluindo(null);
    setOcupado(false);
  };
  useEffect(() => {
    let vivo = true;
    chat.conversas().then((l) => { if (vivo) { setLista(l); onMudou(); } }).catch((e) => vivo && setErro(erroTxt(e)));
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- carrega uma vez ao abrir
  }, [chat]);

  if (nova) return <NovaConversa amigos={amigos} existentes={lista?.itens ?? []} onVoltar={() => setNova(false)} onAbrir={onAbrir} />;
  return (
    <div className="ch-chat-pag">
      <header className="ch-chat-cab ch-chat-cab-aba">
        <h1>Bate-papo</h1>
        <button type="button" className="ch-btn ch-chat-nova" onClick={() => (lista && !lista.podeIniciar ? onPremium() : setNova(true))}><IconeMais tam={18} /> Nova</button>
      </header>
      {erro && <p role="alert" className="ch-nota">{erro}</p>}
      {!lista && !erro && <p className="ch-suave">Abrindo as mensagens…</p>}
      {lista && lista.itens.length === 0 && (
        <div className="ch-cartao ch-chat-vazio">
          <b>Comece uma conversa com um amigo</b>
          <p className="ch-suave">Você pode conversar com os irmãos que são seus amigos (vocês dois se seguem).</p>
          {onVerAmigos && <button type="button" className="ch-btn ch-btn-claro" onClick={onVerAmigos}>Ver meus amigos</button>}
        </div>
      )}
      {lista && lista.itens.length > 0 && (
        <ul className="ch-chat-lista" aria-label="Conversas">
          {lista.itens.map((c) => (
            <li key={c.id}><LinhaConversa c={c} onAbrir={() => onAbrir(c.com.codigo)} onSegurar={() => setExcluindo(c)} /></li>
          ))}
        </ul>
      )}
      {excluindo && (
        <div className="ch-sheet" role="dialog" aria-modal="true" aria-label="Excluir conversa">
          <div><ConfirmarExclusao nome={excluindo.com.nome} ocupado={ocupado} onNao={() => setExcluindo(null)} onSim={() => void excluir()} /></div>
        </div>
      )}
    </div>
  );
}

const SEGURAR_MS = 500;
const FOLGA_PX = 10;

/** Toque abre a conversa; segurar (ou botão direito / tecla de menu) pede a exclusão. Rolar a lista cancela o segurar. */
function LinhaConversa({ c, onAbrir, onSegurar }: { c: ListaConversas["itens"][number]; onAbrir: () => void; onSegurar: () => void }) {
  const timer = useRef(0);
  const inicio = useRef({ x: 0, y: 0 });
  const segurou = useRef(false);
  const parar = () => { window.clearTimeout(timer.current); timer.current = 0; };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const segurar = () => {
    parar();
    if (segurou.current) return;
    segurou.current = true;
    try { navigator.vibrate?.(15); } catch { /* sem vibração */ }
    onSegurar();
  };
  return (
    <button
      type="button"
      className={`ch-chat-linha ch-chat-segurar${c.naoLidas ? " nova" : ""}`}
      aria-label={`Conversa com ${c.com.nome}${c.naoLidas ? `, ${c.naoLidas} não lidas` : ""}`}
      onPointerDown={(e) => {
        parar();
        segurou.current = false;
        if (e.button !== 0 || !e.isPrimary) return;
        inicio.current = { x: e.clientX, y: e.clientY };
        timer.current = window.setTimeout(segurar, SEGURAR_MS);
      }}
      onPointerMove={(e) => { if (timer.current && Math.hypot(e.clientX - inicio.current.x, e.clientY - inicio.current.y) > FOLGA_PX) parar(); }}
      onPointerUp={parar}
      onPointerCancel={parar}
      onPointerLeave={parar}
      onContextMenu={(e) => { e.preventDefault(); segurar(); }}
      onKeyDown={() => { segurou.current = false; }}
      onClick={() => { if (segurou.current) { segurou.current = false; return; } onAbrir(); }}
    >
      <Avatar nome={c.com.nome} foto={c.com.foto} tamanho={48} />
      <span className="tx"><b>{c.com.nome}</b><small>{c.ultima ? `${c.ultimaMinha ? "Você: " : ""}${c.ultima}` : "Sem mensagens"}</small></span>
      <span className="lado">{c.ultimaEm && <time dateTime={c.ultimaEm}>{rotuloLista(c.ultimaEm)}</time>}<Selo n={c.naoLidas} /></span>
    </button>
  );
}

function ConfirmarExclusao({ nome, ocupado, onNao, onSim }: { nome: string; ocupado: boolean; onNao: () => void; onSim: () => void }) {
  return (
    <>
      <b>Excluir a conversa com {nome}?</b>
      <p className="ch-suave">Ela some só para você. {nome} continua com as mensagens. Se chegar uma nova, a conversa volta só com o que for novo.</p>
      <div className="ch-am-linha-btn">
        <button type="button" className="ch-btn ch-btn-claro" disabled={ocupado} onClick={onNao}>Cancelar</button>
        <button type="button" className="ch-btn" disabled={ocupado} onClick={onSim}>Excluir</button>
      </div>
    </>
  );
}

function NovaConversa({ amigos, existentes, onVoltar, onAbrir }: { amigos: ArmazemAmigos; existentes: { com: PessoaChat }[]; onVoltar: () => void; onAbrir: (codigo: string) => void }) {
  const [todos, setTodos] = useState<PessoaAmigo[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => { amigos.lista().then((l) => setTodos(l.seguindo.filter((p) => p.relacao === "amigos"))).catch(() => setTodos([])); }, [amigos]);
  const filtrados = useMemo(() => (todos ?? []).filter((p) => p.nome.toLowerCase().includes(q.trim().toLowerCase())), [todos, q]);
  return (
    <div className="ch-chat-pag">
      <header className="ch-chat-cab">
        <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
        <h1>Nova conversa</h1>
      </header>
      <div className="ch-busca-irmao" role="search">
        <input type="text" placeholder="Buscar entre seus amigos" aria-label="Buscar entre seus amigos" value={q} maxLength={60} autoCapitalize="none" autoCorrect="off" onChange={(e) => setQ(e.target.value)} />
        <span aria-hidden="true" className="ch-chat-lupa"><IconeBusca tam={20} /></span>
      </div>
      {todos === null && <p className="ch-suave">Carregando seus amigos…</p>}
      {todos && todos.length === 0 && <p className="ch-nota">Você ainda não tem amigos. Adicione um irmão na Comunidade: quando ele aceitar, vocês podem conversar aqui.</p>}
      {todos && todos.length > 0 && filtrados.length === 0 && <p className="ch-nota">Nenhum amigo com esse nome.</p>}
      <ul className="ch-chat-lista" aria-label="Amigos">
        {filtrados.map((p) => (
          <li key={p.codigo}>
            <button type="button" className="ch-chat-linha" onClick={() => onAbrir(p.codigo)}>
              <Avatar nome={p.nome} foto={p.foto} tamanho={48} />
              <span className="tx"><b>{p.nome}</b><small>{existentes.some((e) => e.com.codigo === p.codigo) ? "Já tem conversa" : `🔥 ${p.chama} ${p.chama === 1 ? "dia" : "dias"}`}</small></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- conversa

type Item = MensagemChat & { estado?: "enviando" | "falhou"; erro?: string };
/** O que falta para reenviar uma foto/áudio que falhou (o arquivo fica só na memória do aparelho). */
interface Envio { tipo: TipoMidia; arquivo: Blob; mime: string; duracao?: number; legenda?: string }

function useViewport() {
  const [v, setV] = useState<{ h: number; top: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const f = () => setV({ h: vv.height, top: vv.offsetTop });
    f();
    vv.addEventListener("resize", f);
    vv.addEventListener("scroll", f);
    return () => { vv.removeEventListener("resize", f); vv.removeEventListener("scroll", f); };
  }, []);
  return v;
}

const INTERVALO_MS = 4000;

export function ConversaTela({ chat, amigos, codigo, onVoltar, onPerfil, onPremium, onMudou }: { chat: ArmazemChat; amigos: ArmazemAmigos; codigo: string; onVoltar: () => void; onPerfil: (codigo: string) => void; onPremium: () => void; onMudou: () => void }) {
  const vp = useViewport();
  const [com, setCom] = useState<PessoaChat | null>(null);
  const [itens, setItens] = useState<Item[]>([]);
  const [podeEnviar, setPodeEnviar] = useState(true);
  const [podeMidia, setPodeMidia] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [foto, setFoto] = useState<(FotoPronta & { url: string; legenda: string }) | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [cheia, setCheia] = useState<string | null>(null);
  const envios = useRef(new Map<string, Envio>());
  const [limite, setLimite] = useState<InfoLimite | null>(null);
  const [proximoEm, setProximoEm] = useState(0);
  const [agora, setAgora] = useState(0);
  const [maisAntigas, setMaisAntigas] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [texto, setTexto] = useState("");
  const [menu, setMenu] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [painel, setPainel] = useState<null | { tipo: "denunciar"; mensagem?: string } | { tipo: "bloquear" } | { tipo: "excluir" } | { tipo: "pos-denuncia" }>(null);
  const [ocupado, setOcupado] = useState(false);
  const cursor = useRef<string | null>(null);
  const fim = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const colarNoFim = useRef(true);

  const aplicarLimite = (l?: InfoLimite) => { setAgora(Date.now()); setLimite(l ?? null); setProximoEm(l && l.esperarMs > 0 ? Date.now() + l.esperarMs : 0); };

  const carregar = useCallback(async (depois: boolean) => {
    const p = await chat.mensagens({ codigo, depois: depois ? cursor.current : null });
    setCom(p.com);
    setPodeEnviar(p.podeEnviar);
    setPodeMidia(Boolean(p.podeMidia));
    if (!depois || p.limite) aplicarLimite(p.limite);
    if (p.cursor) cursor.current = p.cursor;
    if (!depois) setMaisAntigas(p.maisAntigas);
    if (p.itens.length) {
      const lista0 = lista.current;
      colarNoFim.current = !lista0 || lista0.scrollHeight - lista0.scrollTop - lista0.clientHeight < 140;
      setItens((a) => juntarMensagens(a, p.itens) as Item[]);
      if (p.itens.some((m) => !m.minha)) void chat.marcarLida(codigo).then(onMudou).catch(() => undefined);
    }
  }, [chat, codigo, onMudou]);

  // Carga inicial.
  useEffect(() => {
    let vivo = true;
    colarNoFim.current = true;
    carregar(false).then(() => { if (vivo) { setCarregando(false); void chat.marcarLida(codigo).then(onMudou).catch(() => undefined); } }).catch((e) => { if (vivo) { setErro(erroTxt(e)); setCarregando(false); } });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir a conversa
  }, [codigo]);

  // Atualização a cada ~4 s SÓ com a conversa aberta e a aba visível (para no segundo plano).
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    let parar = false;
    const ciclo = () => {
      if (parar) return;
      if (document.visibilityState === "visible") void carregar(true).catch(() => undefined);
      t = setTimeout(ciclo, INTERVALO_MS);
    };
    const visivel = () => { if (document.visibilityState === "visible") { if (t) clearTimeout(t); ciclo(); } };
    t = setTimeout(ciclo, INTERVALO_MS);
    document.addEventListener("visibilitychange", visivel);
    return () => { parar = true; if (t) clearTimeout(t); document.removeEventListener("visibilitychange", visivel); };
  }, [carregar]);

  // Contagem regressiva do envio (só gira enquanto falta tempo).
  useEffect(() => {
    if (proximoEm <= Date.now()) return;
    const t = setInterval(() => { setAgora(Date.now()); if (Date.now() >= proximoEm) clearInterval(t); }, 500);
    return () => clearInterval(t);
  }, [proximoEm]);

  useEffect(() => { if (colarNoFim.current) fim.current?.scrollIntoView({ block: "end" }); }, [itens, vp?.h, painel]);

  const esperarMs = Math.max(0, proximoEm - agora);
  const esgotado = Boolean(limite?.esgotado);

  const enviarItem = async (id: string, t: string) => {
    try {
      const m = envios.current.get(id);
      const r = m ? await chat.enviarMidia({ codigo, cid: id, tipo: m.tipo, arquivo: m.arquivo, mime: m.mime, duracao: m.duracao, legenda: m.legenda }) : await chat.enviar({ codigo, texto: t, cid: id });
      envios.current.delete(id);
      setItens((a) => a.map((m) => (m.id === id ? { ...r.mensagem } : m)));
      cursor.current = cursor.current && cursor.current > r.mensagem.criado ? cursor.current : r.mensagem.criado;
      setPodeEnviar(r.podeEnviar);
      aplicarLimite(r.limite);
      setAgora(Date.now());
      onMudou();
    } catch (e) {
      const msg = erroTxt(e);
      setItens((a) => a.map((m) => (m.id === id ? { ...m, estado: "falhou", erro: msg } : m)));
      // Pode ser limite/Premium: pergunta ao servidor como está agora (atualiza contador e trava).
      void carregar(true).catch(() => undefined);
    }
  };

  const enviar = () => {
    const t = texto.trim();
    if (!t || !podeEnviar || esgotado || esperarMs > 0) return;
    const id = novoId();
    colarNoFim.current = true;
    setItens((a) => [...a, { id, minha: true, texto: t, criado: new Date().toISOString(), apagada: false, estado: "enviando" }]);
    setTexto("");
    void enviarItem(id, t);
  };
  /** Foto/áudio: aparece na hora (prévia local) e sobe em segundo plano; falhou = toca para tentar de novo. */
  const enviarMidia = (e: Envio, extra: { largura?: number; altura?: number } = {}) => {
    if (!podeMidia || esgotado || esperarMs > 0) return;
    const id = novoId();
    envios.current.set(id, e);
    colarNoFim.current = true;
    const url = URL.createObjectURL(e.arquivo);
    setItens((a) => [...a, { id, minha: true, texto: e.legenda ?? "", criado: new Date().toISOString(), apagada: false, estado: "enviando", tipo: e.tipo, midia: { tipo: e.tipo, url, mime: e.mime, duracao: e.duracao ?? null, largura: extra.largura ?? null, altura: extra.altura ?? null } }]);
    void enviarItem(id, e.legenda ?? "");
  };
  const escolherFoto = async (file: File | undefined) => {
    if (!file) return;
    setErro("");
    setPreparando(true);
    try { const f = await prepararFoto(file); setFoto({ ...f, url: URL.createObjectURL(f.blob), legenda: "" }); } catch (e) { setErro(erroTxt(e)); } finally { setPreparando(false); }
  };
  const fecharFoto = () => { if (foto) URL.revokeObjectURL(foto.url); setFoto(null); };
  const enviarFoto = () => {
    if (!foto) return;
    const leg = foto.legenda.trim();
    enviarMidia({ tipo: "foto", arquivo: foto.blob, mime: foto.mime, legenda: leg || undefined }, { largura: foto.largura, altura: foto.altura });
    fecharFoto();
  };
  const tentarDeNovo = (m: Item) => {
    setItens((a) => a.map((x) => (x.id === m.id ? { ...x, estado: "enviando", erro: undefined } : x)));
    void enviarItem(m.id, m.texto);
  };

  const apagar = async (m: Item) => {
    setSel(null);
    try { await chat.apagarMinha(m.id); setItens((a) => a.map((x) => (x.id === m.id ? { ...x, apagada: true, texto: "" } : x))); } catch (e) { setErro(erroTxt(e)); }
  };
  const denunciar = async (motivo: MotivoDenuncia, mensagem?: string) => {
    setOcupado(true);
    try { await chat.denunciar({ codigo, mensagem, motivo }); setPainel({ tipo: "pos-denuncia" }); setErro(""); } catch (e) { setErro(erroTxt(e)); } finally { setOcupado(false); }
  };
  const bloquear = async () => {
    setOcupado(true);
    try { await amigos.agir({ tipo: "bloquear", codigo }); onMudou(); onVoltar(); } catch (e) { setErro(erroTxt(e)); setOcupado(false); }
  };

  const excluir = async () => {
    setOcupado(true);
    try { await chat.excluirConversa(codigo, cursor.current); onMudou(); onVoltar(); } catch (e) { setErro(erroTxt(e)); setPainel(null); setOcupado(false); }
  };

  const linhas = comSeparadores(itens);
  const estilo = vp ? { top: vp.top, height: vp.h } : undefined;
  const nome = com?.nome ?? "Conversa";
  return (
    <div className="ch-conv" style={estilo} role="dialog" aria-label={`Conversa com ${nome}`}>
      <div className="ch-conv-col">
        <header className="ch-conv-cab">
          <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
          <button type="button" className="ch-conv-quem" onClick={() => onPerfil(codigo)} aria-label={`Ver o perfil de ${nome}`}>
            <Avatar nome={nome} foto={com?.foto} tamanho={40} />
            <b>{nome}</b>
          </button>
          <button type="button" className="ch-voltar" aria-label="Mais opções" aria-expanded={menu} onClick={() => setMenu((x) => !x)}><IconeMais3 /></button>
          {menu && (
            <div className="ch-conv-menu" role="menu">
              <button type="button" role="menuitem" onClick={() => { setMenu(false); onPerfil(codigo); }}>Ver perfil</button>
              <button type="button" role="menuitem" onClick={() => { setMenu(false); setPainel({ tipo: "denunciar" }); }}>Denunciar</button>
              {itens.length > 0 && <button type="button" role="menuitem" onClick={() => { setMenu(false); setPainel({ tipo: "excluir" }); }}>Excluir conversa</button>}
              <button type="button" role="menuitem" className="perigo" onClick={() => { setMenu(false); setPainel({ tipo: "bloquear" }); }}>Bloquear</button>
            </div>
          )}
        </header>

        <div className="ch-conv-msgs" ref={lista}>
          {carregando && <p className="ch-suave ch-conv-aviso">Abrindo a conversa…</p>}
          {erro && <p role="alert" className="ch-nota">{erro}</p>}
          {maisAntigas && <button type="button" className="ch-link" onClick={() => void chat.mensagens({ codigo, antes: itens[0]?.criado }).then((p) => { colarNoFim.current = false; setMaisAntigas(p.maisAntigas); setItens((a) => juntarMensagens(a, p.itens) as Item[]); }).catch((e) => setErro(erroTxt(e)))}>Ver mensagens anteriores</button>}
          {!carregando && itens.length === 0 && !erro && <p className="ch-nota ch-conv-aviso">Comece a conversa com {nome}. Escreva uma mensagem de paz e ânimo. 🙏</p>}
          {linhas.map((l) => l.tipo === "dia" ? (
            <div key={l.chave} className="ch-conv-dia"><span>{l.rotulo}</span></div>
          ) : (
            <Balao key={l.chave} m={l.m as Item} renovar={() => chat.urlMidia(l.m.id)} onFoto={setCheia} selecionada={sel === l.m.id} onSel={() => setSel(sel === l.m.id ? null : l.m.id)} onRetentar={() => tentarDeNovo(l.m as Item)} onApagar={() => void apagar(l.m as Item)} onDenunciar={() => { setSel(null); setPainel({ tipo: "denunciar", mensagem: l.m.id }); }} />
          ))}
          <div ref={fim} />
        </div>

        {painel?.tipo === "denunciar" && (
          <div className="ch-conv-folha" role="dialog" aria-label="Denunciar">
            <b>{painel.mensagem ? "Denunciar esta mensagem" : `Denunciar a conversa com ${nome}`}</b>
            <p className="ch-suave">Qual é o motivo? Nossa equipe vai analisar. {nome} não saberá que foi você.</p>
            <div className="ch-conv-motivos">
              {MOTIVOS_DENUNCIA.map((m) => <button key={m} type="button" className="ch-btn ch-btn-claro" disabled={ocupado} onClick={() => void denunciar(m, painel.mensagem)}>{ROTULO_DENUNCIA[m]}</button>)}
            </div>
            <button type="button" className="ch-link" onClick={() => setPainel(null)}>Cancelar</button>
          </div>
        )}
        {painel?.tipo === "pos-denuncia" && (
          <div className="ch-conv-folha" role="dialog" aria-label="Denúncia enviada">
            <b>Denúncia enviada. Obrigado.</b>
            <p className="ch-suave">Quer também bloquear {nome}? Vocês deixam de se seguir e a conversa some.</p>
            <div className="ch-am-linha-btn">
              <button type="button" className="ch-btn ch-btn-claro" onClick={() => setPainel(null)}>Agora não</button>
              <button type="button" className="ch-btn" disabled={ocupado} onClick={() => void bloquear()}>Bloquear</button>
            </div>
          </div>
        )}
        {painel?.tipo === "excluir" && (
          <div className="ch-conv-folha" role="dialog" aria-label="Excluir conversa"><ConfirmarExclusao nome={nome} ocupado={ocupado} onNao={() => setPainel(null)} onSim={() => void excluir()} /></div>
        )}
        {painel?.tipo === "bloquear" && (
          <div className="ch-conv-folha" role="dialog" aria-label="Bloquear">
            <b>Bloquear {nome}?</b>
            <p className="ch-suave">Bloquear desfaz o seguir dos dois lados e a conversa some na hora. Continuar?</p>
            <div className="ch-am-linha-btn">
              <button type="button" className="ch-btn ch-btn-claro" onClick={() => setPainel(null)}>Cancelar</button>
              <button type="button" className="ch-btn" disabled={ocupado} onClick={() => void bloquear()}>Bloquear</button>
            </div>
          </div>
        )}

        {!podeEnviar || esgotado ? (
          <div className="ch-conv-premium">
            <p>{esgotado && podeEnviar ? `Você usou as ${limite?.maxDia ?? 10} mensagens de hoje.` : `Só quem é Premium começa uma conversa. ${nome} ainda não começou esta.`}</p>
            <button type="button" className="ch-btn" onClick={onPremium}>Assine o Premium e converse sem limite</button>
          </div>
        ) : gravando ? (
          <div className="ch-conv-campo">
            <Gravador onErro={setErro} onCancelar={() => setGravando(false)} onEnviar={(r) => { setGravando(false); enviarMidia({ tipo: "audio", arquivo: r.blob, mime: r.mime, duracao: r.duracao }); }} />
          </div>
        ) : foto ? (
          <div className="ch-conv-campo ch-foto-previa" role="dialog" aria-label="Enviar foto">
            {/* eslint-disable-next-line @next/next/no-img-element -- prévia local (blob) */}
            <img src={foto.url} alt="Prévia da foto" />
            <div className="ch-conv-linha">
              <input type="text" value={foto.legenda} maxLength={MAX_TEXTO} placeholder="Legenda (opcional)" aria-label="Legenda da foto" onChange={(e) => setFoto({ ...foto, legenda: e.target.value })} />
              <button type="button" className="ch-conv-enviar" aria-label="Enviar foto" disabled={esperarMs > 0} onClick={enviarFoto}><IconeEnvio tam={22} /></button>
            </div>
            <button type="button" className="ch-link" onClick={fecharFoto}>Cancelar</button>
          </div>
        ) : (
          <form className="ch-conv-campo" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
            {limite?.gratis && (
              <p className="ch-conv-limite" aria-live="polite">
                <span>{limite.usadasHoje} de {limite.maxDia} mensagens hoje</span>
                {esperarMs > 0 && <span className="espera">Você pode enviar de novo em {contagem(esperarMs)}</span>}
              </p>
            )}
            {!podeMidia && (
              <button type="button" className="ch-midia-trava" onClick={onPremium}><IconeCadeado tam={16} /> Foto e áudio: disponível no Premium</button>
            )}
            <div className="ch-conv-linha">
              {podeMidia && (
                <>
                  <label className={`ch-conv-midia${preparando ? " ocupado" : ""}`} aria-label="Enviar foto">
                    <IconeCamera tam={22} />
                    <input type="file" accept={ACEITA_FOTO} disabled={preparando || esperarMs > 0} onChange={(e) => { void escolherFoto(e.target.files?.[0]); e.target.value = ""; }} />
                  </label>
                  <button type="button" className="ch-conv-midia" aria-label="Gravar áudio" disabled={esperarMs > 0} onClick={() => { setErro(""); setGravando(true); }}><IconeMicrofone tam={22} /></button>
                </>
              )}
              <textarea
                value={texto} rows={1} maxLength={MAX_TEXTO} placeholder="Escreva uma mensagem" aria-label="Mensagem" enterKeyHint="send"
                onChange={(e) => { setTexto(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`; }}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); enviar(); } }}
              />
              <button type="submit" className="ch-conv-enviar" aria-label="Enviar" disabled={!texto.trim() || esperarMs > 0}><IconeEnvio tam={22} /></button>
            </div>
            {preparando && <small className="ch-suave">Preparando a foto…</small>}
            {texto.length > MAX_TEXTO - 150 && <small className="ch-suave">{texto.length}/{MAX_TEXTO}</small>}
            {esperarMs > 0 && limite?.gratis && <small className="ch-suave ch-conv-espera">Premium: converse sem esperar.</small>}
          </form>
        )}
        {cheia && <FotoCheia url={cheia} onFechar={() => setCheia(null)} />}
      </div>
    </div>
  );
}

function Balao({ m, selecionada, renovar, onFoto, onSel, onRetentar, onApagar, onDenunciar }: { m: Item; selecionada: boolean; renovar: () => Promise<string | null>; onFoto: (url: string) => void; onSel: () => void; onRetentar: () => void; onApagar: () => void; onDenunciar: () => void }) {
  const falhou = m.estado === "falhou";
  const midia = m.tipo === "foto" || m.tipo === "audio";
  return (
    <div className={`ch-balao-linha${m.minha ? " minha" : ""}`}>
      <div className="ch-balao-col">
        {m.apagada ? (
          <div className="ch-balao apagada"><span className="t">Mensagem apagada</span></div>
        ) : midia ? (
          <div className={`ch-balao ch-balao-midia${m.minha ? " minha" : ""}${m.estado === "enviando" ? " enviando" : ""}${falhou ? " falhou" : ""}`}>
            {m.expirada || !m.midia ? (
              <span className="t ch-expirada">{m.tipo === "foto" ? "📷 Foto expirada" : "🎤 Áudio expirado"}</span>
            ) : m.tipo === "foto" ? (
              <FotoMiniatura midia={m.midia} onAbrir={onFoto} onRenovar={renovar} />
            ) : (
              <PlayerAudio midia={m.midia} onRenovar={renovar} minha={m.minha} />
            )}
            {m.texto && <span className="t">{m.texto}</span>}
            <small>
              {falhou ? <button type="button" className="ch-balao-retentar" onClick={onRetentar}>Não enviado: tocar para tentar de novo</button> : <>{hora(m.criado)}{m.estado === "enviando" ? " · enviando…" : ""}</>}
              {!m.estado && <button type="button" className="ch-balao-mais" onClick={onSel} aria-expanded={selecionada} aria-label="Opções da mensagem">⋯</button>}
            </small>
          </div>
        ) : falhou ? (
          <button type="button" className="ch-balao minha falhou" onClick={onRetentar}>
            <span className="t">{m.texto}</span>
            <small>Não enviado — tocar para tentar de novo</small>
          </button>
        ) : (
          <button type="button" className={`ch-balao${m.minha ? " minha" : ""}${m.estado === "enviando" ? " enviando" : ""}`} onClick={onSel} aria-expanded={selecionada}>
            <span className="t">{m.texto}</span>
            <small>{hora(m.criado)}{m.estado === "enviando" ? " · enviando…" : ""}</small>
          </button>
        )}
        {falhou && m.erro && <small className="ch-balao-erro">{m.erro}</small>}
        {!falhou && !m.apagada && !midia && temLink(m.texto) && <small className="ch-balao-aviso">Esta mensagem tem um link. Não é clicável: só copie e abra se confiar em quem enviou.</small>}
        {selecionada && !m.estado && !m.apagada && (
          <div className="ch-balao-acoes">
            {m.minha ? <button type="button" onClick={onApagar}>Apagar</button> : <button type="button" onClick={onDenunciar}>Denunciar mensagem</button>}
          </div>
        )}
      </div>
    </div>
  );
}
