"use client";

// Avatar 3D (22/12): monta o personagem no navegador a partir das camadas (avatar3d.ts) e mostra como imagem.
// Corpo inteiro (roupa no corpo) ou só a cabeça (miniaturas de rosto, cabelo e barba e o cartão da loja).
import { useEffect, useState } from "react";
import { camadas, compor, comporPartes, RECORTE_ROSTO, type Avatar3 } from "@/lib/chama-acesa/avatar3d";

const L = 512, A = 768;
const pixels = new Map<string, Promise<Uint8ClampedArray>>();
const prontos = new Map<string, string>();

function carregar(url: string): Promise<Uint8ClampedArray> {
  let p = pixels.get(url);
  if (!p) {
    p = new Promise((ok, erro) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = L; c.height = A;
        const x = c.getContext("2d", { willReadFrequently: true })!;
        x.drawImage(img, 0, 0, L, A);
        ok(x.getImageData(0, 0, L, A).data);
      };
      img.onerror = () => { pixels.delete(url); erro(new Error(url)); };
      img.src = url;
    });
    pixels.set(url, p);
  }
  return p;
}

/** Imagem pronta (data URL) do avatar: corpo inteiro ou cabeça. Guardada em memória por combinação. */
export async function imagemAvatar3(a: Avatar3, modo: "corpo" | "rosto", largura: number): Promise<string> {
  const chave = `${modo}|${largura}|${a.sexo}|${a.pele}|${a.corCabelo}|${a.cabelo}|${a.barba}|${a.rosto}|${a.roupa}`;
  const ja = prontos.get(chave);
  if (ja) return ja;
  const ls = await Promise.all(camadas(a).map((u) => carregar(u).then((d) => new Uint8ClampedArray(d))));
  const px = compor(ls, a) as Uint8ClampedArray;
  const base = document.createElement("canvas");
  base.width = L; base.height = A;
  base.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(px), L, A), 0, 0);
  const lado = Math.round(L * RECORTE_ROSTO.lado);
  const [sx, sy, sw, sh] = modo === "rosto" ? [Math.round(L * RECORTE_ROSTO.x), Math.round(A * RECORTE_ROSTO.y), lado, lado] : [0, 0, L, A];
  const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
  const w = Math.round(largura * dpr), h = Math.round((w * sh) / sw);
  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(base, sx, sy, sw, sh, 0, 0, w, h);
  const url = out.toDataURL("image/webp", 0.9);
  if (prontos.size > 300) prontos.clear();
  prontos.set(chave, url);
  return url;
}

const partes = new Map<string, Promise<{ corpo: string; cabeca: string }>>();
/** Corpo e cabeça em imagens separadas do mesmo tamanho (2:3), para animar a cabeça. Guardadas por combinação. */
export function partesAvatar3(a: Avatar3, largura: number): Promise<{ corpo: string; cabeca: string }> {
  const chave = `${largura}|${JSON.stringify(a)}`;
  let p = partes.get(chave);
  if (!p) {
    p = Promise.all(camadas(a).map((u) => carregar(u).then((d) => new Uint8ClampedArray(d)))).then((ls) => {
      const r = comporPartes(ls, a);
      const w = Math.min(L, Math.round(largura * Math.min(2, window.devicePixelRatio || 1)));
      const url = (px: Uint8ClampedArray | Uint8Array) => {
        const base = document.createElement("canvas"), out = document.createElement("canvas");
        base.width = L; base.height = A; out.width = w; out.height = Math.round((w * A) / L);
        base.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(px), L, A), 0, 0);
        const ctx = out.getContext("2d")!;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(base, 0, 0, out.width, out.height);
        return out.toDataURL("image/webp", 0.88);
      };
      return { corpo: url(r.corpo), cabeca: url(r.cabeca) };
    });
    if (partes.size > 60) partes.clear();
    partes.set(chave, p);
    p.catch(() => partes.delete(chave)); // sem internet agora: tenta de novo na próxima
  }
  return p;
}

export function Boneco3({ a, modo = "corpo", largura, className, alt = "" }: { a: Avatar3; modo?: "corpo" | "rosto"; largura: number; className?: string; alt?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const chave = JSON.stringify(a);
  useEffect(() => {
    let vivo = true;
    imagemAvatar3(a, modo, largura).then((u) => { if (vivo) setSrc(u); }).catch(() => {});
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, modo, largura]);
  const altura = modo === "rosto" ? largura : Math.round((largura * A) / L);
  return (
    <span className={`ch-boneco3${className ? ` ${className}` : ""}`} style={{ width: largura, height: altura }}>
      {src ? <img src={src} alt={alt} width={largura} height={altura} draggable={false} /> : <i className="ch-boneco3-carregando" aria-hidden="true" />}
    </span>
  );
}
