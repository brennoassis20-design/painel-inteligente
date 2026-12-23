"use client";

// Ofensiva com amigos (tela Hoje): cópia da Friend Streak do Duolingo. Até 5 amigos; cada dupla soma +1 dia quando os
// dois fazem o devocional no mesmo dia. Marcos (7, 14, 30...) dão talentos aos dois (o servidor paga; aqui só mostra e celebra).
import { useCallback, useEffect, useMemo, useState } from "react";
import type { AmigoChama } from "@/lib/chama-acesa/extras";
import { MAX_OFENSIVAS, PREMIO_MARCO_AMIGOS, type ArmazemOfensivas, type CartaoOfensiva, type PainelOfensivas } from "@/lib/chama-acesa/ofensiva-amigos";
import { Avatar } from "./Avatar";
import "./amigos.css";
import "./ofensiva-amigos.css";

const erroTxt = (e: unknown) => (e instanceof Error ? e.message : "Não deu certo. Tente de novo.");
const plural = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;
const CHAVE_FESTA = "chama-ofensiva-marco-";

/** Marco já celebrado nesta ofensiva (guardado no aparelho; o prêmio em si é do servidor). */
function marcoVisto(id: string): number {
  try { return Number(localStorage.getItem(CHAVE_FESTA + id)) || 0; } catch { return 0; }
}
function guardarMarcoVisto(id: string, m: number) {
  try { localStorage.setItem(CHAVE_FESTA + id, String(m)); } catch { /* sem armazenamento: celebra de novo, sem problema */ }
}

