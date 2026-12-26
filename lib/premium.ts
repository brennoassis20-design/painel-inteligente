// Lâmpada de Ouro: edição premium do produto, no nível do que o Claude faz à mão (cardápio do Kit Produto Pronto).
// Uma IA forte reescreve o produto em páginas com estrutura própria do nicho (cartões de receita, listas para marcar,
// tabelas, registro), pede fotos reais por IA e o servidor diagrama em A4. Tudo roda com a chave OpenRouter do aluno:
// o painel não guarda a chave (fica no navegador e vem no cabeçalho de cada pedido).
import { languageOf } from "@/lib/locale";
import type { PremiumBlock, PremiumEdition } from "@/lib/premium-render";
import { requestAiJson, type ProductResult } from "@/lib/product-engine";

export const PREMIUM_KEY_HEADER = "x-openrouter-key";
export const defaultPremiumModel = "anthropic/claude-sonnet-5.5";
export const defaultPremiumImageModel = "google/gemini-3.1-flash-image";
export const premiumModel = () => process.env.PREMIUM_MODEL?.trim() || defaultPremiumModel;
export const premiumImageModel = () => process.env.PREMIUM_IMAGE_MODEL?.trim() || defaultPremiumImageModel;

export * from "@/lib/premium-render";

// Fotos: capa (vertical), faixa do topo das páginas (larga) e fundos dos criativos (4:5).
export type PremiumPhoto = { id: string; prompt: string; aspect: string };

const MAX_PAGES = 14;
const MAX_PAGE_PHOTOS = 7;

// Emojis e símbolos (⏱ ★ ✓ →) não existem nas fontes do PDF e viram quadradinho: saem do texto.
const SYMBOLS = /[\u2190-\u2BFF\u{1F000}-\u{1FFFF}]|\uFE0F|\u200D/gu;
const str = (value: unknown, max = 400) =>
  typeof value === "string" ? value.replace(SYMBOLS, "").replace(/\s+/g, " ").trim().slice(0, max) : "";
const strs = (value: unknown, count: number, max = 200) =>
  (Array.isArray(value) ? value : []).map((item) => str(item, max)).filter(Boolean).slice(0, count);
const list = (value: unknown, count: number) => (Array.isArray(value) ? value : []).slice(0, count) as Record<string, unknown>[];

function normalizeBlock(raw: Record<string, unknown>): PremiumBlock | null {
  switch (raw?.type) {
    case "cards": {
      const items = list(raw.items, 4)
        .map((item) => ({
          title: str(item.title, 80),
          badge: str(item.badge, 30),
          aLabel: str(item.aLabel, 30),
          a: strs(item.a, 9, 90),
          bLabel: str(item.bLabel, 30),
          b: strs(item.b, 6, 220),
          tip: str(item.tip, 200),
        }))
        .filter((item) => item.title && (item.a.length || item.b.length));
      return items.length ? { type: "cards", items } : null;
    }
    case "checklist": {
      const groups = list(raw.groups, 6)
        .map((group) => ({ name: str(group.name, 50), items: strs(group.items, 12, 90) }))
        .filter((group) => group.items.length);
      return groups.length ? { type: "checklist", title: str(raw.title, 80), groups } : null;
    }
    case "table": {
      const columns = strs(raw.columns, 5, 40);
      const rows = (Array.isArray(raw.rows) ? raw.rows : []).slice(0, 14).map((row) => strs(row, columns.length, 120)).filter((row) => row.length);
      return columns.length >= 2 && rows.length ? { type: "table", columns, rows } : null;
    }
    case "steps":
    case "tips": {
      const items = list(raw.items, raw.type === "tips" ? 6 : 8)
        .map((item) => ({ title: str(item.title, 70), text: str(item.text, 260) }))
        .filter((item) => item.title);
      return items.length ? { type: raw.type, items } : null;
    }
    case "swap": {
      const items = list(raw.items, 10)
        .map((item) => ({ from: str(item.from, 60), to: str(item.to, 90) }))
        .filter((item) => item.from && item.to);
      return items.length ? { type: "swap", title: str(raw.title, 80), items } : null;
    }
    case "tracker": {
      const rows = strs(raw.rows, 14, 60);
      return rows.length ? { type: "tracker", title: str(raw.title, 80), rows, fields: strs(raw.fields, 3, 30) } : null;
    }
    case "callout":
      return str(raw.text) ? { type: "callout", title: str(raw.title, 80), text: str(raw.text, 500) } : null;
    case "text":
      return str(raw.text) ? { type: "text", text: str(raw.text, 700) } : null;
    default:
      return null;
  }
}

