// Formato do produto salvo e as cores por assunto, usados no PDF, na prévia e na página de vendas do aluno.
// Sem dependências de Node: pode ser importado pelo cliente e pelo servidor.

export type DocumentStyle = "editorial" | "manual" | "catalogo";

export type DocumentBlock = {
  title: string;
  body: string;
  task: string;
  points?: string[];
  tip?: string;
  example?: string;
  table?: { columns: string[]; rows: string[][] };
  entries?: { name: string; detail: string; tag?: string }[];
  cards?: { title: string; badge?: string; aLabel?: string; a: string[]; bLabel?: string; b: string[]; tip?: string }[];
};

export type DocumentProduct = {
  title: string;
  subtitle: string;
  promise: string;
  modules: string[];
  productContent: DocumentBlock[];
  format?: string;
  intro?: string;
  closing?: string;
  language?: string;
  photos?: string[];
};

export type DocumentPalette = {
  id: string;
  paper: string;
  ink: string;
  muted: string;
  accent: string;
  deep: string;
  soft: string;
  line: string;
};

export const documentPalettes: Record<string, DocumentPalette> = {
  rose: { id: "rose", paper: "#faf5f0", ink: "#2a201d", muted: "#7a6a62", accent: "#b0645a", deep: "#3d2723", soft: "#f0e1d8", line: "#e3d3c8" },
  sage: { id: "sage", paper: "#f5f6f0", ink: "#1d2620", muted: "#66716a", accent: "#4d7a5c", deep: "#1e3529", soft: "#e2e9dc", line: "#d3dbcc" },
  navy: { id: "navy", paper: "#f7f5ef", ink: "#16203a", muted: "#5f667a", accent: "#b38a2e", deep: "#121c33", soft: "#ece5d3", line: "#ddd6c4" },
  terracotta: { id: "terracotta", paper: "#fbf4ea", ink: "#2c1e14", muted: "#7b6656", accent: "#c0582c", deep: "#3a2214", soft: "#f3e0cd", line: "#e8d3bd" },
  plum: { id: "plum", paper: "#f9f4f4", ink: "#271c25", muted: "#776874", accent: "#8e4a74", deep: "#2e1a2a", soft: "#efdfe8", line: "#e2d2dc" },
  forest: { id: "forest", paper: "#f4f3ec", ink: "#1b241c", muted: "#626b5f", accent: "#a5772a", deep: "#1a2b20", soft: "#e8e3cf", line: "#d8d4c0" },
  ouro: { id: "ouro", paper: "#faf6ec", ink: "#271d12", muted: "#75675a", accent: "#8f5b1b", deep: "#2e2115", soft: "#f0e4cd", line: "#e3d6bf" },
  graphite: { id: "graphite", paper: "#f6f5f2", ink: "#1b1b1d", muted: "#68686e", accent: "#3a5bd9", deep: "#17181c", soft: "#e4e7f3", line: "#dcdcdf" },
};

export const documentFonts: Record<DocumentStyle, { google: string }> = {
  editorial: {
    google: "family=Fraunces:ital,opsz,wght@0,9..144,300..800;1,9..144,300..800&family=Inter:wght@300..800",
  },
  manual: {
    google: "family=Plus+Jakarta+Sans:wght@300..800",
  },
  catalogo: {
    google: "family=Cormorant+Garamond:ital,wght@0,300..700;1,300..700&family=Inter:wght@300..800",
  },
};

function normalize(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function resolveDocumentStyle(product: DocumentProduct): DocumentStyle {
  const declared = normalize(product.format || "");
  if (declared.startsWith("editorial")) return "editorial";
  if (declared.startsWith("manual")) return "manual";
  if (declared.startsWith("catalog")) return "catalogo";

  const value = normalize(`${product.title} ${product.subtitle} ${product.promise}`);
  if (/fornecedor|lista|catalogo|diretorio|curadoria|selecao|onde comprar|proveedor|directorio|seleccion|donde comprar/.test(value)) return "catalogo";
  if (/protocolo|plano de \d+|plan de \d+|dias|rotina|rutina|desafio|reto|passo a passo|paso a paso|cronograma|treino|entrenamiento/.test(value)) return "manual";
  return "editorial";
}

export function resolveDocumentPalette(product: DocumentProduct): DocumentPalette {
  // O título decide primeiro; subtítulo e promessa só desempatam (ex.: "marmitas" que citam orçamento).
  const byTitle = paletteFor(normalize(product.title));
  return byTitle || paletteFor(normalize(`${product.subtitle} ${product.promise}`)) || documentPalettes.graphite;
}

function paletteFor(value: string) {
  if (/\bdeus\b|\bdios\b|devocion|biblic|\bbiblia\b|\bsalmos?\b/.test(value)) return documentPalettes.ouro;
  if (/casamento|noiva|festa|evento|maternidade|bebe|gestante|boda|novia|fiesta|maternidad|embarazada/.test(value)) return documentPalettes.rose;
  if (/saude|bem-estar|alongamento|postura|sono|ansiedade|yoga|treino|fitness|corpo|salud|bienestar|estiramiento|sueno|ansiedad|entrenamiento|cuerpo/.test(value)) return documentPalettes.sage;
  if (/financ|dinheiro|divida|orcamento|invest|renda|negocio|empresa|vendas|dinero|deuda|presupuesto|ingreso|ventas/.test(value)) return documentPalettes.navy;
  if (/receita|cozinha|marmita|cardapio|bolo|doce|comida|aliment|confeitaria|cafe|receta|cocina|menu|pastel|postre|reposteria|desayuno/.test(value)) return documentPalettes.terracotta;
  if (/beleza|skincare|pele|cabelo|maquiagem|unha|estetica|moda|belleza|piel|cabello|maquillaje|unas/.test(value)) return documentPalettes.plum;
  if (/pet|cachorro|gato|planta|jardim|horta|viagem|natureza|casa|perro|mascota|jardin|huerto|viaje|naturaleza|hogar/.test(value)) return documentPalettes.forest;
  return undefined;
}

export const endTitles: Record<DocumentStyle, string> = {
  editorial: "Checklist final",
  manual: "Acompanhamento",
  catalogo: "Minha seleção",
};

// Remove numeração que a IA às vezes coloca no título ("Bloco 3: ...", "Etapa 2 - ...").
export function blockTitle(block: Pick<DocumentBlock, "title">) {
  return block.title.replace(/^\s*(bloco|parte|cap[ií]tulo|etapa|m[oó]dulo|passo|categoria)\s*\d+\s*[:.\-–—]\s*/i, "").trim() || block.title;
}

export function googleFontCss(style: DocumentStyle) {
  return `@import url("https://fonts.googleapis.com/css2?${documentFonts[style].google}&display=swap");`;
}