export function OfensivaAmigos({ ofensivas, amigos, vez, onComunidade, onTalentos }: {
  ofensivas: ArmazemOfensivas;
  /** Amigos que podem ser chamados (aceitos + convidados), já com código. */
  amigos?: AmigoChama[];
  /** Muda quando o dia é concluído (recarrega o status). */
  vez: number;
  onComunidade: () => void;
  /** Recarregar o saldo depois de um marco (os talentos entram no servidor). */
  onTalentos?: () => void;
}) {
  const [p, setP] = useState<PainelOfensivas | null>(null);
  const [escolher, setEscolher] = useState(false);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [festa, setFesta] = useState<CartaoOfensiva | null>(null);
  const [encerrar, setEncerrar] = useState<CartaoOfensiva | null>(null);

  // Chegou o painel: guarda e, se há marco novo (maior que o último celebrado neste aparelho), abre a festa uma vez.
  const receber = useCallback((np: PainelOfensivas) => {
    setP(np);
    const novo = np.ofensivas.find((o) => o.ultimoMarco > 0 && o.ultimoMarco > marcoVisto(o.id));
    if (novo) { setFesta((f) => f ?? novo); onTalentos?.(); }
  }, [onTalentos]);
  const recarregar = useCallback(() => ofensivas.painel().then(receber).catch(() => undefined), [ofensivas, receber]);
  useEffect(() => { void recarregar(); }, [recarregar, vez]);

  const fecharFesta = () => { if (festa) guardarMarcoVisto(festa.id, festa.ultimoMarco); setFesta(null); };

  const ocupados = useMemo(() => new Set([...(p?.ofensivas ?? []), ...(p?.enviados ?? []), ...(p?.recebidos ?? [])].map((x) => x.com.codigo)), [p]);
  const livres = useMemo(() => (amigos ?? []).filter((a) => !a.semNome && !ocupados.has(a.codigo)), [amigos, ocupados]);

  const agir = async (fn: () => Promise<PainelOfensivas>, ok?: string) => {
    setOcupado(true);
    setErro("");
    try {
      receber(await fn());
      if (ok) { setMsg(ok); window.setTimeout(() => setMsg(""), 4000); }
      return true;
    } catch (e) { setErro(erroTxt(e)); return false; } finally { setOcupado(false); }
  };

  if (!p) return null;
  const vazio = !p.ofensivas.length && !p.recebidos.length && !p.enviados.length;

  return (
    <section className="ch-cartao ch-ofa" aria-label="Ofensiva com amigos">
      <div className="ch-ofa-cab">
        <span className="ch-etiqueta">🔥 Ofensiva com amigos</span>
        {vazio && <p className="ch-suave">Chame até {MAX_OFENSIVAS} amigos. Cada dia que os dois fazem o devocional, a ofensiva de vocês cresce. Em 7 dias, cada um ganha {PREMIO_MARCO_AMIGOS[7]} talentos.</p>}
      </div>

      {p.recebidos.length > 0 && (
        <ul className="ch-ofa-lista" aria-label="Convites recebidos">
          {p.recebidos.map((c) => (
            <li key={c.id} className="ch-am-pessoa">
              <Avatar nome={c.com.nome} foto={c.com.foto} tamanho={40} />
              <span className="ch-am-nome"><b>{c.com.nome}</b><small>Quer começar uma ofensiva com você</small></span>
              <button type="button" className="ch-am-btn" disabled={ocupado} onClick={() => void agir(() => ofensivas.responder(c.id, true), `Ofensiva com ${c.com.nome} começou! Façam o devocional hoje.`)}>Aceitar</button>
              <button type="button" className="ch-link" disabled={ocupado} onClick={() => void agir(() => ofensivas.responder(c.id, false))}>Recusar</button>
            </li>
          ))}
        </ul>
      )}

      {p.ofensivas.length > 0 && (
        <ul className="ch-ofa-lista">
          {p.ofensivas.map((o) => (
            <li key={o.id} className="ch-ofa-cartao">
              <div className="ch-ofa-topo">
                <Avatar nome={o.com.nome} foto={o.com.foto} tamanho={44} />
                <span className="ch-am-nome">
                  <b>Você + {o.com.nome}</b>
                  <small>{o.contouHoje ? "🔥 Os dois fizeram hoje" : o.dias > 0 ? `Façam hoje para chegar a ${plural(o.dias + 1)}` : o.recorde > 0 ? `Recomecem hoje (recorde: ${plural(o.recorde)})` : "Façam o devocional hoje para começar"}</small>
                </span>
                <span className={`ch-ofa-dias${o.dias === 0 ? " apagada" : ""}`} aria-label={`${plural(o.dias)} de ofensiva`}>
                  <span className="e" aria-hidden>🔥</span><b>{o.dias}</b><small>{o.dias === 1 ? "dia" : "dias"}</small>
                </span>
              </div>
              <div className="ch-ofa-hoje">
                <span className={`ch-ofa-chip${o.euFiz ? " ok" : ""}`}>{o.euFiz ? "Você fez ✓" : "Falta você"}</span>
                <span className={`ch-ofa-chip${o.outroFez ? " ok" : ""}`}>{o.outroFez ? `${o.com.nome} fez ✓` : `Falta ${o.com.nome}`}</span>
              </div>
              {o.proximo && (
                <div className="ch-ofa-marco">
                  <small>Próximo marco: {o.proximo.marco} dias · +{o.proximo.premio} talentos para cada um</small>
                  <div className="ch-ofa-trilho" role="progressbar" aria-valuemin={o.proximo.anterior} aria-valuemax={o.proximo.marco} aria-valuenow={o.dias}><i style={{ transform: `scaleX(${o.proximo.progresso})` }} /></div>
                </div>
              )}
              <div className="ch-ofa-acoes">
                <button type="button" className="ch-link" onClick={() => setEncerrar(o)}>Encerrar</button>
                {!o.outroFez && o.podeLembrar && <button type="button" className="ch-am-btn" disabled={ocupado} onClick={() => void agir(() => ofensivas.lembrar(o.id), `Lembramos ${o.com.nome}.`)}>Lembrar</button>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {p.enviados.length > 0 && (
        <ul className="ch-ofa-lista" aria-label="Convites enviados">
          {p.enviados.map((c) => (
            <li key={c.id} className="ch-am-pessoa">
              <Avatar nome={c.com.nome} foto={c.com.foto} tamanho={40} />
              <span className="ch-am-nome"><b>{c.com.nome}</b><small>⏳ Esperando aceitar</small></span>
              <button type="button" className="ch-link" disabled={ocupado} onClick={() => void agir(() => ofensivas.encerrar(c.id))}>Cancelar</button>
            </li>
          ))}
        </ul>
      )}

      {escolher && (
        livres.length ? (
          <ul className="ch-ofa-lista" aria-label="Escolha um amigo">
            {livres.map((a) => (
              <li key={a.codigo} className="ch-am-pessoa">
                <Avatar nome={a.nome} foto={a.foto ?? null} tamanho={40} />
                <span className="ch-am-nome"><b>{a.nome}</b><small>🔥 {plural(a.chama)} de chama</small></span>
                <button type="button" className="ch-am-btn" disabled={ocupado} onClick={() => void agir(() => ofensivas.convidar(a.codigo), `Convite enviado para ${a.nome}. Avisamos no celular.`).then((ok) => ok && setEscolher(false))}>Chamar</button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ch-nota">Nenhum amigo livre para chamar. <button type="button" className="ch-link" onClick={onComunidade}>Adicionar amigos</button></p>
        )
      )}

      {erro && <p role="alert" className="ch-nota">{erro}</p>}
      {msg && <p role="status" className="ch-suave">{msg}</p>}

      {!escolher && p.vagas > 0 && (
        <button type="button" className={`ch-btn${vazio ? "" : " ch-btn-claro"}`} onClick={() => { setErro(""); setEscolher(true); }}>{vazio ? "Chamar um amigo" : `Chamar outro amigo (${p.vagas} ${p.vagas === 1 ? "vaga" : "vagas"})`}</button>
      )}
      {escolher && <button type="button" className="ch-link" onClick={() => setEscolher(false)}>Fechar</button>}

      {encerrar && (
        <div className="ch-ofa-festa" role="dialog" aria-modal="true" aria-label="Encerrar ofensiva">
          <div className="ch-ofa-festa-caixa">
            <p><b>Encerrar a ofensiva com {encerrar.com.nome}?</b></p>
            <p className="ch-suave">{encerrar.dias > 0 ? `Vocês estão com ${plural(encerrar.dias)} juntos. ` : ""}Isso não dá para desfazer.</p>
            <button type="button" className="ch-btn" disabled={ocupado} onClick={() => { const id = encerrar.id; setEncerrar(null); void agir(() => ofensivas.encerrar(id)); }}>Encerrar</button>
            <button type="button" className="ch-link" onClick={() => setEncerrar(null)}>Voltar</button>
          </div>
        </div>
      )}

      {festa && (
        <div className="ch-ofa-festa" role="dialog" aria-modal="true" aria-label="Marco da ofensiva">
          <div className="ch-ofa-festa-caixa">
            <span className="e" aria-hidden>🎉</span>
            <span className="ch-ofa-festa-n">{festa.ultimoMarco}</span>
            <p><b>{festa.ultimoMarco} dias de ofensiva com {festa.com.nome}!</b></p>
            <p className="ch-suave">Vocês fizeram o devocional juntos {festa.ultimoMarco} dias seguidos. Cada um ganhou {PREMIO_MARCO_AMIGOS[festa.ultimoMarco] ?? 0} talentos.</p>
            <button type="button" className="ch-btn" onClick={fecharFesta}>Amém! 🙏</button>
          </div>
        </div>
      )}
    </section>
  );
}
