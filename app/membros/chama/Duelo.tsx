"use client";
// Duelo da Palavra (01/01): dois amigos respondem às mesmas 5 perguntas ao mesmo tempo; quem acertar mais vence.
// Regras em lib/chama-acesa/duelo.ts. O aparelho pergunta ao servidor a cada 1,5 s (é também o sinal de "estou aqui").
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PERGUNTAS_DUELO, SEGUNDOS_PERGUNTA, SEGUNDOS_VERSICULO, acabou, type ArmazemDuelos, type ConviteDuelo, type Escolhas, type PainelDuelos, type PessoaDuelo, type VisaoDuelo } from "@/lib/chama-acesa/duelo";
import { tocarSom } from "@/lib/chama-acesa/sons";
import { Avatar } from "./Avatar";
import { Chama } from "./Chama";
import { IconeCheck, IconeVoltar } from "./Icones";
import { aoTopo } from "./rolagem";
import "./amigos.css";
import "./duelo.css";

const erroTxt = (e: unknown) => (e instanceof Error && e.message ? e.message : "Não deu certo agora. Tente de novo.");

/** Convites e salas: consulta ao abrir, ao voltar para o app e de tempos em tempos, só com a tela visível. */
export function useDuelos(duelos: ArmazemDuelos | undefined, ligado: boolean) {
  const [painel, setPainel] = useState<PainelDuelos | null>(null);
  const atualizar = useCallback(() => duelos?.painel().then(setPainel).catch(() => undefined), [duelos]);
  const esperando = Boolean(painel && (painel.enviados.length || painel.prontos.length));
  useEffect(() => {
    if (!duelos || !ligado) return;
    const ver = () => { if (document.visibilityState === "visible") void atualizar(); };
    ver();
    const t = setInterval(ver, esperando ? 10_000 : 30_000);
    document.addEventListener("visibilitychange", ver);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", ver); };
  }, [duelos, ligado, atualizar, esperando]);
  return { painel, atualizar };
}

/** Faixa no alto das abas: alguém chamou, ou o duelo já pode começar. */
export function FaixaDuelo({ painel, duelos, onEntrar, onMudou, toast }: { painel: PainelDuelos | null; duelos: ArmazemDuelos; onEntrar: (id: string) => void; onMudou: () => void; toast: (t: string) => void }) {
  const [ocupado, setOcupado] = useState(false);
  const pronto = painel?.prontos[0];
  const convite = painel?.recebidos[0];
  const c = pronto ?? convite;
  if (!c) return null;
  const responder = async (sim: boolean) => {
    setOcupado(true);
    try {
      await duelos.responder(c.id, sim);
      if (sim) onEntrar(c.id);
    } catch (e) { toast(erroTxt(e)); }
    setOcupado(false);
    onMudou();
  };
  return (
    <div className="ch-duelo-faixa" role="status">
      <Avatar nome={c.com.nome} foto={c.com.foto} tamanho={44} />
      <p>{pronto ? <><b>Duelo com {c.com.nome}</b> A sala está aberta. Entre!</> : <><b>{c.com.nome} te chamou</b> para o Duelo da Palavra.</>}</p>
      <div>
        {pronto
          ? <button type="button" className="ch-am-btn" onClick={() => onEntrar(c.id)}>Entrar</button>
          : <>
            <button type="button" className="ch-am-btn" disabled={ocupado} onClick={() => void responder(true)}>Aceitar</button>
            <button type="button" className="ch-am-btn on" disabled={ocupado} onClick={() => void responder(false)}>Agora não</button>
          </>}
      </div>
    </div>
  );
}

interface DueloProps {
  duelos: ArmazemDuelos;
  amigos: PessoaDuelo[] | undefined;
  eu: { nome: string; foto: string | null };
  /** Duelo já aberto (aviso do celular ou faixa). */
  id?: string;
  onSair: () => void;
  onComunidade: () => void;
  onAbrirVersiculo: (referencia: string) => void;
}