export function normalizeEdition(raw: unknown): PremiumEdition | null {
  const data = raw as Record<string, unknown>;
  const cover = (data?.cover || {}) as Record<string, unknown>;
  let photos = 0;
  const pages = list(data?.pages, MAX_PAGES)
    .map((page) => {
      const blocks = list(page.blocks, 4).map(normalizeBlock).filter((block): block is PremiumBlock => Boolean(block));
      const wantsPhoto = str(page.photo, 400);
      const photo = wantsPhoto && photos < MAX_PAGE_PHOTOS ? (photos++, wantsPhoto) : "";
      return { tag: str(page.tag, 40), title: str(page.title, 70), lead: str(page.lead, 260), photo: photo || undefined, blocks };
    })
    .filter((page) => page.title && page.blocks.length);
  const title = str(cover.title, 70);
  if (!title || pages.length < 5) return null;
  const closing = (data?.closing || {}) as Record<string, unknown>;
  return {
    version: 1,
    // A data é a identidade das fotos no Storage: edição já salva mantém a dela.
    createdAt: typeof data.createdAt === "string" && !Number.isNaN(Date.parse(data.createdAt)) ? data.createdAt : new Date().toISOString(),
    cover: {
      tag: str(cover.tag, 40),
      title,
      highlight: str(cover.highlight, 40),
      subtitle: str(cover.subtitle, 160),
      badges: strs(cover.badges, 3, 40),
      photo: str(cover.photo, 400),
    },
    pages,
    creativePhotos: strs(data?.creativePhotos, 3, 400),
    closing: { title: str(closing.title, 70), text: str(closing.text, 500) },
    ads: normalizeAds(data?.ads),
  };
}

function normalizeAds(raw: unknown) {
  const ads = list(raw, 6)
    .map((ad) => ({ angle: str(ad.angle, 40), headline: str(ad.headline, 60), support: str(ad.support, 110), photo: str(ad.photo, 30), caption: str(ad.caption, 900) }))
    .filter((ad) => ad.headline);
  return ads.length >= 3 ? ads : undefined;
}

const ADS_SYSTEM = `Você é copywriter de resposta direta para anúncios de imagem no Instagram e Facebook (produto digital de R$ 9,90 a R$ 47).
Escreva 6 anúncios para vender o produto ao COMPRADOR FINAL (a pessoa que tem o problema), nunca para quem quer vender o produto.
Formato aprovado: frase grande em caixa alta no topo, uma linha de apoio, a foto do resultado e o preço embaixo.
Regras:
- headline: 2 a 6 palavras, pergunta de dor ou promessa concreta com número (ex.: "Enjoou do pão de manhã?", "14 marmitas em 2 horas", "Seu cardápio da semana pronto").
- support: até 12 palavras, concreto (o que recebe, tempo, quantidade). Sem exagero nem promessa de cura.
- angle: nome curto do ângulo (Dor, Resultado, Quantidade, Facilidade, Rotina, Oferta).
- photo: escolha UM id da lista de fotos que combine com a frase.
- caption: legenda do anúncio, 3 a 5 linhas curtas, termina com chamada para clicar. Sem preço na legenda.
- Nunca use guia, ebook, apostila, livro, leitura, ler, páginas, capítulos, manual (nem em espanhol). Sem emojis.
Responda só com o JSON: {"ads":[{"angle","headline","support","photo","caption"}]}`;

