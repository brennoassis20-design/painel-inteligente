"use client";

import { useEffect, useMemo, useState } from "react";
import type { LivroTexto, Posicao } from "@/lib/chama-acesa/biblia";
import type { PainelBiblia } from "@/lib/chama-acesa/armazem-biblia";
import { NOMES_COR, type CorDestaque } from "@/lib/chama-acesa/biblia-estudo";
import { agruparMarcados, contarPorCor, CORES_PALETA } from "@/lib/chama-acesa/biblia-marcas";
import type { AbrirOpcoes } from "./Biblia";

/** Aba Marcados: tudo o que a pessoa pintou com marca-texto, por cor e por livro. As marcações vêm do servidor (valem em qualquer aparelho). */
export function BibliaMarcados({ painel, carregarLivro, onAbrir }: { painel: PainelBiblia | null; carregarLivro: (sigla: string) => Promise<LivroTexto>; onAbrir: (p: Posicao, o?: AbrirOpcoes) => void }) {
  const [cor, setCor] = useState<CorDestaque | null>(null);
  const [livros, setLivros] = useState<Record<string, LivroTexto>>({});
  const destaques = painel?.estado.destaques;
  const grupos = useMemo(() => agruparMarcados(destaques ?? [], cor), [destaques, cor]);
  const contagem = useMemo(() => contarPorCor(destaques ?? []), [destaques]);
  const siglas = grupos.map((g) => g.sigla).join(",");

  useEffect(() => {
    let vivo = true;
    for (const s of siglas.split(",").filter(Boolean)) {
      carregarLivro(s).then((t) => vivo && setLivros((m) => (m[s] ? m : { ...m, [s]: t }))).catch(() => undefined);
    }
    return () => { vivo = false; };
  }, [siglas, carregarLivro]);

  if (!painel) return <p className="ch-suave">Abrindo…</p>;
  const total = painel.estado.destaques.length;
  const usadas = [...CORES_PALETA, ...(Object.keys(contagem).filter((c) => !(CORES_PALETA as readonly string[]).includes(c)) as CorDestaque[])];
  return (
    <div className="ch-marcados">
      {total === 0 ? (
        <article className="ch-card">
          <p>Você ainda não marcou nenhum versículo. Abra um capítulo, toque num versículo e escolha uma cor de marca-texto.</p>
        </article>
      ) : (
        <>
          <div className="ch-temas" role="group" aria-label="Filtrar por cor">
            <button type="button" className={!cor ? "on" : ""} aria-pressed={!cor} onClick={() => setCor(null)}>Todas · {total}</button>
            {usadas.filter((c) => contagem[c]).map((c) => (
              <button key={c} type="button" className={cor === c ? "on" : ""} aria-pressed={cor === c} onClick={() => setCor(cor === c ? null : c)}>
                <i className={`ch-bolinha cor-${c}`} aria-hidden="true" /> {NOMES_COR[c]} · {contagem[c]}
              </button>
            ))}
          </div>
          {grupos.map((g) => (
            <section key={g.sigla} aria-label={g.nome}>
              <h3 className="ch-livro-notas">{g.nome} <small>({g.trechos.reduce((n, t) => n + t.vFim - t.vIni + 1, 0)})</small></h3>
              <ul className="ch-notas">
                {g.trechos.map((t) => {
                  const vs = livros[t.sigla]?.capitulos[t.cap - 1];
                  const texto = vs ? vs.slice(t.vIni - 1, t.vFim).join(" ") : "";
                  return (
                    <li key={`${t.cap}-${t.vIni}-${t.cor}`}>
                      <button type="button" className={`ch-marcado cor-${t.cor}`} onClick={() => onAbrir({ sigla: t.sigla, cap: t.cap }, { versiculo: t.vIni })}>
                        <b>{t.nome} {t.cap}:{t.vIni === t.vFim ? t.vIni : `${t.vIni}–${t.vFim}`}</b>
                        {texto && <span>{texto}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {grupos.length === 0 && <p className="ch-suave">Nenhum versículo com essa cor.</p>}
        </>
      )}
    </div>
  );
}