export function DueloTela({ duelos, amigos, eu, id, onSair, onComunidade, onAbrirVersiculo }: DueloProps) {
  const [aberto, setAberto] = useState<string | null>(id ?? null);
  useLayoutEffect(() => { aoTopo(); }, [aberto]);
  if (aberto) return <Partida key={aberto} id={aberto} duelos={duelos} eu={eu} onLista={() => setAberto(null)} onAbrir={setAberto} onSair={onSair} onAbrirVersiculo={onAbrirVersiculo} />;
  return <Escolher duelos={duelos} amigos={amigos} onAbrir={setAberto} onSair={onSair} onComunidade={onComunidade} />;
}

// ---------------------------------------------------------------- escolher o amigo

function Escolher({ duelos, amigos = [], onAbrir, onSair, onComunidade }: { duelos: ArmazemDuelos; amigos?: PessoaDuelo[]; onAbrir: (id: string) => void; onSair: () => void; onComunidade: () => void }) {
  const { painel, atualizar } = useDuelos(duelos, true);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const fazer = async (chave: string, fn: () => Promise<VisaoDuelo>, abrir: boolean) => {
    setOcupado(chave);
    setErro(null);
    try {
      const v = await fn();
      if (abrir) { tocarSom("passo"); onAbrir(v.id); return; }
      await atualizar();
    } catch (e) { setErro(erroTxt(e)); void atualizar(); }
    setOcupado(null);
  };
  const vivos = new Set([...(painel?.recebidos ?? []), ...(painel?.enviados ?? []), ...(painel?.prontos ?? [])].map((c) => c.com.codigo));
  const limpo = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const livres = amigos.filter((a) => !vivos.has(a.codigo));
  const lista = livres.filter((a) => limpo(a.nome).includes(limpo(busca.trim())));
  const linha = (c: ConviteDuelo, texto: string, botoes: React.ReactNode) => (
    <li key={c.id} className="ch-am-pessoa">
      <Avatar nome={c.com.nome} foto={c.com.foto} tamanho={44} />
      <span className="ch-am-nome ch-duelo-nome"><b>{c.com.nome}</b><small>{texto}</small></span>
      {botoes}
    </li>
  );
  return (
    <div className="ch-cheia ch-passo ch-duelo">
      <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onSair}><IconeVoltar /></button>
      <header className="ch-duelo-cab">
        <span className="ch-etiqueta">Duelo da Palavra</span>
        <h1>Chame um amigo</h1>
        <p className="ch-suave">{PERGUNTAS_DUELO} versículos, os dois ao mesmo tempo, {SEGUNDOS_PERGUNTA} segundos em cada um. Quem acertar mais vence.</p>
      </header>
      {erro && <p className="ch-nota" role="alert">{erro}</p>}

      {painel && vivos.size > 0 && (
        <ul className="ch-am-lista">
          {painel.prontos.map((c) => linha(c, "Sala aberta", <button type="button" className="ch-am-btn" onClick={() => onAbrir(c.id)}>Entrar</button>))}
          {painel.recebidos.map((c) => linha(c, "Te chamou para um duelo", (
            <span className="ch-duelo-botoes">
              <button type="button" className="ch-am-btn" disabled={Boolean(ocupado)} onClick={() => void fazer(c.id, () => duelos.responder(c.id, true), true)}>Aceitar</button>
              <button type="button" className="ch-duelo-x" aria-label={`Recusar o convite de ${c.com.nome}`} disabled={Boolean(ocupado)} onClick={() => void fazer(c.id, () => duelos.responder(c.id, false), false)}>✕</button>
            </span>
          )))}
          {painel.enviados.map((c) => linha(c, "Convite enviado", <button type="button" className="ch-am-btn on" onClick={() => onAbrir(c.id)}>Ver</button>))}
        </ul>
      )}

      {amigos.length === 0 ? (
        <div className="ch-cartao ch-am-vazio">
          <p>Para duelar, primeiro adicione um amigo na Comunidade.</p>
          <button type="button" className="ch-btn" onClick={onComunidade}>Encontrar amigos</button>
        </div>
      ) : (
        <>
          {livres.length > 8 && <input className="ch-duelo-busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome" aria-label="Buscar amigo pelo nome" />}
          <ul className="ch-am-lista">
            {lista.map((a) => (
              <li key={a.codigo} className="ch-am-pessoa">
                <Avatar nome={a.nome} foto={a.foto} tamanho={44} />
                <span className="ch-am-nome ch-duelo-nome"><b>{a.nome}</b></span>
                <button type="button" className="ch-am-btn" disabled={Boolean(ocupado)} aria-label={`Desafiar ${a.nome}`} onClick={() => void fazer(a.codigo, () => duelos.convidar(a.codigo), true)}>{ocupado === a.codigo ? "Chamando" : "Desafiar"}</button>
              </li>
            ))}
          </ul>
          {lista.length === 0 && busca.trim() !== "" && <p className="ch-suave">Nenhum amigo com esse nome.</p>}
        </>
      )}

      {painel && painel.ultimos.length > 0 && (
        <section className="ch-duelo-ultimos">
          <h2>Últimos duelos</h2>
          <ul>
            {painel.ultimos.map((u) => (
              <li key={u.id}><span>{u.resultado === "venci" ? "Vitória contra" : u.resultado === "perdi" ? "Derrota para" : "Empate com"} {u.com.nome}</span><b>{u.meus} a {u.dele}</b></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- partida

interface Jogo {
  escolhas: Escolhas;
  /** Quando a pergunta (ou o versículo) atual apareceu; null = ainda não começou. */
  desde: number | null;
  /** true = já respondeu e está lendo o versículo inteiro. */
  lendo: boolean;
}

function Partida({ id, duelos, eu, onLista, onAbrir, onSair, onAbrirVersiculo }: { id: string; duelos: ArmazemDuelos; eu: DueloProps["eu"]; onLista: () => void; onAbrir: (id: string) => void; onSair: () => void; onAbrirVersiculo: (r: string) => void }) {
  const [v, setV] = useState<VisaoDuelo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [semRede, setSemRede] = useState(false);
  const [jogo, setJogo] = useState<Jogo>({ escolhas: [], desde: null, lendo: false });
  /** Relógio do servidor visto por este aparelho. */
  const [agora, setAgora] = useState(0);
  const [saindo, setSaindo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const diferenca = useRef(0);
  const escolhas = useRef<Escolhas>([]);
  const vivo = useRef(true);
  const acabado = useRef(false);

  const sincronizar = useCallback(async () => {
    if (acabado.current) return;
    try {
      const ida = Date.now();
      const r = await duelos.sincronizar(id, escolhas.current);
      if (!vivo.current || acabado.current) return;
      diferenca.current = r.agora - (ida + Date.now()) / 2;
      acabado.current = acabou(r.status);
      // Voltou ao duelo no meio (fechou e abriu o app): segue de onde parou.
      if (r.minhas.length > escolhas.current.length) {
        escolhas.current = r.minhas;
        setJogo({ escolhas: r.minhas, desde: null, lendo: false });
      }
      setAgora(Date.now() + diferenca.current);
      setV(r);
      setSemRede(false);
      setErro(null);
    } catch (e) {
      if (!vivo.current) return;
      setSemRede(true);
      setErro(erroTxt(e));
    }
  }, [duelos, id]);

  useEffect(() => {
    vivo.current = true;
    let t = 0;
    const girar = async () => {
      if (document.visibilityState === "visible") await sincronizar();
      if (vivo.current && !acabado.current) t = window.setTimeout(girar, 1_500);
    };
    void girar();
    const voltou = () => { if (document.visibilityState === "visible") void sincronizar(); };
    document.addEventListener("visibilitychange", voltou);
    return () => { vivo.current = false; window.clearTimeout(t); document.removeEventListener("visibilitychange", voltou); };
  }, [sincronizar]);

  const total = v?.perguntas.length ?? 0;
  const inicioEm = v?.inicioEm ?? null;
  const valendo = v?.status === "ativo" && inicioEm !== null;
  const atual = jogo.lendo ? jogo.escolhas.length - 1 : jogo.escolhas.length;
  const jogando = valendo && agora >= (inicioEm ?? 0) && atual < total;

  const responder = (k: number | null) => {
    if (!v || jogo.lendo || atual >= total) return;
    const novas = [...jogo.escolhas, k];
    escolhas.current = novas;
    tocarSom(k === v.perguntas[atual].correta ? "certo" : "errado");
    setJogo({ escolhas: novas, desde: Date.now() + diferenca.current, lendo: true });
    void sincronizar();
  };
  const proxima = () => { setJogo((j) => ({ ...j, desde: Date.now() + diferenca.current, lendo: false })); aoTopo(); };

  // Relógio: conta os segundos e passa sozinho quando o tempo acaba.
  useEffect(() => {
    if (!valendo || inicioEm === null) return;
    const t = setInterval(() => {
      const x = Date.now() + diferenca.current;
      setAgora(x);
      if (x < inicioEm || atual >= total) return;
      if (jogo.desde === null) setJogo((j) => ({ ...j, desde: j.escolhas.length ? x : Math.max(inicioEm, x - 1_000) }));
      else if (!jogo.lendo && x - jogo.desde >= SEGUNDOS_PERGUNTA * 1000) responder(null);
      else if (jogo.lendo && x - jogo.desde >= SEGUNDOS_VERSICULO * 1000) proxima();
    }, 200);
    return () => clearInterval(t);
  });

  const fase = !v ? "carregando" : v.status === "ativo" ? (agora < (inicioEm ?? 0) ? "contagem" : jogando ? "jogo" : "espera") : v.status;
  useEffect(() => { if (fase === "contagem") tocarSom("passo"); }, [fase]);
  const resultado = v?.resultado ?? null;
  useEffect(() => { if (resultado) { aoTopo(); tocarSom(resultado === "venci" ? "conquista" : "passo"); } }, [resultado]);

  const acao = async (fn: () => Promise<VisaoDuelo>, depois: (r: VisaoDuelo) => void) => {
    setOcupado(true);
    setErro(null);
    try { depois(await fn()); } catch (e) { setErro(erroTxt(e)); }
    setOcupado(false);
  };

  if (!v) {
    return (
      <div className="ch-cheia ch-duelo ch-duelo-centro">
        {erro ? <><p>{erro}</p><button type="button" className="ch-btn" onClick={onLista}>Voltar</button></> : <><Chama dias={7} tamanho={72} /><p className="ch-suave">Abrindo a sala</p></>}
      </div>
    );
  }

  const avisoErro = erro && <p className="ch-nota" role="alert">{semRede ? "Sem conexão. Tentando de novo." : erro}</p>;

  if (fase === "pendente" || fase === "sala") {
    const pediuPraMim = fase === "pendente" && !v.euChamei;
    return (
      <div className="ch-cheia ch-duelo ch-duelo-centro">
        <Frente eu={eu} com={v.com} ativoDele={fase === "sala" && v.outroPresente} />
        <h1>{pediuPraMim ? `${v.com.nome} te chamou!` : fase === "pendente" ? "Convite enviado" : `Esperando ${v.com.nome}`}</h1>
        <p className="ch-suave">
          {pediuPraMim ? `${PERGUNTAS_DUELO} versículos, os dois ao mesmo tempo. Quem acertar mais vence.`
            : fase === "pendente" ? `${v.com.nome} recebe o convite no app. Pode sair desta tela: o convite vale por 24 horas.`
              : "O duelo começa sozinho quando os dois estiverem aqui. A sala fica aberta por 10 minutos."}
        </p>
        {avisoErro}
        {pediuPraMim ? (
          <>
            <button type="button" className="ch-btn ch-btn-grande" disabled={ocupado} onClick={() => void acao(() => duelos.responder(id, true), (r) => { setV(r); void sincronizar(); })}>Aceitar o duelo</button>
            <button type="button" className="ch-btn ch-btn-claro" disabled={ocupado} onClick={() => void acao(() => duelos.responder(id, false), onLista)}>Agora não</button>
          </>
        ) : (
          <>
            <button type="button" className="ch-btn ch-btn-claro" onClick={onSair}>Voltar ao app</button>
            <button type="button" className="ch-link" disabled={ocupado} onClick={() => void acao(() => duelos.cancelar(id), onLista)}>Cancelar o duelo</button>
          </>
        )}
      </div>
    );
  }

  if (fase === "recusado" || fase === "cancelado" || fase === "expirado") {
    return (
      <div className="ch-cheia ch-duelo ch-duelo-centro">
        <Chama dias={2} tamanho={72} />
        <h1>{fase === "recusado" ? "Agora não deu" : fase === "expirado" ? "O convite venceu" : "Duelo cancelado"}</h1>
        <p className="ch-suave">{fase === "recusado" ? `${v.com.nome} não pode duelar agora.` : "Você pode chamar de novo quando quiser."}</p>
        <button type="button" className="ch-btn ch-btn-grande" onClick={onLista}>Escolher um amigo</button>
        <button type="button" className="ch-link" onClick={onSair}>Voltar ao app</button>
      </div>
    );
  }

  if (fase === "contagem") {
    const falta = Math.max(1, Math.ceil(((inicioEm ?? 0) - agora) / 1000));
    return (
      <div className="ch-cheia ch-duelo ch-duelo-centro">
        <Frente eu={eu} com={v.com} ativoDele />
        <p className="ch-duelo-conta" key={falta} role="timer" aria-label={`Começa em ${falta}`}>{falta}</p>
        <p className="ch-suave">Prepare o coração</p>
      </div>
    );
  }

  const meusPontos = v.perguntas.map((q, k) => (k < jogo.escolhas.length ? jogo.escolhas[k] === q.correta : undefined));
  const pontosDele = v.perguntas.map((_, k) => v.dele[k]);
  const placar = <PlacarAoVivo eu={eu} com={v.com} meus={meusPontos} dele={pontosDele} />;

  if (fase === "espera") {
    return (
      <div className="ch-cheia ch-duelo ch-duelo-centro">
        {placar}
        <Chama dias={7} tamanho={80} />
        <h1>Você terminou!</h1>
        <p className="ch-suave">{v.com.nome} está na pergunta {Math.min(total, v.dele.length + 1)} de {total}. O resultado sai já.</p>
        {avisoErro}
        <button type="button" className="ch-link" onClick={onSair}>Ver o resultado depois</button>
      </div>
    );
  }

  if (fase === "fim") {
    const p = v.placar;
    return (
      <div className="ch-cheia ch-duelo ch-desafio-fim">
        <Chama dias={v.resultado === "perdi" ? 3 : 14} acendendo tamanho={88} />
        <h1>{v.resultado === "venci" ? "Você venceu!" : v.resultado === "empate" ? "Deu empate!" : `${v.com.nome} venceu`}</h1>
        <p className="ch-duelo-placar" aria-label={`Você ${v.meusAcertos}, ${v.com.nome} ${v.acertosDele}`}>
          <span><Avatar nome={eu.nome} foto={eu.foto} tamanho={56} /><small>Você</small></span>
          <b>{v.meusAcertos}<i>a</i>{v.acertosDele}</b>
          <span><Avatar nome={v.com.nome} foto={v.com.foto} tamanho={56} /><small>{v.com.nome}</small></span>
        </p>
        <p className="ch-suave">“Como o ferro com ferro se aguça, assim o homem afia o rosto do seu amigo.” Provérbios 27:17</p>
        {p && p.eu + p.outro + p.empates > 1 && <p className="ch-duelo-geral">Entre vocês: você {p.eu}, {v.com.nome} {p.outro}{p.empates ? `, empates ${p.empates}` : ""}</p>}
        {erro && <p className="ch-nota" role="alert">{erro}</p>}
        <button type="button" className="ch-btn ch-btn-grande" disabled={ocupado || !v.com.codigo} onClick={() => void acao(() => duelos.convidar(v.com.codigo), (r) => onAbrir(r.id))}>Pedir revanche</button>
        <button type="button" className="ch-btn ch-btn-claro" onClick={onSair}>Voltar ao app</button>
        <h2 className="ch-duelo-sub">Os versículos deste duelo</h2>
        <ul className="ch-desafio-lista">
          {v.perguntas.map((q, k) => {
            const certo = v.minhas[k] === q.correta && v.minhas[k] !== undefined;
            return (
              <li key={q.id}>
                <button type="button" onClick={() => onAbrirVersiculo(q.referencia)} aria-label={`${certo ? "Acertou" : "Errou"}: ${q.referencia}. Abrir na Bíblia`}>
                  <span className={`marca ${certo ? "certa" : "errada"}`} aria-hidden="true">{certo ? <IconeCheck tam={16} largura={3} /> : "✕"}</span>
                  <span className="tx"><b>{q.referencia}</b><small>{q.texto}</small></span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const q = v.perguntas[atual];
  const escolha = jogo.lendo ? jogo.escolhas[atual] : undefined;
  const limite = (jogo.lendo ? SEGUNDOS_VERSICULO : SEGUNDOS_PERGUNTA) * 1000;
  const resta = jogo.desde === null ? limite : Math.max(0, limite - (agora - jogo.desde));
  const seg = Math.ceil(resta / 1000);
  return (
    <div className="ch-cheia ch-passo ch-desafio ch-duelo">
      <div className="ch-duelo-topo">
        <button type="button" className="ch-duelo-x" onClick={() => setSaindo(true)} aria-label="Sair do duelo">✕</button>
        {placar}
      </div>
      {saindo && (
        <div className="ch-cartao ch-duelo-sair" role="alertdialog" aria-label="Sair do duelo?">
          <p>Se sair, as perguntas que faltam contam como erro.</p>
          <div className="ch-am-linha-btn">
            <button type="button" className="ch-btn" onClick={() => setSaindo(false)}>Continuar</button>
            <button type="button" className="ch-btn ch-btn-claro" onClick={onSair}>Sair</button>
          </div>
        </div>
      )}
      <div className={`ch-duelo-tempo${!jogo.lendo && seg <= 5 ? " acabando" : ""}`}>
        <span>Pergunta {atual + 1} de {total}</span>
        <b role="timer">{jogo.lendo ? "" : `${seg} s`}</b>
        <i aria-hidden="true"><u style={{ transform: `scaleX(${resta / limite})` }} /></i>
      </div>
      {avisoErro}
      <h2 className="ch-desafio-pergunta">{q.tipo === "lacuna" ? "Complete a palavra que falta" : "De onde é este versículo?"}</h2>
      <p className="ch-trecho">{q.trecho}</p>
      {!jogo.lendo ? (
        <div className="ch-opcoes">
          {q.opcoes.map((o, k) => <button key={o} type="button" onClick={() => responder(k)}>{o}</button>)}
        </div>
      ) : (
        <>
          <div className={`ch-feedback ${escolha === q.correta ? "certa" : "errada"}`} role="status">
            <b>{escolha === q.correta ? "Certo!" : escolha === null ? `O tempo acabou. Era: ${q.opcoes[q.correta]}` : `A resposta é: ${q.opcoes[q.correta]}`}</b>
            <blockquote>{q.texto}</blockquote>
            <small>{q.referencia}</small>
          </div>
          <div className="ch-rodape">
            <button type="button" className="ch-btn ch-btn-grande" onClick={proxima}>{atual + 1 >= total ? "Ver resultado" : "Próxima"}</button>
          </div>
        </>
      )}
    </div>
  );
}

function Frente({ eu, com, ativoDele }: { eu: DueloProps["eu"]; com: PessoaDuelo; ativoDele: boolean }) {
  return (
    <div className="ch-duelo-frente">
      <span><Avatar nome={eu.nome} foto={eu.foto} tamanho={84} /><small>Você</small></span>
      <b aria-hidden="true">×</b>
      <span className={ativoDele ? "" : "longe"}><Avatar nome={com.nome} foto={com.foto} tamanho={84} /><small>{com.nome}</small></span>
    </div>
  );
}

function PlacarAoVivo({ eu, com, meus, dele }: { eu: DueloProps["eu"]; com: PessoaDuelo; meus: (boolean | undefined)[]; dele: (boolean | undefined)[] }) {
  const lado = (nome: string, rotulo: string, foto: string | null | undefined, pontos: (boolean | undefined)[]) => (
    <div className="ch-duelo-lado" aria-label={`${rotulo}: ${pontos.filter(Boolean).length} acertos`}>
      <Avatar nome={nome} foto={foto} tamanho={32} />
      <span><small>{rotulo}</small><em aria-hidden="true">{pontos.map((p, i) => <i key={i} className={p === undefined ? "" : p ? "certa" : "errada"} />)}</em></span>
      <b>{pontos.filter(Boolean).length}</b>
    </div>
  );
  return <div className="ch-duelo-vivo">{lado(eu.nome, "Você", eu.foto, meus)}{lado(com.nome, com.nome, com.foto, dele)}</div>;
}