export async function createPremiumAds(apiKey: string, edition: PremiumEdition, product: ProductResult) {
  const spanish = languageOf(product) === "es";
  const photos = premiumPhotos(edition).map((photo) => `${photo.id}: ${photo.prompt}`).join("\n");
  const prompt = `Produto: ${edition.cover.title}
Promessa: ${edition.cover.subtitle}
Destaques: ${edition.cover.badges.join(" · ")}
O que tem dentro: ${edition.pages.map((page) => page.title).join(" · ")}
Fotos disponíveis (id: descrição):
${photos}

Idioma: ${spanish ? "espanhol neutro da América Latina" : "português do Brasil"}.`;
  const ads = normalizeAds(((await requestAiJson(apiKey, ADS_SYSTEM, prompt, 3000, premiumModel())) as { ads?: unknown }).ads);
  if (!ads) throw new Error("A IA não devolveu os anúncios. Tente de novo.");
  const ids = new Set(premiumPhotos(edition).map((photo) => photo.id));
  // Foto inexistente → usa as de anúncio em rodízio.
  return ads.map((ad, index) => (ids.has(ad.photo) ? ad : { ...ad, photo: edition.creativePhotos.length ? `criativo-${(index % edition.creativePhotos.length) + 1}` : "capa" }));
}

export function premiumPhotos(edition: PremiumEdition): PremiumPhoto[] {
  const photos: PremiumPhoto[] = [];
  if (edition.cover.photo) photos.push({ id: "capa", prompt: edition.cover.photo, aspect: "3:4" });
  edition.pages.forEach((page, index) => page.photo && photos.push({ id: `pagina-${index + 1}`, prompt: page.photo, aspect: "16:9" }));
  edition.creativePhotos.forEach((prompt, index) => photos.push({ id: `criativo-${index + 1}`, prompt, aspect: "4:5" }));
  return photos;
}

// O servidor fecha o prompt: foto realista e limpa, nunca texto, marca ou gente famosa.
export function premiumImagePrompt(photo: PremiumPhoto) {
  return `${photo.prompt}. Professional editorial photograph, natural light, realistic, high detail, magazine quality, clean composition with calm areas for text. No text, no letters, no numbers, no watermark, no logos, no brands, no book, no ebook, no printed pages, no screens with text, no celebrities.`;
}

