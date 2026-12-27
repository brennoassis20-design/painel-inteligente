// Assuntos que ainda não têm foto própria no banco. Quando a criação está ligada, o primeiro produto do assunto
// cria 4 fotos (1 capa + 3 folhas), que ficam guardadas e servem para todos os próximos produtos iguais.
// Sem dependências de Node: usado no servidor, na prévia e no arquivo editável.

export const TOPIC_PHOTOS = 4;

type PhotoTopic = { id: string; match: RegExp; scenes: [string, string, string, string] };

// Cenas escritas à mão para os assuntos mais pedidos. A primeira é a capa.
export const photoTopics: PhotoTopic[] = [
  { id: "confeitaria", match: /\bbolos?\b|\bdoces?\b|confeit|brigadeir|sobremesa|reposter|postre|\btortas?\b|chocolat|biscoit|cookie/, scenes: ["Homemade layer cake with strawberries and cream on a white cake stand on a light wooden table, bright home kitchen behind", "Close-up of hands piping white frosting on a small cake in a home kitchen", "Tray of assorted brigadeiros and small sweets in paper cups on a wooden table", "Baking ingredients seen from above: flour, eggs, sugar, butter and chocolate with a kitchen scale on a light table"] },
  { id: "beleza", match: /beleza|belleza|maqui[al]|cabel|penteado|unhas?\b|\bunas\b|manicur|skincare|cuidados? com a pele|sobrancelh|cilios|estetic/, scenes: ["Makeup brushes, open powder compact and unlabeled cream jars on a light marble vanity with a small vase of flowers", "Close-up of hands with neat natural nails holding a small unlabeled cream jar", "Soft towels, a wooden hairbrush and unlabeled bottles on a bathroom shelf", "Overhead view of an organized beauty kit with brushes and unlabeled bottles on a beige cloth"] },
  { id: "treino", match: /treino|exerc|ejerc|academia|gimnas|gym|alongament|estiramient|pilates|\byoga\b|musculac|corrida|emagrec|adelgaz|fitness/, scenes: ["Rolled exercise mat, light dumbbells and a water bottle on a wooden floor in a bright living room", "Person seen from behind stretching both arms on a mat in a sunny living room", "Close-up of hands tying running shoes on a doorstep in morning light", "Resistance bands, a folded towel and a glass water bottle seen from above on a light floor"] },
  { id: "pets", match: /cachorr|\bcaes\b|\bcao\b|\bperros?\b|\bgatos?\b|\bpets?\b|mascota|filhote|adestr/, scenes: ["Happy mixed-breed dog sitting on a rug in a bright living room", "Hand giving a small treat to a calm dog at home", "Cat resting on a sofa near a sunny window with plants", "Food bowl, leash, brush and rope toy seen from above on a wooden floor"] },
  { id: "plantas", match: /plantas?\b|suculent|\bhorta|huerto|huerta|jardi[nm]|orquide|tempero em casa|cultiv/, scenes: ["Healthy green potted plants on a wooden shelf by a bright window", "Close-up of hands repotting a small plant over a wooden table with soil", "Small herb garden in clay pots on a sunny windowsill", "Watering can, small pots, gloves and soil seen from above on a rustic table"] },
  { id: "casa", match: /limpeza|limpieza|faxina|organizac|organizar a casa|organizar la casa|\bcasa\b|\bhogar\b|decorac|armario|lavanderia/, scenes: ["Tidy bright living room with a light sofa, folded blanket and plants", "Close-up of hands folding clean towels on a bed", "Organized kitchen shelf with glass jars and wicker baskets", "Cleaning cloths, brush, wooden bucket and an unlabeled spray bottle on a light counter"] },
  { id: "festa", match: /\bfestas?\b|\bfiestas?\b|aniversari|cumplean|balo(?:es|ns)|\bbalao|globos|casament|\bbodas?\b|\bcha de/, scenes: ["Decorated party table with pastel balloon arch, small cake and flowers in a bright room", "Close-up of hands tying a ribbon on a pastel balloon", "Paper cups with sweets and small flowers arranged on a party table", "Party supplies seen from above: ribbons, balloons, paper garland and scissors on a light table"] },
  { id: "artesanato", match: /artesan|croche|crochet|\btricot?\b|bordad|costura|\bvelas?\b|sabonete|jabon|macrame|feltro|resina|manualidad/, scenes: ["Handmade crochet pieces and colorful yarn balls in a basket on a wooden table by a window", "Close-up of hands crocheting with soft yarn", "Handmade candles in plain jars with dried flowers on a wooden table", "Sewing tools seen from above: fabric, scissors, threads and measuring tape on a light table"] },
  { id: "saude", match: /saude|\bsalud\b|\bsono\b|dormir|insonia|\bdor(?:es)?\b|\bdolor|ansiedad|estres|menopaus|postura|bem-estar|bienestar|meditac|respirac/, scenes: ["Calm bedroom with white bedding, soft morning light and a cup of herbal tea on the nightstand", "Close-up of hands holding a warm cup of herbal tea by a window", "Person seen from behind sitting calmly on a cushion facing a bright window with plants", "Glass of water, fruit, a folded towel and a small plant seen from above on a light table"] },
  { id: "financas", match: /financ|dinheiro|\bdinero\b|divida|\bdeudas?\b|poupar|ahorr|economizar|orcamento familiar|gastos/, scenes: ["Glass jar with coins, a small plant and a plain notebook on a wooden table in morning light", "Close-up of hands putting a coin in a ceramic piggy bank", "Calculator, blank papers, a pen and a cup of coffee seen from above on a wooden table", "Hands sorting blank envelopes on a kitchen table in soft light"] },
];

