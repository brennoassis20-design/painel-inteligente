// O produto entrega o que o título promete: "14 receitas" = 14 receitas escritas, com ingredientes e preparo.
// Sem dependências de Node nem de IA: só conta, junta e corrige.
import type { ProductContentBlock, ProductResult } from "@/lib/product-engine";

export type ProductCard = { title: string; badge?: string; aLabel?: string; a: string[]; bLabel?: string; b: string[]; tip?: string };

// Mais do que isso não cabe numa resposta da IA com qualidade.
export const MAX_PROMISED = 21;
export const MAX_BLOCK_CARDS = 8;

// Coisas que o comprador conta uma a uma (português e espanhol).
const nouns =
  "receitas|recetas|marmitas|viandas|card[aá]pios|lanches|meriendas|sobremesas|postres|sucos|jugos|exerc[ií]cios|ejercicios|treinos|entrenamientos|alongamentos|estiramientos|atividades|actividades|brincadeiras|juegos|din[aâá]micas|desafios|desaf[ií]os|mensagens|mensajes|frases|ideias|ideas|modelos|moldes|roteiros|guiones|scripts|ora[cç][oõ]es|oraciones|devocionais|devocionales|experimentos|projetos|proyectos|penteados|peinados|t[eé]cnicas";
const promisePattern = () => new RegExp(`(?<![\\d.,])(\\d{1,3})(\\s+(?:${nouns}))(?!\\p{L})`, "giu");

export function promisedItems(product: Pick<ProductResult, "title" | "subtitle" | "promise">) {
  let promised = { count: 0, noun: "" };
  for (const text of [product.title, product.subtitle, product.promise]) {
    for (const match of text.matchAll(promisePattern())) {
      if (Number(match[1]) > promised.count) promised = { count: Number(match[1]), noun: match[2].trim().toLowerCase() };
    }
  }
  return promised;
}

export const deliveredItems = (product: Pick<ProductResult, "productContent">) =>
  product.productContent.reduce((total, block) => total + (block.cards?.length || 0) + (block.entries?.length || 0), 0);

export function normalizeCards(value: unknown, max = MAX_BLOCK_CARDS): ProductCard[] {
  const text = (item: unknown, size: number) => (typeof item === "string" ? item.replace(/\s+/g, " ").trim().slice(0, size) : "");
  const texts = (items: unknown, count: number, size: number) => (Array.isArray(items) ? items.map((item) => text(item, size)).filter(Boolean).slice(0, count) : []);
  return (Array.isArray(value) ? value : [])
    .map((raw) => {
      const card = (raw || {}) as Record<string, unknown>;
      const extra = { badge: text(card.badge, 30), aLabel: text(card.aLabel, 30), bLabel: text(card.bLabel, 30), tip: text(card.tip, 220) };
      return {
        title: text(card.title, 90),
        a: texts(card.a, 10, 100),
        b: texts(card.b, 7, 240),
        ...Object.fromEntries(Object.entries(extra).filter(([, item]) => item)),
      };
    })
    .filter((card) => card.title && card.b.length)
    .slice(0, max);
}

const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Junta os itens que faltavam às folhas do assunto, sem repetir nome e sem amontoar numa folha só.
export function addCards(product: ProductResult, cards: ProductCard[], noun: string): ProductResult {
  const known = new Set(product.productContent.flatMap((block) => (block.cards || []).map((card) => plain(card.title))));
  const fresh = cards.filter((card) => !known.has(plain(card.title)) && known.add(plain(card.title)));
  const content: ProductContentBlock[] = product.productContent.map((block) => ({ ...block, ...(block.cards ? { cards: [...block.cards] } : {}) }));
  const root = plain(noun).slice(0, 5);
  let homes = content.filter((block) => block.cards?.length);
  if (!homes.length) homes = content.filter((block) => plain(block.title).includes(root));
  if (!homes.length) homes = content.slice(1, 4);
  for (const card of fresh) {
    const home = homes.reduce((best, block) => ((block.cards?.length || 0) < (best.cards?.length || 0) ? block : best));
    if ((home.cards?.length || 0) >= MAX_BLOCK_CARDS) break;
    home.cards = [...(home.cards || []), card];
  }
  return { ...product, productContent: content };
}

// Se mesmo assim faltar, o número prometido baixa para o que existe, em todos os textos (produto, página e anúncios).
export function matchPromise(product: ProductResult): ProductResult {
  const { count } = promisedItems(product);
  const delivered = deliveredItems(product);
  if (!count || delivered >= count) return product;
  const fix = (value: unknown): unknown => {
    if (typeof value === "string") {
      return value.replace(promisePattern(), (all, number, rest) => (Number(number) !== count ? all : delivered >= 3 ? `${delivered}${rest}` : rest.trim()));
    }
    if (Array.isArray(value)) return value.map(fix);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fix(item)]));
    return value;
  };
  const { pack, premium, ...texts } = product;
  const fixed = fix(texts) as ProductResult;
  const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
  return { ...fixed, title: capital(fixed.title), subtitle: capital(fixed.subtitle), promise: capital(fixed.promise), ...(pack ? { pack } : {}), ...(premium ? { premium } : {}) };
}

// Redes de segurança do texto novo, caso a IA desobedeça. Produto já criado não passa por aqui.
// "Laura, de Bogotá, notou..." parece depoimento de gente real: vira exemplo sem nome.
export function withoutFakePeople(value: string, spanish: boolean) {
  return value.replace(/(^|[.!?]\s+)\p{Lu}\p{Ll}+,\s+(?:de|do|da|del)\s+[^,.]{2,40},\s+/gu, (_, start) => `${start}${spanish ? "Una persona" : "Uma pessoa"} `);
}

// "Esta guía", "este ebook": troca com o artigo junto, sem mexer em "te guía" nem em livro da Bíblia.
export function withoutReadingInBody(value: string, spanish: boolean) {
  const keep = (from: string, to: string) => (from[0] === from[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to);
  if (spanish) {
    const articles: Record<string, string> = { una: "un", esta: "este", la: "el", tu: "tu", nuestra: "nuestro" };
    return value.replace(/(?<!\p{L})(una|esta|la|tu|nuestra) gu[ií]a(?!\p{L})/giu, (_, article) => `${keep(article, articles[article.toLowerCase()])} método`).replace(/(?<!\p{L})e-?book(?!\p{L})/giu, (word) => keep(word, "método"));
  }
  const articles: Record<string, string> = { uma: "um", esta: "este", essa: "esse", a: "o", sua: "seu", nesta: "neste", desta: "deste", da: "do", na: "no" };
  return value
    .replace(/(?<!\p{L})(uma|esta|essa|a|sua|nesta|desta|da|na) apostila(?!\p{L})/giu, (_, article) => `${keep(article, articles[article.toLowerCase()])} método`)
    .replace(/(?<!\p{L})(um|este|esse|seu|neste|deste) guia(?!\p{L})/giu, (_, article) => `${article} método`)
    .replace(/(?<!\p{L})e-?book(?!\p{L})/giu, (word) => keep(word, "método"));
}
