// Produto normal no padrão da Lâmpada de Ouro: converte o projeto salvo em folhas da mesma diagramação.
// Não chama IA e não reescreve nada; por isso vale também para produtos já criados.
import { languageOf } from "@/lib/locale";
import { renderPremiumHtml, type PremiumBlock, type PremiumEdition, type PremiumPage, type PremiumRenderOptions } from "@/lib/premium-render";
import { blockTitle, resolveDocumentStyle, type DocumentBlock, type DocumentProduct } from "@/lib/product-document";
import { pickProductPhotos } from "@/lib/product-photos";

const texts = {
  pt: {
    tag: { editorial: "Método prático", manual: "Passo a passo", catalogo: "Seleção pronta" },
    unit: { editorial: "Parte", manual: "Etapa", catalogo: "Categoria" },
    units: { editorial: "partes práticas", manual: "etapas prontas", catalogo: "categorias" },
    of: "de",
    items: "itens selecionados",
    table: ["quadro pronto", "quadros prontos"],
    track: "Lista para acompanhar",
    startTag: "Antes de começar",
    start: "Comece por aqui",
    path: "O que você vai ver",
    goal: "O objetivo",
    points: { editorial: "Pontos principais", manual: "Passo a passo", catalogo: "O que observar" },
    tip: "Dica",
    example: "Exemplo",
    task: { editorial: "Na prática", manual: "Sua tarefa", catalogo: "Sua escolha" },
    endTag: "Acompanhamento",
    end: "Marque o que já fez",
    next: "Para continuar",
    hint: 'Clique em qualquer texto para editar. Para salvar em PDF, use Imprimir (Ctrl+P ou Cmd+P), escolha "Salvar como PDF" e ative "Gráficos de fundo".',
  },
  es: {
    tag: { editorial: "Método práctico", manual: "Paso a paso", catalogo: "Selección lista" },
    unit: { editorial: "Parte", manual: "Etapa", catalogo: "Categoría" },
    units: { editorial: "partes prácticas", manual: "etapas listas", catalogo: "categorías" },
    of: "de",
    items: "ítems seleccionados",
    table: ["cuadro listo", "cuadros listos"],
    track: "Lista de seguimiento",
    startTag: "Antes de empezar",
    start: "Empieza por aquí",
    path: "Lo que vas a ver",
    goal: "El objetivo",
    points: { editorial: "Puntos clave", manual: "Paso a paso", catalogo: "Qué observar" },
    tip: "Consejo",
    example: "Ejemplo",
    task: { editorial: "En la práctica", manual: "Tu tarea", catalogo: "Tu elección" },
    endTag: "Seguimiento",
    end: "Marca lo que ya hiciste",
    next: "Para seguir",
    hint: 'Haz clic en cualquier texto para editarlo. Para guardarlo en PDF, usa Imprimir (Ctrl+P o Cmd+P), elige "Guardar como PDF" y activa "Gráficos de fondo".',
  },
};

// Emojis e setas não existem nas fontes e virariam quadradinho.
const clean = (value: unknown) =>
  String(value ?? "")
    .replace(/\s*[\u2190-\u21FF\u27F0-\u27FF]\s*/g, " > ")
    .replace(/[\u2300-\u2BFF\u{1F000}-\u{1FFFF}]|\uFE0F|\u200D/gu, "")
    .replace(/[ \t]+/g, " ")
    .trim();

// "Etapa 1: liste os custos" perde o prefixo e precisa voltar a começar com maiúscula.
const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const paragraphs = (value: string) =>
  value
    .split(/\n+/)
    .map(clean)
    .filter(Boolean);

// "Kit Preço Certo: método de precificação" → título forte em cima e o resto menor, em cor.
export function coverTitle(title: string) {
  const text = clean(title);
  const cut = text.search(/:\s/);
  if (cut > 3) return { title: text.slice(0, cut), highlight: "", second: text.slice(cut + 1).trim() };
  const words = text.split(" ");
  return { title: text, highlight: words.length > 2 ? words.slice(-2).join(" ") : "", second: "" };
}

