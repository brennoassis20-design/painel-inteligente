"use client";

import { useMemo, useState } from "react";
import type { Posicao } from "@/lib/chama-acesa/biblia";
import type { ArmazemBiblia, PainelBiblia } from "@/lib/chama-acesa/armazem-biblia";
import { agruparNotasPorLivro, filtrarNotas, referenciaDaNota, temasDasNotas, type AcaoBiblia } from "@/lib/chama-acesa/biblia-estudo";
import { AVISO_IA } from "@/lib/chama-acesa/biblia-ia";
import { ancoraDoEstudo, ehEstudo, estudoParaTexto, MAX_NOTAS_ESTUDO, TEMA_ESTUDO } from "@/lib/chama-acesa/biblia-notas-ia";
import type { AbrirOpcoes } from "./Biblia";

const dataCurta = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
};

/** Aba Notas: só as anotações da pessoa (busca, tema, data), seleção de várias para "Criar estudo com N notas" e os estudos salvos. */
export function BibliaEstudo({ painel, agir, biblia, onAbrir, toast }: { painel: PainelBiblia | null; agir: (a: AcaoBiblia) => Promise<boolean>; biblia: ArmazemBiblia; onAbrir: (p: Posicao, o?: AbrirOpcoes) => void; toast: (m: string) => void }) {
  const [busca, setBusca] = useState("");
  const [tema, setTema] = useState("");
  const [apagando, setApagando] = useState<string | null>(null);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState("");
  const [aberto, setAberto] = useState<string | null>(null);
  const todas = painel?.estado.notas;
  const filtradas = useMemo(() => filtrarNotas(todas ?? [], busca, tema), [todas, busca, tema]);
  const estudos = useMemo(() => filtradas.filter(ehEstudo).sort((a, b) => b.criado.localeCompare(a.criado)), [filtradas]);
  const grupos = useMemo(() => agruparNotasPorLivro(filtradas.filter((n) => !ehEstudo(n))), [filtradas]);
  const temas = useMemo(() => temasDasNotas((todas ?? []).filter((n) => !ehEstudo(n))), [todas]);
  if (!painel) return <div><p className="ch-suave">Abrindo…</p></div>;
  const total = painel.estado.notas.length;
  const totalNotas = painel.estado.notas.filter((n) => !ehEstudo(n)).length;
  const mostradas = filtradas.length;
  const ia = painel.ia;

  const alternar = (id: string) => setMarcadas((m) => (m.includes(id) ? m.filter((x) => x !== id) : m.length >= MAX_NOTAS_ESTUDO ? m : [...m, id]));
  const criarEstudo = async () => {
    setErro("");
    setGerando(true);
    try {
      const r = await biblia.estudo(marcadas);
      if (!r.ok) { setErro(r.mensagem); return; }
      const escolhidas = painel.estado.notas.filter((n) => marcadas.includes(n.id));
      const ancora = ancoraDoEstudo(escolhidas);
      if (!ancora) { setErro("Notas não encontradas."); return; }
      const ok = await agir({ tipo: "nota", ...ancora, texto: estudoParaTexto(r.estudo, escolhidas), tema: TEMA_ESTUDO });
      if (ok) { toast("Estudo criado. Ele fica aqui em Notas."); setMarcadas([]); }
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para criar o estudo agora. Tente de novo.");
    } finally {
      setGerando(false);
    }
  };

  return (
    <div className="ch-tela ch-notas-tela" style={marcadas.length ? { paddingBottom: 120 } : undefined}>
      {total === 0 ? (
        <article className="ch-card">
          <p>Você ainda não tem notas. Abra um capítulo, toque num versículo e escolha <b>Anotar</b>.</p>
        </article>
      ) : (
        <>
          <input className="ch-biblia-busca" type="search" inputMode="search" placeholder="Buscar nas notas (texto, tema ou livro)" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar nas notas" />
          {temas.length > 0 && (
            <div className="ch-temas" role="group" aria-label="Filtrar por tema ou sermão">
              <button type="button" className={!tema ? "on" : ""} aria-pressed={!tema} onClick={() => setTema("")}>Todos</button>
              {temas.map((t) => (
                <button key={t} type="button" className={tema === t ? "on" : ""} aria-pressed={tema === t} onClick={() => setTema(tema === t ? "" : t)}>{t}</button>
              ))}
            </div>
          )}
          <p className="ch-suave" role="status" style={{ margin: 0 }}>{mostradas === total ? `${totalNotas} ${totalNotas === 1 ? "nota" : "notas"}${estudos.length ? ` · ${estudos.length} ${estudos.length === 1 ? "estudo" : "estudos"}` : ""}` : `${mostradas} de ${total} resultados`}{totalNotas > 0 ? " · marque as notas para criar um estudo" : ""}</p>

          {estudos.length > 0 && (
            <section aria-label="Estudos">
              <h3 className="ch-livro-notas">Estudos <small>({estudos.length})</small></h3>
              <ul className="ch-notas">
                {estudos.map((n) => {
                  const aberta = aberto === n.id;
                  return (
                    <li key={n.id} className="ch-nota-cartao ch-estudo">
                      <span className="ch-tag">Estudo · {dataCurta(n.criado)}</span>
                      <p className={aberta ? "" : "ch-corta"}>{n.texto}</p>
                      <div className="ch-nota-acoes">
                        <button type="button" className="ch-link" onClick={() => setAberto(aberta ? null : n.id)}>{aberta ? "Recolher" : "Ler o estudo"}</button>
                        {apagando === n.id ? (
                          <>
                            <button type="button" className="ch-link perigo" onClick={async () => { await agir({ tipo: "apagarNota", id: n.id }); setApagando(null); }}>Apagar mesmo</button>
                            <button type="button" className="ch-link" onClick={() => setApagando(null)}>Cancelar</button>
                          </>
                        ) : (
                          <button type="button" className="ch-link perigo" onClick={() => setApagando(n.id)}>Apagar</button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {grupos.map((g) => (
            <section key={g.sigla} aria-label={g.nome}>
              <h3 className="ch-livro-notas">{g.nome} <small>({g.notas.length})</small></h3>
              <ul className="ch-notas">
                {g.notas.map((n) => {
                  const on = marcadas.includes(n.id);
                  return (
                    <li key={n.id} className={`ch-nota-cartao${on ? " marcada" : ""}`}>
                      <div className="ch-nota-topo">
                        <label className="ch-nota-check">
                          <input type="checkbox" checked={on} onChange={() => alternar(n.id)} aria-label={`Escolher a nota de ${referenciaDaNota(n)} para o estudo`} />
                        </label>
                        <button type="button" className="ch-ref-btn" onClick={() => onAbrir({ sigla: n.sigla, cap: n.cap }, { versiculo: n.vIni })}>{referenciaDaNota(n)} ›</button>
                        <small className="ch-data">{dataCurta(n.atualizado || n.criado)}</small>
                      </div>
                      {n.tema && <span className="ch-tag">{n.tema}</span>}
                      <p>{n.texto}</p>
                      <div className="ch-nota-acoes">
                        <button type="button" className="ch-link" onClick={() => onAbrir({ sigla: n.sigla, cap: n.cap }, { versiculo: n.vIni })}>Abrir e editar</button>
                        {apagando === n.id ? (
                          <>
                            <button type="button" className="ch-link perigo" onClick={async () => { await agir({ tipo: "apagarNota", id: n.id }); setApagando(null); setMarcadas((m) => m.filter((x) => x !== n.id)); }}>Apagar mesmo</button>
                            <button type="button" className="ch-link" onClick={() => setApagando(null)}>Cancelar</button>
                          </>
                        ) : (
                          <button type="button" className="ch-link perigo" onClick={() => setApagando(n.id)}>Apagar</button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {mostradas === 0 && <p className="ch-suave">Nada com essa busca.</p>}
        </>
      )}
      {totalNotas > 0 && marcadas.length === 0 && (
        <p className="ch-nota">A IA junta suas anotações em um estudo curto: tema, versículos, perguntas para pensar e uma oração. Marque as notas acima para começar.</p>
      )}
      {marcadas.length > 0 && (
        <div className="ch-estudo-barra" role="region" aria-label="Criar estudo">
          {erro && <p className="ch-nota" role="alert" style={{ margin: 0 }}>{erro}</p>}
          <button type="button" className="ch-btn" disabled={gerando || !ia.disponivel || ia.restantes <= 0} onClick={() => void criarEstudo()}>
            {gerando ? "Criando o estudo… alguns segundos" : `Criar estudo com ${marcadas.length} ${marcadas.length === 1 ? "nota" : "notas"}`}
          </button>
          <div className="ch-estudo-sub">
            <small className="ch-suave">{!ia.disponivel ? "A IA ainda não está ligada neste app." : ia.restantes <= 0 ? "Você usou o limite de IA de hoje. Volte amanhã." : `Restam ${ia.restantes} usos de IA hoje (junto com as explicações).`}</small>
            <button type="button" className="ch-link" onClick={() => setMarcadas([])}>Limpar</button>
          </div>
        </div>
      )}
      <p className="ch-aviso-ia">Contexto do capítulo e explicação de versículos ficam no leitor. {AVISO_IA}</p>
    </div>
  );
}
