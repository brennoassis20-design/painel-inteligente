// Banco de fotos dos produtos: public/produto/fotos. Fotos próprias, feitas por IA nas produções do Brenno
// (sem banco de terceiros), escolhidas pelo assunto. A escolha é sempre a mesma para o mesmo produto:
// tela, PDF e arquivo editável mostram as mesmas fotos. Não chama IA e não tem custo por produto.

import { isCreatedPhoto, isReadyPhoto, isReadyTopic, photoTopicOf, photoTopics, readyPhotoFit, readyPhotoIds } from "@/lib/photo-topics";

export type ProductPhoto = {
  id: string;
  subject: string;
  // Palavras da folha que combinam com a foto (sem acento, minúsculas, português e espanhol).
  match: RegExp;
  // Serve de capa.
  cover?: boolean;
  // Combina com qualquer folha do assunto, mesmo sem palavra em comum.
  neutral?: boolean;
  // Só para café da manhã ou só para almoço e jantar.
  meal?: "manha" | "almoco";
  // Altura (%) que aparece quando a foto vira faixa: evita cortar rosto.
  focus: number;
};

export const productPhotos: ProductPhoto[] = [
  { id: "comida-marmitas", subject: "comida", meal: "almoco", cover: true, neutral: true, focus: 55, match: /marmita|vianda|almuerzo|almoco|montag|porcion/ },
  { id: "comida-mesa-cafe", subject: "comida", meal: "manha", cover: true, neutral: true, focus: 60, match: /cafe da manha|desayun|manha|compras|fruta/ },
  { id: "comida-congelar", subject: "comida", meal: "almoco", focus: 30, match: /congel|conserv|armazen|etiquet|seguranca|seguridad|refriger/ },
  { id: "comida-panelas", subject: "comida", meal: "almoco", cover: true, neutral: true, focus: 60, match: /frango|pollo|carne|proteina|jantar|cena|molho|salsa|preparo|receita|receta/ },
  { id: "comida-arroz-feijao", subject: "comida", meal: "almoco", focus: 14, match: /arroz|feij|frijol|batata|camote|almoco|almuerzo|base/ },
  { id: "comida-legumes", subject: "comida", neutral: true, focus: 50, match: /legume|verdura|vapor|brocol|abobrinha|calabacita|salada|ensalada|grelh/ },
  { id: "comida-abacate", subject: "comida", focus: 52, match: /abacate|aguacate|folhas/ },
  { id: "comida-omelete-panqueca", subject: "comida", meal: "manha", neutral: true, focus: 52, match: /omelet|panquec|panqueque|tortilla|espinaf|espinaca|huevo con|ovos com/ },
  { id: "comida-ovos-iogurte", subject: "comida", meal: "manha", neutral: true, focus: 45, match: /iogurte|yogur|avena|aveia|banana|platano/ },
  { id: "comida-ovos-legumes", subject: "comida", focus: 60, match: /queijo|queso|pepino|cozido|cocido|lanche|merienda|colacion/ },
  { id: "comida-prato-completo", subject: "comida", meal: "manha", neutral: true, focus: 55, match: /completo|paso a paso|passo a passo|substitui|sustituc/ },
  { id: "comida-ovos-assados", subject: "comida", focus: 45, match: /forno|assad|horno|muffin|erros|errores/ },
  { id: "comida-frutas", subject: "comida", meal: "manha", neutral: true, focus: 50, match: /fruta|granola|vitamina|smoothie|frasco|vespera|noite anterior|noche anterior/ },

  { id: "fe-biblia-caderno", subject: "fe", cover: true, neutral: true, focus: 45, match: /palavra|palabra|biblia|versiculo|leitura|promessa|salmo/ },
  { id: "fe-maos", subject: "fe", cover: true, focus: 62, match: /\boraca|\boraci|\borar|entrega|perdao|perdon|clamor|ansiedade/ },
  { id: "fe-escrevendo", subject: "fe", neutral: true, focus: 28, match: /anot|escrev|escrib|diario|gratid|reflex|registr/ },
  { id: "fe-poltrona", subject: "fe", cover: true, neutral: true, focus: 60, match: /silencio|descans|cantinho|rotina|rutina|manha|noite|lugar|paz/ },

  { id: "crianca-lapis", subject: "crianca", cover: true, neutral: true, focus: 45, match: /letra|vogal|vocal|tracado|escrit|caligraf|nome|pegada/ },
  { id: "crianca-com-mae", subject: "crianca", cover: true, neutral: true, focus: 33, match: /mae|pai|madre|padre|famil|casa|rotina|rutina|juntos|ajud/ },
  { id: "crianca-lapis-de-cor", subject: "crianca", neutral: true, focus: 60, match: /materia|desenh|dibuj|color|pint|atividade|actividad|prepar/ },
  { id: "crianca-estrela", subject: "crianca", focus: 24, match: /recompensa|elogi|conquista|logro|parabens|certificad|motiva|acompanh/ },

  { id: "bebe-dormindo", subject: "bebe", cover: true, neutral: true, focus: 48, match: /sono|sueno|dorm|berco|cuna|segur/ },
  { id: "bebe-berco-noite", subject: "bebe", cover: true, focus: 32, match: /noite|noche|acord|despert|choro|llanto/ },
  { id: "bebe-ritual", subject: "bebe", neutral: true, focus: 38, match: /ritual|rotina|rutina|historia|calma|pai|padre/ },
  { id: "bebe-quarto", subject: "bebe", neutral: true, focus: 60, match: /quarto|cuarto|ambiente|temperatura|prepar|enxoval/ },
  { id: "bebe-diario", subject: "bebe", neutral: true, focus: 40, match: /registro|diario|anot|checklist|lista|acompanh/ },
  { id: "bebe-comendo", subject: "bebe", focus: 42, match: /aliment|comer|comida|introducao|papinha|papilla/ },
  { id: "bebe-pratinho", subject: "bebe", focus: 48, match: /prato|plato|porcao|porcion|cardapio|menu|receita|receta/ },

  { id: "viagem-aeroporto", subject: "viagem", cover: true, neutral: true, focus: 28, match: /aeroporto|aeropuerto|voo|vuelo|embarque|imigra/ },
  { id: "viagem-cafe", subject: "viagem", cover: true, neutral: true, focus: 38, match: /restaurante|comer|comida|cafe|pedir|passeio|paseo/ },
  { id: "viagem-hotel", subject: "viagem", neutral: true, focus: 28, match: /hotel|hosped|reserva|check/ },
  { id: "viagem-itens", subject: "viagem", neutral: true, focus: 50, match: /mala|maleta|document|passaporte|pasaporte|lista|orcamento|presupuesto|prepar/ },

  { id: "trabalho-escrevendo", subject: "trabalho", cover: true, neutral: true, focus: 30, match: /preco|precio|calcul|orcamento|presupuesto|cust|costo|margem|margen|planej|organiz|contrato|proposta/ },
  { id: "trabalho-telefone", subject: "trabalho", cover: true, neutral: true, focus: 26, match: /cliente|venda|venta|atend|whatsapp|mensagem|mensaje|oferta|divulg/ },
  { id: "trabalho-acordo", subject: "trabalho", focus: 22, match: /fech|acordo|acuerdo|negoci|parceir|reuni|cobr|entrega/ },
  { id: "trabalho-mesa", subject: "trabalho", cover: true, neutral: true, focus: 62, match: /lista|liste|checklist|anot|registro|revis|passo|paso|etapa|plano|plan/ },
];

