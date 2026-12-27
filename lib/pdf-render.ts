import { readFile } from "node:fs/promises";
import path from "node:path";
import chromium from "@sparticuz/chromium";
import puppeteer, { type Browser } from "puppeteer-core";
import { premiumFontFiles } from "@/lib/premium-render";
import type { DocumentProduct } from "@/lib/product-document";
import { buildProductEdition, renderProductHtml } from "@/lib/product-edition";
import { isCreatedPhoto, isReadyPhoto } from "@/lib/photo-topics";

const LOCAL_CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const FONT_DIR = path.join(process.cwd(), "lib", "pdf-fonts");

async function launchBrowser(): Promise<Browser> {
  if (process.env.VERCEL) {
    chromium.setGraphicsMode = false;
    return puppeteer.launch({
      args: await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
      executablePath: await chromium.executablePath(),
      headless: "shell",
    });
  }

  return puppeteer.launch({ executablePath: LOCAL_CHROME, headless: true });
}

// Foto criada mora no Storage; se não vier, entra a mesa de trabalho: nunca espaço vazio.
async function photoBytes(id: string) {
  if (isReadyPhoto(id)) return readFile(path.join(PHOTO_DIR, `${id}.jpg`));
  if (isCreatedPhoto(id)) {
    const { readBankPhoto } = await import("@/lib/photo-bank");
    const image = await readBankPhoto(id).catch(() => null);
    if (image) return image.bytes;
  }
  return readFile(path.join(PHOTO_DIR, `${isCreatedPhoto(id) ? "trabalho-mesa" : id}.jpg`));
}

const PHOTO_DIR = path.join(process.cwd(), "public", "produto", "fotos");

// Produto normal: mesma diagramação da Lâmpada de Ouro, com fotos do banco do painel (lib/product-photos.ts).
export async function renderProductPdf(product: DocumentProduct) {
  const built = buildProductEdition(product);
  const [fontCss, images] = await Promise.all([
    premiumFontCss(premiumFontFiles),
    Promise.all(
      Object.entries(built.photos).map(async ([key, id]) => [key, `data:image/jpeg;base64,${(await photoBytes(id)).toString("base64")}`]),
    ),
  ]);
  return renderHtmlPdf(renderProductHtml(product, built, Object.fromEntries(images), fontCss));
}

// Lâmpada de Ouro: fontes próprias da edição premium (Manrope + Barlow Condensed) e impressão depois do ajuste de página.
export async function premiumFontCss(files: { family: string; file: string; weight: string }[]) {
  const faces = await Promise.all(
    files.map(async (font) => {
      const data = await readFile(path.join(FONT_DIR, font.file));
      return `@font-face{font-family:${font.family};font-weight:${font.weight};font-display:block;src:url(data:font/woff2;base64,${data.toString("base64")}) format("woff2")}`;
    }),
  );
  return faces.join("\n");
}

export async function renderHtmlPdf(html: string) {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load", timeout: 60000 });
    await page.evaluate(() => (window as unknown as { __ready?: Promise<unknown> }).__ready);
    return new Uint8Array(await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true }));
  } finally {
    await browser.close();
  }
}