function blocksOf(block: DocumentBlock, t: (typeof texts)["pt"], style: "editorial" | "manual" | "catalogo"): PremiumBlock[] {
  const blocks: PremiumBlock[] = [];
  const body = paragraphs(block.body);
  if (body.length) blocks.push({ type: "paragraphs", items: body });
  if (block.entries?.length) blocks.push({ type: "entries", items: block.entries.map((entry) => ({ name: clean(entry.name), detail: clean(entry.detail), tag: clean(entry.tag) })) });
  if (block.cards?.length) {
    const list = (items?: string[]) => (items || []).map(clean).filter(Boolean);
    blocks.push({
      type: "cards",
      items: block.cards.map((card) => ({ title: clean(card.title), badge: clean(card.badge), aLabel: clean(card.aLabel), a: list(card.a), bLabel: clean(card.bLabel), b: list(card.b), tip: clean(card.tip) })),
    });
  }
  const points = (block.points || []).map(clean).filter(Boolean);
  if (points.length) blocks.push({ type: "points", title: block.cards?.length ? t.points.catalogo : t.points[style], items: points });
  if (block.table?.columns?.length && block.table.rows?.length) {
    const { columns, rows } = block.table;
    blocks.push({ type: "table", columns: columns.map(clean), rows: rows.map((row) => columns.map((_, index) => clean(row[index]))) });
  }
  const notes = [
    { title: t.tip, text: clean(block.tip) },
    { title: t.example, text: clean(block.example) },
  ].filter((note) => note.text);
  if (notes.length) blocks.push({ type: "notes", items: notes });
  if (clean(block.task)) blocks.push({ type: "task", title: t.task[style], text: clean(block.task) });
  return blocks;
}

export type ProductEdition = { edition: PremiumEdition; photos: Record<string, string> };

export function buildProductEdition(product: DocumentProduct): ProductEdition {
  const t = texts[languageOf(product)];
  const style = resolveDocumentStyle(product);
  const content = product.productContent;
  const picked = pickProductPhotos(product);
  const photos: Record<string, string> = { capa: picked.cover.id };

  const intro = paragraphs(product.intro || "");
  const modules = product.modules.map(clean).filter(Boolean);
  const start: PremiumPage = {
    tag: t.startTag,
    title: t.start,
    lead: "",
    blocks: [
      ...(intro.length ? [{ type: "paragraphs" as const, items: intro }] : []),
      ...(modules.length ? [{ type: "points" as const, title: t.path, items: modules }] : []),
      { type: "callout", title: t.goal, text: clean(product.promise) },
    ],
  };

  const pages: PremiumPage[] = content.map((block, index) => {
    const photo = picked.pages[index];
    // A folha "Comece por aqui" vem antes: o conteúdo começa na segunda folha da edição.
    if (photo) photos[`pagina-${index + 2}`] = photo.id;
    return {
      tag: `${t.unit[style]} ${index + 1} ${t.of} ${content.length}`,
      title: capital(clean(blockTitle(block))),
      lead: "",
      ...(photo ? { photo: photo.id, focus: photo.focus } : {}),
      blocks: blocksOf(block, t, style),
    };
  });

  const tasks = content.map((block) => clean(block.task) || clean(blockTitle(block)));
  const end: PremiumPage = { tag: t.endTag, title: t.end, lead: "", blocks: [{ type: "checklist", groups: [{ name: "", items: tasks }] }] };

  const tables = content.filter((block) => block.table?.rows?.length).length;
  const items = content.reduce((total, block) => total + (block.entries?.length || 0), 0);
  const { title, highlight, second } = coverTitle(product.title);

  return {
    photos,
    edition: {
      version: 1,
      createdAt: "",
      cover: {
        tag: t.tag[style],
        title,
        highlight,
        second,
        subtitle: clean(product.subtitle),
        badges: [`${content.length} ${t.units[style]}`, items ? `${items} ${t.items}` : tables ? `${tables} ${t.table[tables === 1 ? 0 : 1]}` : "", t.track].filter(Boolean),
        photo: picked.cover.id,
      },
      pages: [start, ...pages, end],
      creativePhotos: [],
      closing: { title: t.next, text: clean(product.closing) },
    },
  };
}

// images: endereço ou data URI de cada foto, pela chave ("capa", "pagina-2"...).
export function renderProductHtml(product: DocumentProduct, built: ProductEdition, images: Record<string, string>, fontCss: string, mode: "pdf" | "editable" | "preview" = "pdf") {
  const options: PremiumRenderOptions = { split: true };
  if (mode === "editable") options.editHint = texts[languageOf(product)].hint;
  if (mode === "preview") options.preview = true;
  return renderPremiumHtml(built.edition, product, images, fontCss, options);
}
