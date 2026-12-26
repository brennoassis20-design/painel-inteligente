// Diagramação da Lâmpada de Ouro, usada também no produto normal: mesma capa, mesmas folhas A4.
// Sem dependências de Node: o servidor usa no PDF; o navegador, na prévia e no arquivo editável.
import { languageOf } from "@/lib/locale";
import { fitPages } from "@/lib/premium-fit";
import { resolveDocumentPalette, type DocumentPalette, type DocumentProduct } from "@/lib/product-document";

export type PremiumBlock =
  | { type: "cards"; items: { title: string; badge?: string; aLabel?: string; a: string[]; bLabel?: string; b: string[]; tip?: string }[] }
  | { type: "checklist"; title?: string; groups: { name: string; items: string[] }[] }
  | { type: "table"; columns: string[]; rows: string[][] }
  | { type: "steps"; items: { title: string; text: string }[] }
  | { type: "tips"; items: { title: string; text: string }[] }
  | { type: "swap"; title?: string; items: { from: string; to: string }[] }
  | { type: "tracker"; title?: string; rows: string[]; fields: string[] }
  | { type: "callout"; title: string; text: string }
  | { type: "text"; text: string }
  // Blocos do produto normal (lib/product-edition.ts): o texto do projeto entra como está.
  | { type: "paragraphs"; items: string[] }
  | { type: "points"; title: string; items: string[] }
  | { type: "notes"; items: { title: string; text: string }[] }
  | { type: "entries"; items: { name: string; detail: string; tag?: string }[] }
  | { type: "task"; title: string; text: string };

export type PremiumPage = { tag: string; title: string; lead: string; photo?: string; focus?: number; blocks: PremiumBlock[] };

export type PremiumEdition = {
  version: 1;
  createdAt: string;
  cover: { tag: string; title: string; highlight: string; subtitle: string; badges: string[]; photo: string; second?: string };
  pages: PremiumPage[];
  creativePhotos: string[];
  closing: { title: string; text: string };
  // Anúncios da Lâmpada de Ouro (rota /api/premium/ads): falam com o comprador final.
  ads?: PremiumAd[];
};

export type PremiumAd = { angle: string; headline: string; support: string; photo: string; caption: string };

// ---------- Diagramação ----------