const SYSTEM = `Você é diretor de arte e redator sênior de produtos digitais de baixo preço (R$ 9,90 a R$ 47) vendidos por anúncio.
Sua tarefa: transformar um produto já criado numa EDIÇÃO PREMIUM em páginas A4, que entregue de verdade tudo o que o título promete.

Regras de conteúdo:
- Entregue o prometido por inteiro. Se o título diz "21 receitas", escreva as 21 com ingredientes e modo de preparo; "30 exercícios" = os 30 com execução; "7 dias" = os 7 dias completos.
- Concreto e utilizável: quantidades, tempos, nomes, exemplos reais, frases prontas. Nada de texto genérico ou motivacional.
- Pouco texto corrido: o comprador odeia ler. Prefira cartões, listas para marcar, tabelas e passos curtos.
- Nunca use as palavras guia, ebook, e-book, apostila, livro, leitura, ler, páginas, capítulos, manual (nem em espanhol: guía, libro, lectura, leer, páginas, capítulos). Use método, plano, kit, cardápio, protocolo, roteiro, mapa, sistema.
- Todo o texto no idioma pedido: nenhuma palavra em inglês (só as descrições de foto). Sem emojis nem símbolos.
- Sem promessas de cura, renda garantida ou resultado médico; saúde e dinheiro com linguagem responsável.

Estrutura (você escolhe as páginas que fazem sentido para o nicho, como faria um designer):
- 8 a 14 páginas. Cada página cabe numa folha A4: no máximo 3 cartões, ou 1 tabela de até 12 linhas, ou até 2 blocos menores.
- Tipos de bloco:
  cards: {type:"cards", items:[{title, badge (ex.: "⏱ 10 min"), aLabel (ex.: "Ingredientes"), a:[itens], bLabel (ex.: "Modo de preparo"), b:[passos], tip}]} — receitas, exercícios, atividades, roteiros, scripts. Máx. 3 por página.
  checklist: {type:"checklist", title, groups:[{name, items:[...]}]} — lista de compras, materiais, rotina para marcar.
  table: {type:"table", columns:[...], rows:[[...]]} — cardápio da semana, cronograma, comparativo.
  steps: {type:"steps", items:[{title, text}]} — passo a passo numerado.
  tips: {type:"tips", items:[{title, text}]} — 4 a 6 dicas curtas em grade.
  swap: {type:"swap", title, items:[{from, to}]} — "troque isso → por isso".
  tracker: {type:"tracker", title, rows:["Dia 1", ...], fields:["Feito", "Como foi"]} — registro para acompanhar.
  callout: {type:"callout", title, text} — um aviso ou virada importante.
  text: {type:"text", text} — no máximo 2 frases.
- Página tem: tag (2 a 4 palavras, ex.: "A semana inteira"), title (curto e forte), lead (1 frase), blocks, e photo opcional.
- photo: descrição EM INGLÊS de uma foto real para a faixa do topo da página (ex.: "overhead shot of a bowl of greek yogurt with strawberries and granola on a light wooden table"). Use em até 7 páginas, nas mais visuais. Nada de pessoas famosas, texto, telas ou livros.
- cover: {tag, title (até 6 palavras), highlight (2 a 3 palavras finais do title para destacar em cor), subtitle (promessa concreta com número), badges:[3 benefícios curtos], photo (descrição em inglês da foto da capa, vertical, o resultado desejado)}.
- creativePhotos: 3 descrições em inglês de fotos para fundo de anúncio (4:5): o desejo, a dor e o resultado do nicho. Sem texto, sem pessoas famosas.
- closing: {title, text (2 a 3 frases: como continuar depois de terminar)}.
- Produto por dias, semanas ou etapas: UMA página por dia/etapa, na ordem, com tudo daquele dia (ex.: "Dia 1" com as 3 opções). Nunca misture dias numa página.
- Cada página tem título próprio e diferente das outras (nunca repita "Mais opções", "Continuação" etc.).
- Encha a folha: se uma página ficar com pouco conteúdo, junte com outra ou acrescente um bloco útil (dicas, trocas, tabela).
- A última página é sempre um registro (tracker) ou checklist final para acompanhar.

Responda só com o JSON: {"cover":{...},"pages":[...],"creativePhotos":[...],"closing":{...}}`;

function productBrief(product: ProductResult) {
  const blocks = product.productContent
    .map((block, index) => `${index + 1}. ${block.title}: ${block.body.slice(0, 500)}${block.points?.length ? ` | ${block.points.join("; ").slice(0, 300)}` : ""}`)
    .join("\n");
  return [
    `Título: ${product.title}`,
    `Subtítulo: ${product.subtitle}`,
    `Promessa: ${product.promise}`,
    `Etapas: ${product.modules.join(" · ")}`,
    product.intro ? `Introdução: ${product.intro.slice(0, 400)}` : "",
    `Conteúdo atual:\n${blocks}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function createPremiumEdition(apiKey: string, product: ProductResult) {
  const spanish = languageOf(product) === "es";
  const prompt = `${productBrief(product)}

Idioma de TODO o texto do produto: ${spanish ? "espanhol neutro da América Latina (preços em US$ se aparecerem)" : "português do Brasil"}. As descrições de foto ficam em inglês.
Mantenha o mesmo produto e a mesma promessa; pode ajustar o título para ficar mais forte (sem palavras de leitura).`;
  const raw = await requestAiJson(apiKey, SYSTEM, prompt, 16000, premiumModel());
  const edition = normalizeEdition(raw);
  if (!edition) throw new Error("A IA não devolveu uma edição completa. Tente de novo.");
  return edition;
}
