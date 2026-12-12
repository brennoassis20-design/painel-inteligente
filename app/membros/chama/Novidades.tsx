"use client";

// Lista de novidades dentro do painel do sininho. Os itens não vistos (no momento em que o painel abriu) ficam destacados.
import type { DestinoNovidade, Novidade } from "@/lib/chama-acesa/novidades";
import "./tour.css";

const dataCurta = (d: string) => d.split("-").reverse().join("/");

export function ListaNovidades({ itens, novas, onAcao }: { itens: readonly Novidade[]; novas: readonly string[]; onAcao: (destino: DestinoNovidade) => void }) {
  if (itens.length === 0) return null;
  return (
    <section className="ch-novidades" aria-label="Novidades">
      <h3>Novidades</h3>
      {itens.map((n) => {
        const nova = novas.includes(n.id);
        return (
          <article key={n.id} className={`ch-novidade${nova ? " nova" : ""}`}>
            {nova && <span className="ch-etiqueta-nova">Novo</span>}
            <b>{n.titulo}</b>
            <small>{dataCurta(n.data)}</small>
            <p>{n.texto}</p>
            {n.acao && <button type="button" onClick={() => onAcao(n.acao!.destino)}>{n.acao.rotulo}</button>}
          </article>
        );
      })}
    </section>
  );
}
