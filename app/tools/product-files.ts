// Produto no navegador: mesmas folhas do PDF (lib/product-edition.ts), usadas na prévia, na capa 3D e no arquivo editável.
import { premiumFontFiles } from "@/lib/premium-render";
import { resolveDocumentPalette, type DocumentPalette, type DocumentProduct } from "@/lib/product-document";
import { buildProductEdition, renderProductHtml } from "@/lib/product-edition";
import { productPhotoPath } from "@/lib/product-photos";
import { wrapLines } from "./canvas-kit";

const fontPath = (file: string) => `/produto/fontes/${file}`;
const faces = (source: (file: string) => string) =>
  premiumFontFiles.map((font) => `@font-face{font-family:${font.family};font-weight:${font.weight};font-display:block;src:url(${source(font.file)}) format("woff2")}`).join("");

export function productPreviewHtml(product: DocumentProduct) {
  const built = buildProductEdition(product);
  const images = Object.fromEntries(Object.entries(built.photos).map(([key, id]) => [key, productPhotoPath(id)]));
  return renderProductHtml(product, built, images, faces(fontPath), "preview");
}

async function dataUri(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Arquivo não carregou: ${path}`);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// 02-produto-editavel.html: fotos e fontes vão dentro do arquivo, que abre em qualquer computador, mesmo sem internet.
export async function productEditableHtml(product: DocumentProduct) {
  const built = buildProductEdition(product);
  const [images, fonts] = await Promise.all([
    Promise.all(Object.entries(built.photos).map(async ([key, id]) => [key, await dataUri(productPhotoPath(id))])),
    Promise.all(premiumFontFiles.map(async (font) => [font.file, await dataUri(fontPath(font.file))])),
  ]);
  const byFile = Object.fromEntries(fonts) as Record<string, string>;
  return renderProductHtml(product, built, Object.fromEntries(images), faces((file) => byFile[file]), "editable");
}

// Capa da página de vendas: a mesma foto, menor, dentro do próprio HTML.
export async function productCoverPhoto(product: DocumentProduct) {
  const image = await loadImage(productPhotoPath(buildProductEdition(product).photos.capa));
  const canvas = document.createElement("canvas");
  canvas.width = 560;
  canvas.height = Math.round((560 * image.naturalHeight) / image.naturalWidth);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Foto não carregou: ${src}`));
    image.src = src;
  });
}

export type CoverText = { title: string; subtitle: string; label: string; brand: string };
export type CoverAssets = { photo: HTMLImageElement; palette: DocumentPalette; badges: string[]; label: string };

let fontsReady: Promise<unknown> | undefined;

export async function loadCoverAssets(product: DocumentProduct): Promise<CoverAssets> {
  fontsReady ||= Promise.all(
    premiumFontFiles.map(async (font) => document.fonts.add(await new FontFace(font.family === "B" ? "PiCapa" : "PiTexto", `url(${fontPath(font.file)})`, { weight: font.weight }).load())),
  );
  const built = buildProductEdition(product);
  const [photo] = await Promise.all([loadImage(productPhotoPath(built.photos.capa)), fontsReady]);
  return { photo, palette: resolveDocumentPalette(product), badges: built.edition.cover.badges, label: built.edition.cover.tag };
}

