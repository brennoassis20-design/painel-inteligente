"use client";

// "Mais com seus talentos": Dia do Senhor, Hora da vigília, Voto de 7 dias e Brasa de irmão (extras.ts).
import { useEffect, useState } from "react";
import type { RespostaAcao } from "@/lib/chama-acesa/armazem";
import { DIAS_DO_VOTO, amigosQuePrecisam, escudoAtivo, filtrarAmigos, MAX_BRASAS_AMIGO, podeDarBrasa, rodadasComXpRestantes, segundosDeVigilia, type AmigoChama } from "@/lib/chama-acesa/extras";
import type { Acao, Estado } from "@/lib/chama-acesa/regras";
import { PRECO } from "@/lib/chama-acesa/talentos";

export interface PropsExtras {
  estado: Estado;
  hoje: string;
  agir: (a: Acao) => Promise<RespostaAcao | null>;
  toast: (t: string) => void;
  /** Amigos para a brasa: aceitos + convidados (vem do servidor; vazio na bancada). */
  amigos?: AmigoChama[];
  /** Leva ao Desafio da Palavra (chamada da vigília). */
  onPraticar?: () => void;
}

const dataBr = (d: string) => d.split("-").reverse().slice(0, 2).join("/");

/** Faixa da Hora da vigília: contagem regressiva do XP em dobro. Some quando acaba. */
export function FaixaVigilia({ estado, onPraticar }: { estado: Estado; onPraticar?: () => void }) {
  const [agora, setAgora] = useState(() => Date.now());
  const ate = estado.extras?.vigiliaAte ?? null;
  useEffect(() => {
    if (!ate || Date.now() >= ate) return;
    const t = window.setInterval(() => setAgora(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, [ate]);
  const s = segundosDeVigilia(estado.extras ?? {}, agora);
  if (s <= 0) return null;
  return (
    <div className="ch-card" style={{ borderColor: "var(--ch-btn-bg)" }}>
      <h2>Hora da vigília</h2>
      <p><b>XP em dobro</b> <span className="ch-suave">· mais {Math.ceil(s / 60)} min</span></p>
      <p className="ch-suave">&ldquo;Não pudestes vigiar comigo uma hora?&rdquo; (Mt 26:40).{estado.chama > 0 ? " Aproveite o fogo aceso." : ""}</p>
      {onPraticar && <button type="button" className="ch-btn ch-btn-claro" onClick={onPraticar}>Fazer o Desafio da Palavra</button>}
    </div>
  );
}

/**
 * Poção de XP (19/12): 15 min de XP em dobro por talentos, 1 por dia. Aparece quando ainda há XP para dobrar
 * (dia por fazer ou rodadas do Desafio com XP). Sem talentos suficientes, mostra quanto falta: é o que faz juntar.
 */
export function PocaoCard({ estado, hoje, agir, toast, feitoHoje, compacto = false }: { estado: Estado; hoje: string; agir: (a: Acao) => Promise<RespostaAcao | null>; toast: (t: string) => void; feitoHoje: boolean; compacto?: boolean }) {
  const [ocupado, setOcupado] = useState(false);
  const [agora] = useState(() => Date.now());
  const ex = estado.extras ?? {};
  if (segundosDeVigilia(ex, agora) > 0 || ex.pocaoDia === hoje) return null;
  const rodadas = rodadasComXpRestantes(ex, hoje);
  if (feitoHoje && rodadas === 0) return null;
  const talentos = estado.talentos ?? 0;
  const falta = PRECO.pocao - talentos;
  const tomar = async () => {
    if (ocupado) return;
    setOcupado(true);
    try {
      if (await agir({ tipo: "comprarPocao" })) toast("Poção tomada: XP em dobro por 15 minutos!");
    } finally {
      setOcupado(false);
    }
  };
  const para = feitoHoje ? `nas ${rodadas === 1 ? "última rodada" : `${rodadas} rodadas`} do Desafio de hoje` : "no dia de hoje e no Desafio";
  return (
    <div className={`ch-card ch-pocao${compacto ? " compacto" : ""}`}>
      <div className="ch-pocao-linha">
        <span className="ch-pocao-frasco" aria-hidden="true">🧪</span>
        <div>
          <b>Poção de XP</b>
          <small className="ch-suave">XP em dobro por 15 minutos {para}.</small>
        </div>
      </div>
      {falta > 0 ? (
        <p className="ch-nota" style={{ margin: 0 }}>Custa {PRECO.pocao} talentos. Faltam <b>{falta}</b>: faça o dia e abra os baús para juntar.</p>
      ) : (
        <button type="button" className="ch-btn" disabled={ocupado} onClick={() => void tomar()}>Tomar por {PRECO.pocao} talentos</button>
      )}
    </div>
  );
}

function Item({ titulo, ref_, texto, children }: { titulo: string; ref_: string; texto: string; children: React.ReactNode }) {
  return (
    <div style={{ borderTop: "1px solid var(--ch-linha)", paddingTop: 14, marginTop: 14, display: "grid", gap: 8 }}>
      <h3 style={{ margin: 0, fontSize: 17 }}>{titulo} <small className="ch-suave">({ref_})</small></h3>
      <p className="ch-suave" style={{ margin: 0 }}>{texto}</p>
      {children}
    </div>
  );
}

export function ExtrasCard({ estado, hoje, agir, toast, amigos = [], onPraticar }: PropsExtras) {
  const talentos = estado.talentos ?? 0;
  const ex = estado.extras ?? {};
  const voto = ex.voto ?? null;
  const [ocupado, setOcupado] = useState(false);
  const [confirmarVoto, setConfirmarVoto] = useState(false);
  const executar = async (a: Acao, ok: string) => {
    if (ocupado) return;
    setOcupado(true);
    try {
      if (await agir(a)) toast(ok);
    } finally {
      setOcupado(false);
    }
  };
  const escudo = escudoAtivo(estado, hoje);
  const motivoBrasa = podeDarBrasa(estado, hoje);
  const diasDoVoto = voto ? Math.min(DIAS_DO_VOTO, Math.max(0, estado.chama - voto.chamaInicio)) : 0;

  return (
    <>
      <FaixaVigilia estado={estado} onPraticar={onPraticar} />
      {(estado.avisos.includes("voto_cumprido") || estado.avisos.includes("voto_quebrado")) && (
        <div className="ch-card" role="status">
          {estado.avisos.includes("voto_cumprido") && <p><b>Voto cumprido!</b> Você guardou a palavra e recebeu {PRECO.voto * 2} talentos.</p>}
          {estado.avisos.includes("voto_quebrado") && <p><b>O voto se quebrou.</b> A chama apagou e os {PRECO.voto} talentos separados se perderam. Comece outro quando quiser.</p>}
          <button type="button" className="ch-btn ch-btn-claro" onClick={() => void agir({ tipo: "limparAvisos" })}>Entendi</button>
        </div>
      )}
      <div className="ch-card">
        <h2>Mais com seus talentos</h2>
        <p className="ch-suave">Você tem <b>{talentos}</b> talentos.</p>

        <Item titulo="Dia do Senhor" ref_="Êx 20:8" texto="Vai ao culto e não abre o app? O domingo fica guardado.">
          {escudo ? (
            <p><b>Escudo guardado para o domingo {dataBr(ex.escudoDomingo as string)}.</b> Ele cobre o dia sem gastar brasa.</p>
          ) : (
            <button type="button" className="ch-btn ch-btn-claro" disabled={ocupado || talentos < PRECO.escudoDomingo} onClick={() => void executar({ tipo: "comprarEscudo" }, "Escudo guardado para o domingo.")}>
              Guardar o domingo por {PRECO.escudoDomingo} talentos
            </button>
          )}
        </Item>

        <Item titulo="Voto de 7 dias" ref_="Sl 116:14" texto={`Separe ${PRECO.voto} talentos e prometa 7 dias seguidos. Cumpriu, recebe ${PRECO.voto * 2}. Se a chama apagar, os talentos separados se perdem (brasa guardada não quebra o voto).`}>
          {voto ? (
            <p><b>Voto em andamento: {diasDoVoto} de {DIAS_DO_VOTO} dias.</b> Desde {dataBr(voto.inicio)}.</p>
          ) : confirmarVoto ? (
            <div style={{ display: "grid", gap: 8 }}>
              <p style={{ margin: 0 }}><b>Separar {PRECO.voto} dos seus {talentos} talentos?</b> Você recebe {PRECO.voto * 2} quando completar os 7 dias.</p>
              <button type="button" className="ch-btn" disabled={ocupado} onClick={() => { setConfirmarVoto(false); void executar({ tipo: "fazerVoto" }, "Voto feito. Agora é guardar a palavra."); }}>
                Sim, fazer o voto
              </button>
              <button type="button" className="ch-link" onClick={() => setConfirmarVoto(false)}>Agora não</button>
            </div>
          ) : (
            <button type="button" className="ch-btn ch-btn-claro" disabled={ocupado || talentos < PRECO.voto} onClick={() => setConfirmarVoto(true)}>
              Fazer o voto por {PRECO.voto} talentos
            </button>
          )}
        </Item>

        <Item titulo="Brasa de irmão" ref_="Gl 6:2" texto="Leve as cargas uns dos outros: dê uma das suas brasas guardadas a um amigo. Uma por semana.">
          <BrasaDeIrmao amigos={amigos} motivo={motivoBrasa} ocupado={ocupado} suasBrasas={estado.brasas} dar={(a) => executar({ tipo: "darBrasa", para: a.codigo }, `Brasa enviada para ${a.nome}.`)} />
        </Item>
      </div>
    </>
  );
}

const VISIVEIS = 5;

/**
 * Brasa de irmão (21/12): só aparecem os amigos que ainda cabem brasa (quem tem menos e não acendeu hoje primeiro),
 * busca pelo nome, e a pessoa escolhe e confirma para quem vai. Antes: lista de convidados com "Amigo" repetido.
 */
function BrasaDeIrmao({ amigos, motivo, ocupado, suasBrasas, dar }: { amigos: AmigoChama[]; motivo: string | null; ocupado: boolean; suasBrasas: number; dar: (a: AmigoChama) => Promise<unknown> }) {
  const [q, setQ] = useState("");
  const [todos, setTodos] = useState(false);
  const [escolhido, setEscolhido] = useState<AmigoChama | null>(null);
  if (motivo) return <p className="ch-suave" style={{ margin: 0 }}>{motivo}</p>;
  if (amigos.length === 0) return <p className="ch-suave">Você ainda não tem amigos por aqui. Adicione um irmão na Comunidade e, quando ele aceitar, poderá presenteá-lo.</p>;
  const precisam = amigosQuePrecisam(amigos);
  if (precisam.length === 0) return <p className="ch-suave" style={{ margin: 0 }}>Todos os seus amigos estão com as brasas cheias. Volte quando alguém precisar.</p>;

  if (escolhido) {
    return (
      <div style={{ display: "grid", gap: 8 }}>
        <p style={{ margin: 0 }}><b>Dar 1 das suas {suasBrasas} {suasBrasas === 1 ? "brasa" : "brasas"} para {escolhido.nome}?</b> <span className="ch-suave">Ele fica com {escolhido.brasas + 1}. Você só pode dar uma por semana.</span></p>
        <button type="button" className="ch-btn" disabled={ocupado} onClick={() => { const a = escolhido; setEscolhido(null); setQ(""); void dar(a); }}>
          Sim, dar a brasa para {escolhido.nome}
        </button>
        <button type="button" className="ch-link" onClick={() => setEscolhido(null)}>Escolher outro amigo</button>
      </div>
    );
  }

  const achados = filtrarAmigos(precisam, q);
  const lista = q.trim() || todos ? achados : achados.slice(0, VISIVEIS);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <p className="ch-suave" style={{ margin: 0 }}>{precisam.length === 1 ? "1 amigo precisa de brasa:" : `${precisam.length} amigos precisam de brasa:`}</p>
      {precisam.length > 3 && (
        <div className="ch-busca-irmao" role="search">
          <input type="text" placeholder="Digite o nome do amigo" aria-label="Buscar amigo para dar a brasa" value={q} maxLength={40} autoCorrect="off" onChange={(e) => setQ(e.target.value)} />
        </div>
      )}
      {lista.length === 0 ? (
        <p className="ch-suave" style={{ margin: 0 }}>Nenhum amigo com esse nome precisa de brasa agora.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
          {lista.map((a) => (
            <li key={a.codigo} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {a.foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.foto} alt="" width={40} height={40} style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover", flex: "none" }} />
              ) : (
                <span aria-hidden style={{ width: 40, height: 40, borderRadius: "50%", flex: "none", display: "grid", placeItems: "center", background: "var(--ch-sel)", fontWeight: 800 }}>{a.nome.slice(0, 1).toUpperCase()}</span>
              )}
              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.nome}</b>
                <small className="ch-suave">
                  chama de {a.chama} {a.chama === 1 ? "dia" : "dias"} · {a.brasas === 0 ? "sem brasa" : `${a.brasas} de ${MAX_BRASAS_AMIGO} brasas`}{a.acendeuHoje ? "" : " · não acendeu hoje"}
                </small>
              </span>
              <button type="button" className="ch-btn ch-btn-claro" style={{ width: "auto", minHeight: 44, fontSize: 15, flex: "none" }} disabled={ocupado} onClick={() => setEscolhido(a)}>
                Dar brasa
              </button>
            </li>
          ))}
        </ul>
      )}
      {!q.trim() && !todos && achados.length > VISIVEIS && (
        <button type="button" className="ch-link" onClick={() => setTodos(true)}>Ver todos os {achados.length}</button>
      )}
    </div>
  );
}
