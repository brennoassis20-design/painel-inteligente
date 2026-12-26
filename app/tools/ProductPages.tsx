"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fitPages } from "@/lib/premium-fit";
import type { DocumentProduct } from "@/lib/product-document";
import { productPreviewHtml } from "./product-files";

const SHEET_HEIGHT = (297 * 96) / 25.4;

// As folhas de verdade do produto, iguais às do PDF: mesmo HTML, mesmas fontes, mesmas fotos e mesmo ajuste.
export function ProductPages({ product, onPages }: { product: DocumentProduct; onPages?: (total: number) => void }) {
  const html = useMemo(() => productPreviewHtml(product), [product]);
  const frame = useRef<HTMLIFrameElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ html: "", width: 0, pages: 0 });
  const [big, setBig] = useState(false);
  const [height, setHeight] = useState(440);
  const [seen, setSeen] = useState(false);
  const ready = size.html === html;

  const fit = useCallback(async () => {
    const doc = frame.current?.contentDocument;
    if (!doc?.querySelector(".pg")) return;
    await doc.fonts.ready;
    await Promise.all(Array.from(doc.images, (image) => image.decode().catch(() => undefined)));
    if (frame.current?.contentDocument !== doc) return;
    fitPages(doc);
    if (!doc.body.dataset.fit) return; // a tela foi escondida no meio: ajusta quando voltar
    const pages = doc.querySelectorAll(".pg").length;
    setSize({ html, width: doc.body.scrollWidth, pages });
    onPages?.(pages);
  }, [html, onPages]);

  // Só monta as folhas quando a tela do produto aparece; escondida, nada pode ser medido.
  useEffect(() => {
    const node = strip.current;
    if (!node) return;
    const observer = new ResizeObserver(() => {
      const available = node.clientWidth;
      if (!available) return;
      setSeen(true);
      // Grande: uma folha por vez, na largura da tela. Normal: capa e as próximas folhas lado a lado.
      const byWidth = ((big ? Math.min(available - 24, 760) : available * 0.66) * 297) / 210;
      setHeight(Math.round(big ? byWidth : Math.min(byWidth, 460)));
      if (!ready) void fit();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [big, ready, fit]);

  const scale = height / SHEET_HEIGHT;
  return (
    <div className="pi-pages">
      <div className="pi-pages-head">
        <span>{ready ? `${size.pages} páginas, iguais às do PDF.` : "Montando as páginas..."}</span>
        <button type="button" className="pi-btn-soft" aria-pressed={big} onClick={() => setBig(!big)}>
          {big ? "Ver menor" : "Ver maior"}
        </button>
      </div>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- área que rola precisa receber foco no teclado */}
      <div className="pi-pages-strip" ref={strip} tabIndex={0} role="region" aria-label={`Páginas de ${product.title}`} style={{ height: height + 24 }}>
        <div style={{ width: size.width * scale, height }}>
          {seen && (
            <iframe
              key={html}
              ref={frame}
              title={`Páginas de ${product.title}`}
              srcDoc={html}
              // Sem scripts dentro da prévia: quem ajusta as folhas é o painel.
              sandbox="allow-same-origin"
              tabIndex={-1}
              onLoad={fit}
              className={ready ? "on" : ""}
              style={{ width: size.width || 4000, height: SHEET_HEIGHT, transform: `scale(${scale})` }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