// O primeiro assunto que aparecer no título decide; subtítulo e promessa só desempatam.
const subjects: [string, RegExp][] = [
  ["bebe", /\bbebes?\b|recem nascid|recien nacid|maternidad|gestante|embaraz|introducao alimentar/],
  ["crianca", /crianca|infantil|\bfilh[oa]s?\b|\bhij[oa]s?\b|\bnin[oa]s?\b|caligraf|alfabet|escolar|tarefa de casa/],
  ["fe", /\bdeus\b|\bdios\b|\bfe\b|bibli|devocion|\borac|\boraci|cristao|cristian|igreja|iglesia|evangel|salmo|versicul|\bjesus\b/],
  // Doce nunca usa prato salgado: tem as fotos de confeitaria (photo-topics).
  ["mesa", /\bbolos?\b|\bdoces?\b|confeit|brigadeir|sobremesa|reposter|postre|\btortas?\b|chocolat|biscoit|cookie/],
  ["comida", /marmita|receita|receta|cozinha|cocina|cardapio|\bmenu\b|comida|aliment|cafe da manha|desayun|almoco|almuerzo|jantar|lanche|merienda|dieta|low carb|airfryer|air fryer|fritadeira|vegetarian|vegan|\bpao\b|saudavel sem/],
  ["viagem", /viage|viaje|turis|intercambio|ingles|idioma|roteiro de ferias|vacacion/],
  ["trabalho", /\brendas?\b|ingreso|negocio|empresa|vend[ae]|venta|cliente|freela|prestador|contrato|precific|financ|dinheiro|dinero|divida|deuda|orcamento|presupuesto|trabalh|trabajo|carreira|emprego|curriculo|marketing|instagram|loja|tienda|planilha/],
];