export const plainText = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const createdId = /^banco-[a-z0-9]+(?:-[a-z0-9]+){0,3}-[1-4]$/;
export const isCreatedPhoto = (id: unknown): id is string => typeof id === "string" && id.length <= 60 && createdId.test(id);

// Assuntos com as 4 fotos já guardadas em public/produto/fotos: usam o arquivo do projeto, sem IA, sem Storage e sem custo.
// Ao guardar as fotos de mais um assunto, acrescentar aqui, na ordem das fotos: altura (%) que aparece na faixa e
// palavras do título da folha que combinam com a foto. A primeira é a capa.
const readyTopics: Record<string, { focus: number; match: RegExp }[]> = {
  confeitaria: [
    { focus: 40, match: /(?!)/ },
    { focus: 32, match: /decora|rechead|rellen|cobertura/ },
    { focus: 62, match: /vend|venta|oferta|brigadeir|docinho/ },
    { focus: 45, match: /ingredient|receita|receta|massa/ },
  ],
};
export const isReadyTopic = (topic: string) => Object.hasOwn(readyTopics, topic);
export const readyPhotoFit = (id: string) => (isReadyPhoto(id) ? readyTopics[id.slice("banco-".length, -2)][Number(id.slice(-1)) - 1] : null);
export const isReadyPhoto = (id: unknown): id is string => isCreatedPhoto(id) && isReadyTopic(id.slice("banco-".length, -2));

type TopicProduct = { title: string; subtitle: string; promise: string; photoTopic?: string; photoScenes?: string[] };

export function photoTopicOf(product: TopicProduct): { id: string; scenes: string[] } | null {
  const known = [product.title, `${product.subtitle} ${product.promise}`].map((text) => photoTopics.find((topic) => topic.match.test(plainText(text)))).find(Boolean);
  if (known) return known;
  // Assunto fora da lista: a IA que escreveu o produto já deixou o nome do assunto e as cenas.
  const id = plainText(product.photoTopic || "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 3).join("-").slice(0, 40);
  const scenes = (product.photoScenes || []).filter((scene) => typeof scene === "string" && scene.trim().length > 10).map((scene) => scene.trim().slice(0, 240));
  return id && scenes.length >= TOPIC_PHOTOS ? { id, scenes: scenes.slice(0, TOPIC_PHOTOS) } : null;
}

export const topicPhotoIds = (topic: string) => Array.from({ length: TOPIC_PHOTOS }, (_, index) => `banco-${topic}-${index + 1}`);