// A mesma capa do PDF em canvas, para a Capa em 3D e os anúncios (medidas em mm da folha A4, como no CSS).
export function drawProductCover(assets: CoverAssets, cover: { title: string; highlight: string; second: string }, text: CoverText, palette = assets.palette) {
  const mm = 5.6;
  const pt = mm * 0.3528;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(210 * mm);
  canvas.height = Math.round(297 * mm);
  const ctx = canvas.getContext("2d")!;
  const inner = 162 * mm;
  ctx.textBaseline = "alphabetic";

  const titleParts = (size: number) => {
    const big = size * pt;
    const small = big * 0.58;
    ctx.font = `800 ${big}px PiCapa, sans-serif`;
    ctx.letterSpacing = `${0.3 * (96 / 72) * pt}px`;
    const rest = cover.highlight ? cover.title.slice(0, cover.title.length - cover.highlight.length).trim() : cover.title;
    const lines = [
      ...wrapLines(ctx, rest.toUpperCase(), inner).map((line) => ({ line, size: big, color: palette.ink, gap: 0 })),
      ...(cover.highlight ? wrapLines(ctx, cover.highlight.toUpperCase(), inner).map((line) => ({ line, size: big, color: palette.accent, gap: 0 })) : []),
    ];
    if (cover.second) {
      ctx.font = `800 ${small}px PiCapa, sans-serif`;
      wrapLines(ctx, cover.second.toUpperCase(), inner).forEach((line, index) => lines.push({ line, size: small, color: palette.accent, gap: index ? 0 : 2.5 * mm }));
    }
    ctx.letterSpacing = "0px";
    return lines;
  };

  ctx.font = `700 ${12.5 * pt}px PiTexto, sans-serif`;
  const subtitle = text.subtitle ? wrapLines(ctx, text.subtitle, inner) : [];
  ctx.font = `800 ${9.5 * pt}px PiTexto, sans-serif`;
  const badges = text.brand ? [text.brand] : assets.badges;
  let size = 50;
  let lines = titleParts(size);
  const heightOf = () =>
    9 * mm + (text.label ? 7 * mm : 0) + 4 * mm + lines.reduce((total, item) => total + item.gap + item.size * 0.96, 0) + (subtitle.length ? 4 * mm + subtitle.length * 12.5 * pt * 1.35 : 0) + (badges.length ? 5 * mm + 13 * pt : 0) + 9 * mm;
  while (size > 24 && (heightOf() > 118 * mm || lines.some((item) => ((ctx.font = `800 ${item.size}px PiCapa, sans-serif`), ctx.measureText(item.line).width > inner)))) {
    size -= 2;
    lines = titleParts(size);
  }
  const height = heightOf();
  const top = canvas.height - 14 * mm - height;

  ctx.fillStyle = palette.deep;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const photoHeight = top + 14 * mm;
  const scale = Math.max(canvas.width / assets.photo.naturalWidth, photoHeight / assets.photo.naturalHeight);
  const sw = canvas.width / scale;
  const sh = photoHeight / scale;
  ctx.drawImage(assets.photo, (assets.photo.naturalWidth - sw) / 2, (assets.photo.naturalHeight - sh) / 2, sw, sh, 0, 0, canvas.width, photoHeight);

  ctx.fillStyle = palette.paper;
  ctx.beginPath();
  ctx.roundRect(14 * mm, top, 182 * mm, height, 6 * mm);
  ctx.fill();

  const left = 24 * mm;
  let y = top + 9 * mm;
  if (text.label) {
    ctx.font = `800 ${9.5 * pt}px PiTexto, sans-serif`;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.roundRect(left, y, ctx.measureText(text.label).width + 8 * mm, 7 * mm, 3.5 * mm);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text.label, left + 4 * mm, y + 4.75 * mm);
    y += 7 * mm;
  }
  y += 4 * mm;
  for (const item of lines) {
    y += item.gap;
    ctx.font = `800 ${item.size}px PiCapa, sans-serif`;
    ctx.fillStyle = item.color;
    ctx.fillText(item.line, left, y + item.size * 0.83);
    y += item.size * 0.96;
  }
  if (subtitle.length) {
    y += 4 * mm;
    ctx.font = `700 ${12.5 * pt}px PiTexto, sans-serif`;
    ctx.fillStyle = palette.ink;
    for (const line of subtitle) {
      ctx.fillText(line, left, y + 12.5 * pt);
      y += 12.5 * pt * 1.35;
    }
  }
  if (badges.length) {
    y += 5 * mm;
    ctx.font = `800 ${9.5 * pt}px PiTexto, sans-serif`;
    ctx.fillStyle = palette.accent;
    let x = left;
    for (const badge of badges) {
      ctx.fillText(badge, x, y + 9.5 * pt);
      x += ctx.measureText(badge).width + 6 * mm;
    }
  }
  return canvas;
}