const plain = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type PhotoProduct = { photos?: string[]; title: string; subtitle: string; promise: string; productContent: { title: string; body: string; points?: string[] }[] };

// Dinheiro da casa (dívida, poupança, orçamento da família) tem fotos próprias; dinheiro de quem vende ou trabalha segue com as de trabalho.
const homeMoney = photoTopics.find((topic) => topic.id === "financas")!.match;
const businessMoney = /\brendas?\b|ingreso|negocio|empresa|empreend|emprend|\bmei\b|vend[ae]|venta|cliente|freela|autonom|prestador|contrato|precific|trabalh|trabajo|marketing|instagram|loja|tienda|\bganh[ae]|\bganar?\b|fazer dinheiro|hacer dinero|fatur/;

export function photoSubject(product: PhotoProduct) {
  const find = (value: string) => subjects.find(([, pattern]) => pattern.test(value))?.[0];
  // Assunto do título sem foto pronta (treino, beleza...) não vira outro só porque o subtítulo fala em vender ou comer.
  const title = plain(product.title);
  const named = find(title);
  if (named === "trabalho" && homeMoney.test(title) && !businessMoney.test(title)) return "mesa";
  return named || (photoTopics.some((topic) => topic.match.test(title)) && "mesa") || find(plain(`${product.subtitle} ${product.promise}`)) || "mesa";
}

// Refeição do produto pelo título; sem pista, vale qualquer foto de comida.
function mealOf(product: PhotoProduct) {
  const title = plain(`${product.title} ${product.subtitle}`);
  const morning = /cafe da manha|desayun|matinal/.test(title);
  const lunch = /marmita|almoco|almuerzo|jantar|\bcena|vianda|congelad/.test(title);
  return morning === lunch ? "" : morning ? "manha" : "almoco";
}

const deskPhotos = ["trabalho-mesa", "trabalho-escrevendo"];

const count = (value: string, pattern: RegExp) => (value.match(new RegExp(pattern.source, "g")) || []).length;

export const MAX_PAGE_PHOTOS = 6;
const MIN_PAGE_PHOTOS = 3;

