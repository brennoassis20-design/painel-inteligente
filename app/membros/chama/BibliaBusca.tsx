"use client";

import { useEffect, useMemo, useState } from "react";
import type { LivroIndice, LivroTexto, Posicao } from "@/lib/chama-acesa/biblia";
import { buscarPalavra, interpretarBusca, type ResultadoPalavra } from "@/lib/chama-acesa/biblia-busca";
import type { AbrirOpcoes } from "./Biblia";
import { IconeBusca, IconeSeta } from "./Icones";

interface Props {
  indice: LivroIndice[];
  /** Carrega (e guarda) o texto de um livro. */
  carregarLivro: (sigla: string) => Promise<LivroTexto>;
  onAbrirLivro: (l: LivroIndice) => void;
  onAbrirCap: (p: Posicao, o?: AbrirOpcoes) => void;
  /** Avisa a tela quando há busca em andamento (para esconder o resto da página). */
  onAtiva: (ativa: boolean) => void;
}

/** Campo de busca sempre visível no topo da Bíblia: livro, capítulo ("jo 3", "sl 23:1") ou palavra nos versículos. */
export function BibliaBusca({ indice, carregarLivro, onAbrirLivro, onAbrirCap, onAtiva }: Props) {
  const [q, setQ] = useState("");
  const [palavraAberta, setPalavraAberta] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [falha, setFalha] = useState("");
  const [resultado, setResultado] = useState<{ termo: string; r: ResultadoPalavra } | null>(null);
  const [todos, setTodos] = useState<LivroTexto[] | null>(null);

  const r = useMemo(() => interpretarBusca(indice, q), [indice, q]);
  const textos = useMemo(() => (todos ? todos.map((t, i) => ({ sigla: indice[i].sigla, nome: indice[i].nome, capitulos: t.capitulos })) : null), [todos, indice]);
  // Com a Bíblia já carregada (depois da primeira busca por palavra) o número de resultados aparece direto no link.
  const contagem = useMemo(() => (textos && r.palavra ? buscarPalavra(textos, r.palavra, 0).total : null), [textos, r.palavra]);
  const ativa = q.trim().length > 0;
  useEffect(() => onAtiva(ativa), [ativa, onAtiva]);

  const buscarNosVersiculos = async (termo: string) => {
    setPalavraAberta(termo);
    setFalha("");
    let livros = todos;
    if (!livros) {
      setCarregando(true);
      try {
        livros = await Promise.all(indice.map((l) => carregarLivro(l.sigla)));
        setTodos(livros);
      } catch {
        setFalha("Não deu para carregar o texto da Bíblia agora. Confira a conexão e tente de novo.");
        setCarregando(false);
        return;
      }
      setCarregando(false);
    }
    setResultado({ termo, r: buscarPalavra(livros.map((t, i) => ({ sigla: indice[i].sigla, nome: indice[i].nome, capitulos: t.capitulos })), termo, 100) });
  };

  const limpar = () => { setQ(""); setPalavraAberta(null); setResultado(null); setFalha(""); };
  const emPalavra = ativa && palavraAberta !== null && palavraAberta === r.palavra;

  return (
    <div className="ch-busca">
      <label className="ch-busca-campo">
        <IconeBusca tam={20} />
        <input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          placeholder="Livro, capítulo ou palavra"
          aria-label="Buscar na Bíblia: livro, capítulo ou palavra"
          value={q}
          onChange={(e) => { setQ(e.target.value); setPalavraAberta(null); setResultado(null); }}
        />
        {ativa && <button type="button" className="ch-busca-x" aria-label="Limpar a busca" onClick={limpar}>×</button>}
      </label>
      {ativa && !emPalavra && (
        <div className="ch-busca-res" role="region" aria-label="Resultados da busca">
          {r.capitulos.length > 0 && (
            <>
              <h2>Capítulo</h2>
              {r.capitulos.map((c) => (
                <button key={`${c.sigla}-${c.cap}`} type="button" className="ch-busca-item" onClick={() => onAbrirCap({ sigla: c.sigla, cap: c.cap }, c.versiculo ? { versiculo: c.versiculo } : {})}>
                  <span><b>{c.nome} {c.cap}{c.versiculo ? `:${c.versiculo}` : ""}</b><small>Abrir o capítulo{c.versiculo ? ` no versículo ${c.versiculo}` : ""}</small></span>
                  <IconeSeta tam={18} />
                </button>
              ))}
            </>
          )}
          {r.livros.length > 0 && (
            <>
              <h2>Livros</h2>
              {r.livros.slice(0, 8).map((l) => (
                <button key={l.sigla} type="button" className="ch-busca-item" onClick={() => onAbrirLivro(l)}>
                  <span><b>{l.nome}</b><small>{l.capitulos} {l.capitulos === 1 ? "capítulo" : "capítulos"} · {l.testamento === "at" ? "Antigo" : "Novo"} Testamento</small></span>
                  <IconeSeta tam={18} />
                </button>
              ))}
            </>
          )}
          {r.palavra && (
            <button type="button" className="ch-busca-palavra" onClick={() => void buscarNosVersiculos(r.palavra)}>
              <IconeBusca tam={18} /> {contagem === 0 ? `Nenhum versículo com “${r.palavra}”` : contagem !== null ? `Ver ${contagem} ${contagem === 1 ? "resultado" : "resultados"} de “${r.palavra}” nos versículos` : `Buscar “${r.palavra}” nos versículos`}
            </button>
          )}
          {r.capitulos.length === 0 && r.livros.length === 0 && !r.palavra && <p className="ch-suave">Nada encontrado. Tente “jo 3”, “sl 23” ou uma palavra do versículo.</p>}
        </div>
      )}
      {emPalavra && (
        <div className="ch-busca-res" role="region" aria-label="Resultados nos versículos">
          <button type="button" className="ch-link voltar" onClick={() => { setPalavraAberta(null); setResultado(null); }}>‹ Voltar aos resultados</button>
          {carregando && <p className="ch-suave" role="status">Procurando em toda a Bíblia…</p>}
          {falha && <div className="ch-nota" role="alert">{falha} <button type="button" className="ch-link" onClick={() => void buscarNosVersiculos(r.palavra)}>Tentar de novo</button></div>}
          {resultado && resultado.termo === palavraAberta && (
            <>
              <p className="ch-suave" role="status" style={{ margin: 0 }}>
                {resultado.r.total === 0 ? `Nenhum versículo com “${resultado.termo}”.` : `${resultado.r.total} ${resultado.r.total === 1 ? "resultado" : "resultados"} para “${resultado.termo}”${resultado.r.total > resultado.r.itens.length ? ` (mostrando os ${resultado.r.itens.length} primeiros)` : ""}`}
              </p>
              {resultado.r.itens.map((a) => (
                <button key={`${a.sigla}-${a.cap}-${a.v}`} type="button" className="ch-busca-vers" onClick={() => onAbrirCap({ sigla: a.sigla, cap: a.cap }, { versiculo: a.v })}>
                  <b>{a.nome} {a.cap}:{a.v}</b>
                  <span>{a.texto}</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