const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function blockHtml(block: PremiumBlock) {
  switch (block.type) {
    case "cards":
      return block.items
        .map(
          (item) => `<div class="card${item.a.length && item.b.length ? "" : " one"}"><h3>${esc(item.title)}${item.badge ? `<span class="t">${esc(item.badge)}</span>` : ""}</h3>
${item.a.length ? `<div><div class="lbl">${esc(item.aLabel || "")}</div><ul class="ing">${item.a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
${item.b.length ? `<div><div class="lbl">${esc(item.bLabel || "")}</div><ol class="st">${item.b.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>` : ""}
${item.tip ? `<div class="dica">${esc(item.tip)}</div>` : ""}</div>`,
        )
        .join("");
    case "checklist":
      return `${block.title ? `<h4>${esc(block.title)}</h4>` : ""}<div class="cols${block.groups.length === 1 ? " c1" : ""}">${block.groups
        .map((group) => `<div class="box-w">${group.name ? `<div class="k sec">${esc(group.name)}</div>` : ""}${group.items.map((it) => `<div class="chk"><span class="box"></span>${esc(it)}</div>`).join("")}</div>`)
        .join("")}</div>`;
    case "table":
      return `<table class="tb${block.rows.some((row) => row.some((cell) => !cell)) ? " fill" : ""}"><thead><tr>${block.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${block.rows
        .map((row) => `<tr>${row.map((cell, i) => `<td${i === 0 ? ' class="f"' : ""}>${/^\[\s*\]$/.test(cell) ? '<span class="box"></span>' : esc(cell)}</td>`).join("")}</tr>`)
        .join("")}</tbody></table>`;
    case "steps":
      return `<div class="steps">${block.items.map((item, i) => `<div class="stp"><span class="n">${i + 1}</span><div><b>${esc(item.title)}</b><p>${esc(item.text)}</p></div></div>`).join("")}</div>`;
    case "tips":
      return `<div class="tips">${block.items.map((item) => `<div class="tip"><b>${esc(item.title)}</b><p>${esc(item.text)}</p></div>`).join("")}</div>`;
    case "swap":
      return `${block.title ? `<h4>${esc(block.title)}</h4>` : ""}<table class="sw">${block.items.map((item) => `<tr><td class="from">${esc(item.from)}</td><td class="to"><span class="ar"></span>${esc(item.to)}</td></tr>`).join("")}</table>`;
    case "tracker": {
      const fields = block.fields.length ? block.fields : ["Feito"];
      return `${block.title ? `<h4>${esc(block.title)}</h4>` : ""}<div class="trk">${block.rows
        .map((row) => `<div class="tr"><b>${esc(row)}</b>${fields.map((f) => (/feito|hecho|ok/i.test(f) ? `<span class="fx"><span class="box"></span>${esc(f)}</span>` : `<span class="fl">${esc(f)}: <i></i></span>`)).join("")}</div>`)
        .join("")}</div>`;
    }
    case "callout":
      return `<div class="call"><div class="k">${esc(block.title)}</div><p>${esc(block.text)}</p></div>`;
    case "text":
      return `<p class="txt">${esc(block.text)}</p>`;
    case "paragraphs":
      return `<div class="paras">${block.items.map((item) => `<p>${esc(item)}</p>`).join("")}</div>`;
    case "points":
      return `<div class="pts"><div class="lbl">${esc(block.title)}</div><ol>${block.items.map((item, i) => `<li><span class="n">${i + 1}</span><span>${esc(item)}</span></li>`).join("")}</ol></div>`;
    case "notes":
      return `<div class="tips${block.items.length === 1 ? " c1" : ""}">${block.items.map((item) => `<div class="tip"><b>${esc(item.title)}</b><p>${esc(item.text)}</p></div>`).join("")}</div>`;
    case "entries":
      return `<div class="tips ent">${block.items.map((item) => `<div class="tip"><b>${esc(item.name)}${item.tag ? `<span class="t">${esc(item.tag)}</span>` : ""}</b><p>${esc(item.detail)}</p></div>`).join("")}</div>`;
    case "task":
      return `<div class="task"><span class="box"></span><div><div class="k">${esc(block.title)}</div><p>${esc(block.text)}</p></div></div>`;
  }
}

export const premiumFontFiles = [
  { family: "M", file: "Manrope-normal-500.woff2", weight: "500" },
  { family: "M", file: "Manrope-normal-700.woff2", weight: "700" },
  { family: "M", file: "Manrope-normal-800.woff2", weight: "800" },
  { family: "B", file: "BarlowCondensed-normal-800.woff2", weight: "800" },
];

function css(p: DocumentPalette) {
  return `@page{size:A4;margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{font-family:M,sans-serif;color:${p.ink};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{width:210mm;height:297mm;position:relative;overflow:hidden;background:${p.paper};page-break-after:always}
.in{padding:14mm 15mm 16mm;transform-origin:top left}
.k{font-family:B;font-weight:800;text-transform:uppercase;letter-spacing:.3px;line-height:.95}
.tag{display:inline-block;background:${p.accent};color:#fff;font-weight:800;font-size:9.5pt;padding:1.8mm 4mm;border-radius:20mm}
.ft{position:absolute;left:15mm;right:15mm;bottom:7mm;font-size:7.5pt;color:${p.muted};display:flex;justify-content:space-between}
h2{font-family:B;font-weight:800;text-transform:uppercase;font-size:32pt;line-height:.95;margin-top:3.5mm}
h4{font-size:12pt;font-weight:800;margin:6mm 0 2mm}
.lead{font-size:10.5pt;color:${p.muted};margin-top:2.5mm;line-height:1.4;max-width:165mm}
.band{height:62mm;position:relative}.band img{width:100%;height:100%;object-fit:cover;display:block}
.band .lab{position:absolute;left:15mm;bottom:-7mm;background:${p.paper};border-radius:4mm 4mm 0 0;padding:3.5mm 6mm 0}
.band + .in{padding-top:9mm}
.card{background:#fff;border-radius:5mm;padding:4.5mm 6mm;margin-top:4mm;box-shadow:0 1mm 3mm rgba(0,0,0,.06);display:grid;grid-template-columns:60mm 1fr;gap:2mm 6mm;break-inside:avoid}
.card.one{grid-template-columns:1fr}
.card h3{grid-column:1/-1;font-size:13pt;font-weight:800;display:flex;justify-content:space-between;align-items:center;gap:4mm}
.t{font-size:8.5pt;background:${p.soft};color:${p.accent};font-weight:800;padding:1mm 3mm;border-radius:10mm;white-space:nowrap}
.lbl{font-size:7.5pt;font-weight:800;color:${p.accent};text-transform:uppercase;letter-spacing:.5px;margin-bottom:1mm}
.ing li{list-style:none;font-size:9.3pt;margin:1mm 0;padding-left:5mm;position:relative;line-height:1.3}.ing li:before{content:'';position:absolute;left:0;top:1.1mm;width:2.5mm;height:2.5mm;border:.4mm solid ${p.accent};border-radius:.6mm}
.st li{font-size:9.3pt;margin:1mm 0 1mm 4.5mm;line-height:1.35}
.dica{grid-column:1/-1;font-size:8.8pt;color:${p.deep};font-weight:700;border-top:.3mm dashed ${p.line};padding-top:2mm;margin-top:1mm}
.dica:before{content:'';display:inline-block;width:2mm;height:2mm;border-radius:50%;background:${p.accent};margin-right:2mm;vertical-align:.3mm}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:4.5mm;margin-top:5mm}.cols.c1{grid-template-columns:1fr}
.box-w{background:#fff;border-radius:5mm;padding:4.5mm 6mm;break-inside:avoid}
.sec{font-size:15pt;color:${p.accent};margin-bottom:2mm}
.chk{font-size:9.8pt;margin:1.8mm 0;line-height:1.3}
.box{display:inline-block;width:3.5mm;height:3.5mm;border:.45mm solid ${p.accent};border-radius:.8mm;margin-right:2.5mm;vertical-align:-.6mm;flex:none}
.tb{border-collapse:collapse;width:100%;margin-top:5mm;background:#fff;border-radius:5mm;overflow:hidden}
.tb th{text-align:left;font-size:7.5pt;text-transform:uppercase;letter-spacing:.5px;color:#fff;background:${p.deep};padding:2.8mm 3mm;font-weight:800}
.tb td{padding:2.6mm 3mm;border-bottom:.3mm solid ${p.line};font-size:9.2pt;vertical-align:top;line-height:1.3}
.tb.fill td{height:9.5mm}.tb.fill td+td,.tb.fill th+th{border-left:.3mm solid ${p.line}}.tb td.f{font-weight:800;color:${p.accent}}
.steps{margin-top:5mm;display:grid;gap:3mm}
.stp{display:flex;gap:4mm;background:#fff;border-radius:4mm;padding:3.5mm 5mm;align-items:flex-start}
.stp .n{flex:none;width:8mm;height:8mm;border-radius:50%;background:${p.accent};color:#fff;font-family:B;font-size:13pt;display:grid;place-items:center}
.stp b{font-size:10.8pt}.stp p{font-size:9.3pt;color:${p.muted};margin-top:.8mm;line-height:1.38}
.tips{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin-top:5mm}
.tip{background:${p.soft};border-radius:4mm;padding:4mm 5mm}.tip b{font-size:10.5pt;color:${p.deep}}.tip p{font-size:9.2pt;margin-top:1mm;line-height:1.38}
.sw{border-collapse:collapse;width:100%;margin-top:3mm;background:#fff;border-radius:5mm;overflow:hidden}
.sw td{padding:2.8mm 4mm;border-bottom:.3mm solid ${p.line};font-size:10pt}.sw .from{color:${p.muted};text-decoration:line-through;width:42%}.sw .to{font-weight:800}.ar{display:inline-block;width:2mm;height:2mm;border:solid ${p.accent};border-width:.6mm .6mm 0 0;transform:rotate(45deg);margin-right:3mm;vertical-align:.2mm}
.trk{margin-top:4mm}.tr{background:#fff;border-radius:4mm;padding:3.2mm 5mm;display:flex;align-items:center;gap:6mm;margin:2.2mm 0;font-size:9.5pt}
.tr b{font-size:10.8pt;min-width:30mm}.fl{flex:1;color:${p.muted};display:flex;gap:2mm}.fl i{flex:1;border-bottom:.3mm solid ${p.line}}.fx{display:flex;align-items:center;color:${p.muted}}
.call{margin-top:6mm;background:${p.deep};color:${p.paper};border-radius:5mm;padding:6mm 8mm}.call .k{font-size:19pt;color:${p.soft}}.call p{font-size:10pt;line-height:1.5;margin-top:2mm}
.txt{font-size:10.3pt;line-height:1.5;margin-top:4mm}
.cover{background:${p.deep}}.cover .ph{width:100%;height:215mm;object-fit:cover;display:block}
.cv{position:absolute;left:14mm;right:14mm;bottom:14mm;background:${p.paper};border-radius:6mm;padding:9mm 10mm}
.cv .k{font-size:50pt;margin-top:4mm}.cv .hl{color:${p.accent}}.cv .k small{display:block;font-size:.58em;line-height:1;margin-top:2.5mm;color:${p.accent}}
.cv .sub{font-size:12.5pt;font-weight:700;margin-top:4mm;line-height:1.35}
.cv .bd .ok:before{content:'';display:inline-block;width:1.4mm;height:2.6mm;border:solid ${p.accent};border-width:0 .6mm .6mm 0;transform:rotate(45deg);margin:0 2.2mm .4mm .5mm}
.cv .bd{display:flex;flex-wrap:wrap;gap:3mm 6mm;margin-top:5mm;font-size:9.5pt;font-weight:800;color:${p.accent}}
.paras p{font-size:10.3pt;line-height:1.52;margin-top:3mm}.paras p:first-child{margin-top:4.5mm}
.pts{background:#fff;border-radius:5mm;padding:4.5mm 6mm;margin-top:5mm}.pts li{list-style:none;display:flex;gap:3.5mm;align-items:flex-start;font-size:9.8pt;line-height:1.4;margin-top:2.2mm}
.pts .n{flex:none;width:6mm;height:6mm;border-radius:50%;background:${p.accent};color:#fff;font-family:B;font-size:10.5pt;display:grid;place-items:center}
.pts li span:last-child{padding-top:.5mm}
.tips.c1{grid-template-columns:1fr}.ent .tip{background:#fff}.ent .tip b{display:flex;justify-content:space-between;align-items:flex-start;gap:3mm}
.task{display:flex;gap:5mm;margin-top:5mm;background:${p.deep};color:${p.paper};border-radius:5mm;padding:5.5mm 7mm;break-inside:avoid}
.task .box{width:6mm;height:6mm;border-color:${p.soft};margin:0;border-radius:1.4mm}.task .k{font-size:16pt;color:${p.soft}}.task p{font-size:10.3pt;line-height:1.45;margin-top:1.5mm}
.nt{margin-top:6mm}.nt i{display:block;height:9mm;border-bottom:.3mm solid ${p.line}}
.chk{display:flex}.chk .box{margin-top:.4mm}
.toc{margin-top:7mm;display:grid;gap:2.4mm}.toc>div{display:flex;align-items:baseline;gap:3mm;background:#fff;border-radius:3.5mm;padding:3mm 5mm;font-size:10.5pt;font-weight:700}
.toc>div>span{font-family:B;font-size:15pt;color:${p.accent};min-width:9mm}.toc em{margin-left:auto;font-style:normal;color:${p.muted};font-size:9pt}`;
}

// Texto fixo mínimo: o resto vem da IA no idioma do produto.
const fixed = {
  pt: { inside: "O que tem aqui", insideTag: "Seu kit completo", page: "pág.", notes: "Anotações", more: "continuação" },
  es: { inside: "Lo que tienes aquí", insideTag: "Tu kit completo", page: "pág.", notes: "Notas", more: "continuación" },
};

export type PremiumRenderOptions = {
  // Produto normal: folha com texto demais continua em outra folha, em vez de encolher a letra.
  split?: boolean;
  // Arquivo editável: aviso no topo e textos liberados para edição.
  editHint?: string;
  // Prévia dentro do painel: sem script (a tela chama fitPages) e com as folhas lado a lado.
  preview?: boolean;
};

export function renderPremiumHtml(edition: PremiumEdition, product: DocumentProduct, images: Record<string, string>, fontCss: string, options: PremiumRenderOptions = {}) {
  const palette = resolveDocumentPalette(product);
  const t = fixed[languageOf(product) === "es" ? "es" : "pt"];
  const footer = (n: number) => `<div class="ft"><span>${esc(edition.cover.title)}</span><span class="no">${n}</span></div>`;
  const { cover } = edition;
  const hl = cover.highlight && cover.title.toLowerCase().endsWith(cover.highlight.toLowerCase()) ? cover.highlight : "";
  const titleHtml = hl ? `${esc(cover.title.slice(0, cover.title.length - hl.length))}<br><span class="hl">${esc(cover.title.slice(-hl.length))}</span>` : esc(cover.title);
  const second = cover.second ? `<small>${esc(cover.second)}</small>` : "";
  const pages: string[] = [];

  pages.push(`<div class="pg cover">${images.capa ? `<img class="ph" src="${images.capa}">` : `<div class="ph" style="background:${palette.accent}"></div>`}
<div class="cv">${cover.tag ? `<span class="tag">${esc(cover.tag)}</span>` : ""}<div class="k">${titleHtml}${second}</div><div class="sub">${esc(cover.subtitle)}</div>
<div class="bd">${cover.badges.map((b) => `<span class="ok">${esc(b)}</span>`).join("")}</div></div></div>`);

  // Página 2: o que tem dentro (as páginas de conteúdo começam na 3).
  pages.push(`<div class="pg"><div class="in"><span class="tag">${t.insideTag}</span><h2>${t.inside}</h2>${cover.subtitle ? `<div class="lead">${esc(cover.subtitle)}</div>` : ""}
<div class="toc">${edition.pages.map((page, i) => `<div><span>${String(i + 1).padStart(2, "0")}</span>${esc(page.title)}<em>${t.page} <span data-to="${i}">${i + 3}</span></em></div>`).join("")}</div></div>${footer(2)}</div>`);

  edition.pages.forEach((page, index) => {
    const photo = page.photo ? images[`pagina-${index + 1}`] : "";
    const head = `${page.tag ? `<span class="tag">${esc(page.tag)}</span>` : ""}<h2>${esc(page.title)}</h2>${page.lead ? `<div class="lead">${esc(page.lead)}</div>` : ""}`;
    const closing = index === edition.pages.length - 1 && edition.closing.text ? blockHtml({ type: "callout", title: edition.closing.title, text: edition.closing.text }) : "";
    pages.push(
      `<div class="pg" data-p="${index}">${photo ? `<div class="band"><img src="${photo}"${page.focus === undefined ? "" : ` style="object-position:50% ${page.focus}%"`}></div>` : ""}<div class="in">${head}${page.blocks.map(blockHtml).join("")}${closing}</div>${footer(index + 3)}</div>`,
    );
  });

  // Antes de imprimir: fotos pesadas viram JPEG menor (o PDF fica leve) e cada folha é ajustada para ficar cheia.
  const script = `<script>
window.__ready = (async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map(async (img) => {
    await img.decode().catch(() => {});
    if (!img.naturalWidth || (img.naturalWidth <= 1500 && img.src.startsWith('data:image/jpeg'))) return;
    const scale = Math.min(1, 1500 / img.naturalWidth);
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    img.src = c.toDataURL('image/jpeg', 0.82); await img.decode().catch(() => {});
  }));
  (${fitPages.toString()})(document);
  return true;
})();
</script>`;

  const attributes = `data-notes="${t.notes}" data-more="${t.more}"${options.split ? ' data-split="1"' : ""}`;
  const sheets = options.editHint ? `<div class="hint">${esc(options.editHint)}</div><main contenteditable="true" spellcheck="true">${pages.join("")}</main>` : pages.join("");
  const extraCss = options.preview ? previewCss : options.editHint ? editCss(palette) : "";
  return `<!doctype html><html lang="${languageOf(product) === "es" ? "es" : "pt-BR"}"><head><meta charset="utf-8"><title>${esc(cover.title)}</title><style>${fontCss}${css(palette)}${extraCss}</style></head><body ${attributes}>${sheets}${options.preview ? "" : script}</body></html>`;
}

export const PREVIEW_GAP_MM = 8;
const previewCss = `html,body{overflow:hidden;background:transparent}body{display:flex;gap:${PREVIEW_GAP_MM}mm;width:max-content}.pg{flex:none;border-radius:2mm}`;

const editCss = (p: DocumentPalette) => `@media screen{body{background:#d9d6d1;padding:0 0 30px}.pg{margin:0 auto 24px;box-shadow:0 12px 40px rgba(0,0,0,.18)}[contenteditable]:focus{outline:none}
.hint{position:sticky;top:0;z-index:9;width:210mm;margin:0 auto 24px;padding:12px 18px;background:${p.deep};color:#fff;font:500 13px/1.45 system-ui,sans-serif;border-radius:0 0 10px 10px}}
@media print{.hint{display:none}}.pg{height:auto;min-height:297mm;overflow:visible}.cover{height:297mm}`;
