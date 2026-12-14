"use client";

import { useEffect, useMemo, useState } from "react";
import { corpoVersiculos, referenciaVersos, textoCompartilhar } from "@/lib/chama-acesa/biblia-compartilhar";
import { desenharCartao } from "./biblia-cartao";

interface Props {
  sigla: string;
  cap: number;
  versos: [number, string][];
  /** Link de convite da pessoa (com o código dela). */
  link?: string | null;
  toast: (m: string) => void;
  onFechar: () => void;
}

const baixar = (blob: Blob, nome: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};

/** Folha "Compartilhar": prévia da imagem vertical + WhatsApp, Stories e Copiar. Web Share com arquivo quando o aparelho deixa; senão baixa a imagem ou copia o texto. */
export function BibliaCompartilhar({ sigla, cap, versos, link, toast, onFechar }: Props) {
  const ordem = useMemo(() => [...versos].sort((a, b) => a[0] - b[0]), [versos]);
  const referencia = referenciaVersos(sigla, cap, ordem.map((v) => v[0]));
  const texto = useMemo(() => textoCompartilhar(sigla, cap, ordem, link), [sigla, cap, ordem, link]);
  const [pronto, setPronto] = useState<{ blob: Blob; url: string } | null>(null);
  const [falha, setFalha] = useState("");

  useEffect(() => {
    let vivo = true;
    let url = "";
    desenharCartao({ corpo: corpoVersiculos(ordem), referencia })
      .then((blob) => {
        url = URL.createObjectURL(blob);
        if (vivo) setPronto({ blob, url });
        else URL.revokeObjectURL(url);
      })
      .catch((e) => vivo && setFalha(e instanceof Error ? e.message : "Não deu para gerar a imagem."));
    return () => {
      vivo = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [ordem, referencia]);

  const arquivo = () => (pronto ? new File([pronto.blob], `${referencia.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`, { type: "image/png" }) : null);
  const podeArquivo = (f: File | null) => Boolean(f && typeof navigator !== "undefined" && navigator.canShare?.({ files: [f] }));

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      toast("Texto copiado.");
    } catch {
      toast("Não deu para copiar. Segure o dedo sobre o texto para copiar.");
    }
  };
  const salvarImagem = () => {
    if (pronto) baixar(pronto.blob, `${referencia.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.png`);
  };
  const whatsapp = async () => {
    const f = arquivo();
    try {
      if (podeArquivo(f)) await navigator.share({ files: [f as File], text: texto });
      else window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
    } catch {
      /* a pessoa cancelou */
    }
  };
  const stories = async () => {
    const f = arquivo();
    try {
      if (podeArquivo(f)) await navigator.share({ files: [f as File] });
      else {
        salvarImagem();
        toast("Imagem baixada. Abra o Stories e escolha ela na galeria.");
      }
    } catch {
      /* a pessoa cancelou */
    }
  };

  return (
    <div className="ch-sheet" role="dialog" aria-modal="true" aria-label="Compartilhar">
      <div className="ch-sheet-rolagem ch-compartilhar">
        <div className="ch-compartilhar-topo">
          <h2>Compartilhar</h2>
          <button type="button" className="ch-link" onClick={onFechar}>Fechar</button>
        </div>
        <div className="ch-cartao-previa">
          {pronto ? (
            // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob), não dá para otimizar
            <img src={pronto.url} alt={`Imagem com ${referencia}`} />
          ) : falha ? (
            <p className="ch-nota" role="alert">{falha}</p>
          ) : (
            <p className="ch-suave" role="status">Montando a imagem…</p>
          )}
        </div>
        <pre className="ch-texto-previa">{texto}</pre>
        <div className="ch-compartilhar-botoes">
          <button type="button" className="ch-btn" onClick={() => void whatsapp()}>WhatsApp</button>
          <button type="button" className="ch-btn ch-btn-claro" disabled={!pronto} onClick={() => void stories()}>Stories</button>
          <button type="button" className="ch-btn ch-btn-claro" onClick={() => void copiar()}>Copiar</button>
        </div>
        <button type="button" className="ch-link" disabled={!pronto} onClick={salvarImagem}>Salvar a imagem</button>
      </div>
    </div>
  );
}