// Foto da capa e das folhas (null = folha sem foto). Nenhuma foto se repete no mesmo produto.
export function pickProductPhotos(product: PhotoProduct): { cover: ProductPhoto; pages: (ProductPhoto | null)[] } {
  const subject = photoSubject(product);
  const topic = subject === "mesa" ? photoTopicOf(product) : null;
  const saved = (Array.isArray(product.photos) ? product.photos : []).filter(isCreatedPhoto);
  // Fotos do assunto (guardadas no produto ou já prontas no projeto): a primeira é a capa; as outras se espalham pelas folhas.
  const ready = !saved.length && topic && isReadyTopic(topic.id) ? readyPhotoIds(topic.id, product.title) : [];
  const created = (saved.length ? saved : ready).slice(0, 4).map((id): ProductPhoto => ({ id, subject: "banco", match: /(?!)/, focus: 50, ...readyPhotoFit(id) }));
  // Só parte das fotos prontas serve (vela, gato): completa com as neutras de mesa e papel.
  if (ready.length) created.push(...productPhotos.filter((photo) => deskPhotos.includes(photo.id)).slice(0, 4 - ready.length));
  if (created.length) {
    const pages: (ProductPhoto | null)[] = product.productContent.map(() => null);
    const inner = created.slice(1, 1 + pages.length);
    // Primeiro a folha cujo título fala da foto; o resto vai para as folhas vazias, por igual.
    const rest = inner.filter((photo) => {
      const page = product.productContent.findIndex((block, index) => !pages[index] && photo.match.test(plain(block.title)));
      if (page >= 0) pages[page] = photo;
      return page < 0;
    });
    rest.forEach((photo, index) => {
      const start = Math.floor((index * pages.length) / rest.length);
      const free = pages.findIndex((item, page) => page >= start && !item);
      pages[free >= 0 ? free : pages.indexOf(null)] = photo;
    });
    return { cover: created[0], pages };
  }
  // "mesa" é a reserva neutra (papel, caneta, café): serve para qualquer assunto que ainda não tem foto própria.
  // Se o produto também fala de vender ou cobrar, as fotos de trabalho entram nas folhas.
  const work = subjects.find(([name]) => name === "trabalho")![1].test(plain(`${product.title} ${product.subtitle} ${product.promise}`));
  const meal = mealOf(product);
  const pool = productPhotos.filter((photo) => (subject === "mesa" ? photo.subject === "trabalho" && (work || deskPhotos.includes(photo.id)) : photo.subject === subject && (!meal || !photo.meal || photo.meal === meal)));
  const title = plain(`${product.title} ${product.title} ${product.subtitle}`);
  const covers = subject === "mesa" ? pool.filter((photo) => photo.id === "trabalho-mesa") : pool.filter((photo) => photo.cover);
  const cover = covers.reduce((best, photo) => (count(title, photo.match) > count(title, best.match) ? photo : best));

  const pages: (ProductPhoto | null)[] = product.productContent.map(() => null);
  const free = new Set(pool.filter((photo) => photo !== cover));
  const pairs = product.productContent
    .flatMap((block, page) =>
      [...free].map((photo) => ({
        page,
        photo,
        score: count(plain(block.title), photo.match) * 4 + Math.min(count(plain(`${block.body} ${(block.points || []).join(" ")}`), photo.match), 3),
      })),
    )
    // Só com palavra no título ou assunto repetido no texto a foto é "da folha".
    .filter((pair) => pair.score >= 3)
    .sort((a, b) => b.score - a.score || a.page - b.page);
  let used = 0;
  for (const { page, photo } of pairs) {
    if (used >= MAX_PAGE_PHOTOS) break;
    if (pages[page] || !free.has(photo)) continue;
    pages[page] = photo;
    free.delete(photo);
    used += 1;
  }
  // Pouca foto certa: completa com as neutras do assunto, espalhadas.
  for (const photo of [...free].filter((item) => item.neutral)) {
    if (used >= Math.min(MIN_PAGE_PHOTOS, pages.length)) break;
    const distance = (index: number) => Math.min(...pages.map((item, other) => (item ? Math.abs(other - index) : pages.length)), index + 1);
    const empty = pages.map((item, index) => (item ? -1 : distance(index)));
    pages[empty.indexOf(Math.max(...empty))] = photo;
    used += 1;
  }
  return { cover, pages };
}

export const productPhotoPath = (id: string) => (isCreatedPhoto(id) && !isReadyPhoto(id) ? `/api/produto-foto/${id}` : `/produto/fotos/${id}.jpg`);
