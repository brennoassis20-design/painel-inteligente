"use client";

import { CSSProperties, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Icon, IconName } from "./icons";
import { ImageCreatives, type GoldKit } from "./tools/ImageCreatives";
import type { CreativeCopy } from "./tools/creative-render";
import { LaunchChecklist, launchAdsItem, launchSaleItems, readLaunchDone } from "./tools/LaunchChecklist";
import { GoldLamp } from "./tools/GoldLamp";
import { MentorChat } from "./tools/MentorChat";
import { OPEN_SUGGEST_EVENT, PanelUpdates, type PanelUpdate } from "./tools/PanelUpdates";
import { ProductCover, ProductMockup } from "./tools/ProductMockup";
import { ProductPages } from "./tools/ProductPages";
import { productCoverPhoto, productEditableHtml } from "./tools/product-files";
import { ProfitCalculator } from "./tools/ProfitCalculator";
import { SalesPageSetup, readOferta } from "./tools/SalesPageSetup";
import { buildSalesPage, normalizeSalesExtras, withoutReadingWords, type OfertaConfig, type SalesPageExtras } from "@/lib/sales-page";
import { resolveDocumentPalette, type DocumentBlock } from "@/lib/product-document";
import { languageOf, withoutReadingWordsEs, type Market } from "@/lib/locale";
import type { AdCopy as AiAdCopy, VideoScript } from "@/lib/product-engine";
import { packImageExtensions, packPromptsText, type ProductPack } from "@/lib/pack";

type AccessStatus = "active" | "pending" | "refunded" | "expired" | "blocked";
type ActiveView = "inicio" | "radar" | "gerador" | "radarLatam" | "geradorLatam" | "produto" | "criativos" | "copy" | "arquivos" | "calculadora" | "lancamento" | "mockup" | "mentor" | "ouro";

// Os campos opcionais (pontos, dica, tabela, fichas...) alimentam o PDF premium.
type ProductContentBlock = DocumentBlock;

type SalesPageContent = SalesPageExtras & {
  headline: string;
  subheadline: string;
  sections: {
    title: string;
    body: string;
  }[];
  cta: string;
};

type ProductResult = {
  title: string;
  subtitle: string;
  promise: string;
  modules: string[];
  productBlueprint: string[];
  productContent: ProductContentBlock[];
  format?: string;
  intro?: string;
  closing?: string;
  copyBlocks: {
    hook: string;
    headline: string;
    bullets: string[];
    cta: string;
  };
  salesPage: SalesPageContent;
  landingSections: string[];
  prompts: string[];
  language?: "pt" | "es";
  market?: Market;
  resumoPt?: string;
  ads?: AiAdCopy[];
  videoScripts?: VideoScript[];
  pack?: ProductPack;
};

type TrendProduct = {
  title: string;
  niche: string;
  audience: string;
  productType: string;
  category: string;
  price: string;
  score: number;
  status?: "Validado" | "Tendencia" | "Promissor";
  promise?: string;
  salesAngle?: string;
  channel?: string;
  creativeFormats?: string[];
  pageType?: string;
  strategicInsight?: string;
  tags?: string[];
  adSignal: string;
  searchSignal: string;
  trendSignal: string;
  angle: string;
};

type UsageState = {
  productsUsed: number;
  productsLimit: number;
  copyEditsPerProductLimit: number;
  copyUsage: Record<string, number>;
};

type SavedProject = {
  id: string;
  title: string;
  payload: ProductResult;
  created_at?: string;
};

const productTypes = [
  "Guia pratico",
  "Protocolo passo a passo",
  "Plano de 7 dias",
  "Mapa de acao",
  "Checklist premium",
];

const toneOptions = [
  "Direto e popular",
  "Sofisticado",
  "Emocional",
  "Autoridade",
];

const menuGroups: { title?: string; items: { id: ActiveView; label: string; icon: IconName }[] }[] = [
  {
    items: [
      { id: "inicio", label: "Início", icon: "home" },
      { id: "arquivos", label: "Meus produtos", icon: "folder" },
    ],
  },
  {
    title: "Criar",
    items: [
      { id: "radar", label: "Ideias que vendem", icon: "trend" },
      { id: "gerador", label: "Fazer o pedido", icon: "pencil" },
      { id: "ouro", label: "Lâmpada de Ouro", icon: "bulb" },
    ],
  },
  {
    title: "Vender em dólar",
    items: [
      { id: "radarLatam", label: "Ideias em espanhol", icon: "globe" },
      { id: "geradorLatam", label: "Pedido em espanhol", icon: "pencil" },
    ],
  },
  {
    title: "Vender",
    items: [
      { id: "lancamento", label: "Colocar à venda", icon: "list" },
      { id: "copy", label: "Textos de venda", icon: "text" },
      { id: "criativos", label: "Imagens para anunciar", icon: "image" },
      { id: "mockup", label: "Capa em 3D", icon: "cube" },
      { id: "calculadora", label: "Calculadora de lucro", icon: "calc" },
    ],
  },
];

const viewLabels: Record<ActiveView, string> = {
  inicio: "Início",
  gerador: "Fazer o pedido",
  radar: "Ideias que vendem",
  radarLatam: "Ideias em espanhol",
  geradorLatam: "Pedido em espanhol",
  criativos: "Imagens para anunciar",
  copy: "Textos de venda",
  produto: "Meus produtos",
  arquivos: "Meus produtos",
  mockup: "Capa em 3D",
  calculadora: "Calculadora de lucro",
  lancamento: "Colocar à venda",
  mentor: "Tirar dúvidas",
  ouro: "Lâmpada de Ouro",
};

// Link da area de membros (Cakto Members V3) aberto pelo botao "Ir para as aulas".
const lessonsUrl = process.env.NEXT_PUBLIC_LESSONS_URL || "https://aluno.cakto.com.br/app/courses";

const trailKey = "painel-inteligente-trilha";

// Acentuacao apenas na exibicao: os valores enviados para a API continuam iguais.
const displayWords: Record<string, string> = {
  pratico: "prático",
  Pratico: "Prático",
  acao: "ação",
  Acao: "Ação",
  Tendencia: "Tendência",
  tendencia: "tendência",
  Organico: "Orgânico",
  organico: "orgânico",
  trafego: "tráfego",
  Alimentacao: "Alimentação",
  alimentacao: "alimentação",
  Educacao: "Educação",
  Organizacao: "Organização",
  organizacao: "organização",
  Saude: "Saúde",
  saude: "saúde",
  Servicos: "Serviços",
  Decoracao: "Decoração",
  Familia: "Família",
  publico: "público",
};

function displayText(value: string) {
  return value.replace(/[A-Za-z]+/g, (word) => displayWords[word] || word);
}

const productTypeIcons: Record<string, IconName> = {
  "Guia pratico": "doc",
  "Protocolo passo a passo": "steps",
  "Plano de 7 dias": "calendar",
  "Mapa de acao": "map",
  "Checklist premium": "list",
};

const productTypeHints: Record<string, string> = {
  "Guia pratico": "Capítulos, exemplos e dicas",
  "Protocolo passo a passo": "Etapas em sequência",
  "Plano de 7 dias": "Um roteiro por dia",
  "Mapa de acao": "Visão geral e prioridades",
  "Checklist premium": "Listas para marcar",
};

const packageItems: { label: string; icon: IconName }[] = [
  { label: "Produto pronto em PDF (10+ páginas)", icon: "doc" },
  { label: "Arquivo para você editar", icon: "code" },
  { label: "Página de vendas", icon: "page" },
  { label: "Textos de venda e prompts", icon: "chat" },
  { label: "Revisão e direção visual", icon: "check" },
];

const generationSteps: Record<"product" | "copy", string[]> = {
  product: [
    "Analisando o nicho e o público",
    "Estruturando os capítulos",
    "Escrevendo o conteúdo do produto",
    "Diagramando o PDF",
    "Montando a página de vendas",
    "Escrevendo os textos de venda",
    "Revisando e juntando os arquivos",
  ],
  copy: [
    "Lendo o produto selecionado",
    "Definindo ângulos de venda",
    "Escrevendo ganchos e roteiros",
    "Ajustando os anúncios",
  ],
};

function GenerationOverlay({ kind }: { kind: "product" | "copy" }) {
  const [elapsed, setElapsed] = useState(0);
  const steps = generationSteps[kind];
  // Tempo de referencia para a barra; o fim real chega quando a API responde.
  const expected = kind === "product" ? 75 : 25;

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => setElapsed((Date.now() - startedAt) / 1000), 250);
    return () => window.clearInterval(timer);
  }, []);

  const progress = Math.min(96, Math.round(100 * (1 - Math.exp(-elapsed / (expected / 2.2)))));
  const current = Math.min(steps.length - 1, Math.floor((progress / 100) * steps.length));

  return (
    <div className="pi-gen" role="status" aria-live="polite">
      <div className="pi-gen-card">
        <div className="pi-gen-lamp">
          <LampMark />
        </div>
        <p className="pi-kicker">{kind === "product" ? "Pedido em andamento" : "Textos em andamento"}</p>
        <h2>{kind === "product" ? "Seu produto está sendo criado" : "Seus textos estão sendo escritos"}</h2>
        <div className="pi-gen-bar">
          <i style={{ width: `${progress}%` }} />
        </div>
        <p className="pi-gen-pct">{progress}%</p>
        <ul className="pi-gen-steps">
          {steps.map((step, index) => (
            <li key={step} className={index < current ? "done" : index === current ? "now" : ""}>
              <span>{index < current ? <Icon name="check" /> : null}</span>
              {step}
            </li>
          ))}
        </ul>
        <p className="pi-gen-note">
          {kind === "product" ? "Mantenha esta aba aberta. Os arquivos baixam sozinhos no final." : "Mantenha esta aba aberta. Os textos aparecem aqui no final."}
        </p>
      </div>
    </div>
  );
}

function LampMark() {
  return (
    <svg viewBox="0 0 120 80" aria-hidden="true" className="pi-lamp">
      <g fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M24 38c0-6 14-10 34-10s30 3 36 8l18-2-14 10c-4 8-14 14-36 14S24 52 24 38z" />
        <path d="M24 40c-12-2-16 4-14 9 2 5 8 6 14 4" />
        <path d="M48 28c0-6 5-11 10-11s10 5 10 11" />
        <circle cx="58" cy="13" r="3" />
        <path d="M48 58l-4 12h30l-4-12" />
      </g>
    </svg>
  );
}

function readTrail(): Record<string, boolean> {
  try {
    return JSON.parse(window.localStorage.getItem(trailKey) || "{}");
  } catch {
    return {};
  }
}

function saveTrail(trail: Record<string, boolean>) {
  try {
    window.localStorage.setItem(trailKey, JSON.stringify(trail));
  } catch {
    // Sem armazenamento local: a trilha segue pelos dados da conta.
  }
}

function formatRelativeDate(value?: string) {
  if (!value) return "";
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return "";
  const days = Math.floor((Date.now() - time) / 86400000);
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  return `há ${days} dias`;
}

const sessionKey = "painel-inteligente-session";

const trendProducts: TrendProduct[] = [
  {
    title: "Marmita fit para vender na semana",
    niche: "marmita fit",
    audience: "pessoas que querem vender comida saudável",
    productType: "Plano de 7 dias",
    category: "Alimentação",
    price: "R$47 a R$97",
    score: 94,
    status: "Validado",
    promise: "Montar cardápio, precificar e vender as primeiras marmitas em uma semana.",
    salesAngle: "Comida saudável virou renda extra: comece com uma rotina simples e sem cozinha profissional.",
    channel: "Orgânico + tráfego pago",
    creativeFormats: ["Tutorial curto", "Rotina da semana", "Antes e depois da organização"],
    pageType: "Landing curta com prova de cardápio e calculadora de lucro",
    strategicInsight: "Produto visual, fácil de demonstrar e com dor recorrente de renda extra + saúde.",
    tags: ["fácil produção", "visual", "baixo ticket"],
    adSignal: "Muitos criativos com antes/depois, rotina e preparo rápido",
    searchSignal: "Buscas fortes por cardápio, congelamento e precificação",
    trendSignal: "Alta demanda por renda extra e comida saudável",
    angle: "Ensinar uma rotina simples para montar cardápio, calcular lucro e vender as primeiras marmitas.",
  },
  {
    title: "Pack de stickers digitais de café",
    niche: "stickers digitais de café para imprimir",
    audience: "pessoas que montam planners, cadernos e lembrancinhas e querem artes prontas",
    productType: "Checklist premium",
    category: "Packs digitais",
    price: "R$9,90 a R$27",
    score: 91,
    status: "Validado",
    promise: "Receber 20 stickers prontos para imprimir, recortar e usar ou revender em lembrancinhas.",
    salesAngle: "Artes prontas e no mesmo estilo: imprima hoje, sem saber desenhar.",
    channel: "Tráfego pago + orgânico",
    creativeFormats: ["Antes e depois", "Mostrar o pack", "Uso na prática"],
    pageType: "Landing direta com galeria das artes e checkout",
    strategicInsight: "Pack visual vende pela vitrine: o comprador vê exatamente o que leva.",
    tags: ["pack", "visual", "baixo ticket"],
    adSignal: "Anúncios de packs de stickers e artes para imprimir com galeria",
    searchSignal: "Buscas constantes por stickers e artes para imprimir",
    trendSignal: "Procura alta por papelaria criativa e lembrancinhas",
    angle: "Entregar um pack de artes com estilo único e um passo a passo de impressão e uso.",
  },
  {
    title: "Bolo de pote lucrativo",
    niche: "bolo de pote",
    audience: "mães e iniciantes que querem renda extra na cozinha",
    productType: "Guia pratico",
    category: "Alimentação",
    price: "R$37 a R$97",
    score: 88,
    status: "Validado",
    promise: "Criar receitas, ficha técnica e roteiro de venda para lucrar com bolo de pote.",
    salesAngle: "Transforme uma receita simples em produto de bairro com preço, embalagem e abordagem certa.",
    channel: "Orgânico + tráfego pago",
    creativeFormats: ["Receita rápida", "Lucro por unidade", "Bastidores da produção"],
    pageType: "Página visual com fotos, margem e passo a passo",
    strategicInsight: "Produto muito demonstrável em vídeo curto, bom para criativos simples e prova local.",
    tags: ["culinária", "visual", "renda extra"],
    adSignal: "Criativos com receita, lucro por unidade e venda no bairro",
    searchSignal: "Buscas por recheios, validade, embalagem e preço",
    trendSignal: "Produto visual, simples e fácil de demonstrar em vídeo curto",
    angle: "Mostrar receitas campeãs, ficha técnica, embalagem e roteiro para vender os primeiros potes.",
  },
  {
    title: "Alongamento em casa para destravar o corpo",
    niche: "alongamento em casa",
    audience: "pessoas com dores leves e rotina sedentária",
    productType: "Protocolo passo a passo",
    category: "Saúde",
    price: "R$47 a R$97",
    score: 84,
    status: "Promissor",
    promise: "Seguir uma rotina curta de alongamento para reduzir travas e melhorar mobilidade.",
    salesAngle: "Seu corpo não precisa de academia para destravar: precisa de 10 minutos bem guiados.",
    channel: "Orgânico + tráfego pago",
    creativeFormats: ["Demonstração curta", "Dor específica", "Rotina diária"],
    pageType: "Landing educativa com protocolo e checklist",
    strategicInsight: "Funciona melhor com avisos de segurança e foco em bem-estar, sem promessa médica.",
    tags: ["bem estar", "rotina", "demonstrável"],
    adSignal: "Anúncios com demonstração rápida, dor específica e rotina curta",
    searchSignal: "Buscas por lombar, postura, pescoço e flexibilidade",
    trendSignal: "Conteúdo recorrente em vídeos curtos de bem-estar",
    angle: "Criar um protocolo diário com sequências curtas e acompanhamento de evolução.",
  },
  {
    title: "Organização financeira em 30 minutos",
    niche: "organização financeira pessoal",
    audience: "pessoas endividadas que precisam de um plano simples",
    productType: "Mapa de acao",
    category: "Finanças",
    price: "R$29 a R$97",
    score: 82,
    status: "Validado",
    promise: "Entender para onde o dinheiro vai e montar um plano simples em 30 minutos.",
    salesAngle: "Você ganha dinheiro, mas o mês nunca fecha? Organize tudo em um mapa simples.",
    channel: "Orgânico + tráfego pago",
    creativeFormats: ["Tutorial curto", "Dor → solução", "Planilha na tela"],
    pageType: "Landing curta com prova social e exemplo visual",
    strategicInsight: "Dor permanente com picos em janeiro, início de mês e períodos de dívida alta.",
    tags: ["fácil produção", "dor forte", "planilha"],
    adSignal: "Criativos com planilha, dívidas e alívio financeiro",
    searchSignal: "Buscas por controle de gastos, dívidas e planejamento",
    trendSignal: "Dor permanente com boa aceitação para produto simples",
    angle: "Entregar um passo a passo para mapear gastos, cortar excessos e montar o primeiro plano.",
  },
  {
    title: "Skincare simples para pele oleosa",
    niche: "skincare pele oleosa",
    audience: "mulheres que querem rotina barata e fácil",
    productType: "Checklist premium",
    category: "Beleza",
    price: "R$27 a R$67",
    score: 79,
    status: "Promissor",
    promise: "Montar uma rotina simples para pele oleosa usando poucos produtos acessíveis.",
    salesAngle: "Pare de comprar 20 produtos: use uma rotina enxuta para controlar oleosidade.",
    channel: "Orgânico + tráfego pago",
    creativeFormats: ["Erros comuns", "Rotina manhã/noite", "Produtos acessíveis"],
    pageType: "Página visual com rotina, checklist e lista de compra",
    strategicInsight: "Precisa evitar promessa dermatológica pesada; vender como rotina educativa e prática.",
    tags: ["beleza", "review", "checklist"],
    adSignal: "Anúncios com rotina, erros comuns e produtos acessíveis",
    searchSignal: "Buscas por oleosidade, acne, manchas e protetor",
    trendSignal: "Assunto forte em criativos de beleza e reviews",
    angle: "Organizar uma rotina simples por manhã/noite, com erros para evitar e lista de compra.",
  },
];

// Só oportunidades da Biblioteca de Anúncios trazem contagem real de anunciantes.
function hasAdProof(product: TrendProduct) {
  return /anunciantes? ativos?/.test(product.adSignal || "");
}

function getTrendStatus(product: TrendProduct) {
  return product.status || (product.score >= 88 ? "Validado" : product.score >= 82 ? "Tendencia" : "Promissor");
}

function getOpportunityBrief(product: TrendProduct) {
  return [
    `Produto sugerido: ${product.title}`,
    `Formato: ${product.productType}`,
    `Ticket: ${product.price}`,
    `Categoria: ${product.category}`,
    `Status: ${getTrendStatus(product)}`,
    `Promessa: ${product.promise || product.angle}`,
    `Publico-alvo: ${product.audience}`,
    `Angulo de venda: ${product.salesAngle || product.angle}`,
    `Canal recomendado: ${product.channel || "Organico + trafego pago"}`,
    `Formatos de criativo: ${(product.creativeFormats || [product.adSignal, product.trendSignal]).join(", ")}`,
    `Tipo de página sugerida: ${product.pageType || "Landing curta com promessa clara, prova e checkout"}`,
    `Insight estratégico: ${product.strategicInsight || product.trendSignal}`,
  ].join("\n");
}

function buildProduct(niche: string, productType: string, audience: string, tone: string): ProductResult {
  const cleanNiche = niche.trim() || "marmita fit";
  const cleanAudience = audience.trim() || "pessoas que querem vender comida saudável";
  const cleanType = productType || productTypes[0];
  const cleanTone = tone || toneOptions[0];
  const title = withoutReadingWords(`${displayText(cleanType)}: ${capitalize(cleanNiche)}`);

  return {
    title,
    subtitle: `Um produto digital completo para ajudar ${cleanAudience} a sair do zero em ${cleanNiche}.`,
    promise: `Criar uma transformação clara em ${cleanNiche}, com uma entrega simples de consumir, fácil de vender e pronta para virar oferta.`,
    modules: [
      `Diagnóstico rápido: onde ${cleanAudience} estão travados hoje`,
      `O plano principal aplicado em ${cleanNiche}`,
      "Plano de execução sem equipe, sem aparecer e sem conhecimento técnico",
      "Rotina de ativação: produto, página, anúncio e primeira venda",
      "Erros que fazem o iniciante desistir antes de vender",
    ],
    productBlueprint: [
      "Capa com promessa direta e nome da transformação",
      "Página de boas-vindas com história curta e promessa do produto",
      "Mapa visual dos passos: escolher nicho, montar produto, publicar oferta",
      "Conteúdo principal dividido em aulas curtas ou capítulos objetivos",
      "Checklist final para confirmar que a entrega está pronta para vender",
    ],
    productContent: [
      {
        title: "Boas-vindas e promessa",
        body: `Este produto mostra para ${cleanAudience} como aplicar ${cleanNiche} de forma simples, com passos curtos, sem excesso de teoria e com foco no primeiro resultado prático.`,
        task: "Defina o objetivo principal da entrega e marque o primeiro passo que será executado hoje.",
      },
      {
        title: "Diagnóstico rápido",
        body: "Antes de executar, identifique onde esta o principal bloqueio: falta de clareza, falta de rotina, oferta confusa ou dificuldade para transformar conhecimento em ação.",
        task: "Preencha o diagnóstico com 3 problemas atuais, 3 recursos disponíveis e 1 meta para os próximos 7 dias.",
      },
      {
        title: "Plano principal",
        body: `A entrega central deve conduzir uma sequência objetiva: preparar, organizar, executar, revisar e vender a transformação criada com ${cleanNiche}.`,
        task: "Siga o checklist do módulo e conclua uma versão simples do produto antes de tentar melhorar os detalhes.",
      },
      {
        title: "Ativação da oferta",
        body: "Com a entrega pronta, o próximo passo é montar uma promessa clara, uma página simples e uma chamada direta para levar o comprador até a decisão.",
        task: "Use a copy criada no painel para publicar a primeira versão da página de venda.",
      },
    ],
    copyBlocks: {
      hook: `Para tudo que você esta fazendo: nos próximos minutos eu vou te mostrar como transformar ${cleanNiche} em um produto digital vendável, mesmo que você esteja comecando agora.`,
      headline: `Crie seu primeiro produto sobre ${cleanNiche} sem escrever tudo do zero`,
      bullets: [
        `Ideal para ${cleanAudience} que querem uma entrega simples e rápida`,
        "Estrutura pronta para produto, texto de vendas e página",
        "Não precisa aparecer, falar ingles ou contratar equipe",
        "Pensado para vender no automático depois da configuração inicial",
      ],
      cta: "Quero criar meu produto agora",
    },
    salesPage: {
      headline: `Transforme ${cleanNiche} em uma oferta simples, clara e pronta para vender`,
      subheadline: `Um caminho guiado para ${cleanAudience} criarem uma entrega objetiva, uma mensagem persuasiva e uma página de venda sem complicar.`,
      sections: [
        {
          title: "Para quem e",
          body: `Criado para ${cleanAudience} que querem sair da ideia solta e montar uma entrega vendável em ${cleanNiche}.`,
        },
        {
          title: "O problema",
          body: "A maioria das pessoas demora porque tenta criar algo grande demais, sem promessa clara e sem uma sequência simples de execução.",
        },
        {
          title: "A solução",
          body: `O ${cleanType.toLowerCase()} organiza a transformação em passos curtos, com estrutura, exemplos e ações práticas para aplicar imediatamente.`,
        },
        {
          title: "O que recebe",
          body: "Estrutura da entrega, roteiro de aplicação, checklist final, copy de vendas e direção para montar a página.",
        },
      ],
      cta: "Quero acessar agora",
    },
    landingSections: [
      `Hero: ${title} + promessa de resultado sem complexidade`,
      "Prova: mostrar print, número ou exemplo de transformação possível",
      "Dor: explicar por que afiliado, dropshipping e tentativa aleatória travam o iniciante",
      "Mecanismo: apresentar a solução como a forma mais simples de chegar no resultado",
      "Oferta: produto, suporte, agente de copy e prompts de alta conversão",
      "Garantia: 90 dias com condição clara de aplicação",
      "CTA final: vagas limitadas e chamada para agir hoje",
    ],
    prompts: [
      `Crie a estrutura de um produto digital chamado "${title}" para ${cleanAudience}, com tom ${cleanTone} e sem usar nomes genéricos para a entrega.`,
      `Escreva uma página de vendas para "${title}" usando gancho, prova, história, mecanismo, oferta, garantia e CTA.`,
      `Transforme este produto em uma apresentação visual com capa, promessa, capítulos e checklist final.`,
      `Crie uma página de vendas para "${title}" com seção hero, prova, benefícios, garantia e botão de compra.`,
    ],
  };
}

function capitalize(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function slugify(value: string) {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 72) || "produto"
  );
}

function buildCopyText(product: ProductResult) {
  const videoCreatives = buildVideoCreatives(product);
  const adCopies = buildAdCopies(product);

  return [
    `COPY DA PÁGINA DE VENDAS - ${product.title}`,
    "",
    "ROTEIROS PARA CRIATIVOS EM VÍDEO",
    "",
    ...videoCreatives.flatMap((creative, index) => [
      `CRIATIVO ${index + 1} - ${creative.angle.toUpperCase()}`,
      "GANCHO",
      creative.hook,
      "CONTEXTO",
      creative.context,
      "DESENVOLVIMENTO",
      creative.development,
      "CTA",
      creative.cta,
      "TEXTO NA TELA",
      creative.screenText,
      "",
    ]),
    "COPY PARA ANÚNCIOS",
    "",
    ...adCopies.flatMap((ad, index) => [
      `ANÚNCIO ${index + 1} - ${ad.angle.toUpperCase()}`,
      "TEXTO PRINCIPAL",
      ad.primaryText,
      "TÍTULO",
      ad.headline,
      "DESCRIÇÃO",
      ad.description,
      "",
    ]),
    "COPY DA PÁGINA",
    "",
    "GANCHO",
    product.copyBlocks.hook,
    "",
    "HEADLINE",
    product.copyBlocks.headline,
    "",
    "BULLETS",
    ...product.copyBlocks.bullets.map((bullet) => `- ${bullet}`),
    "",
    "CHAMADA",
    product.copyBlocks.cta,
    "",
    "ESTRUTURA DA PÁGINA",
    `Headline: ${product.salesPage.headline}`,
    `Subheadline: ${product.salesPage.subheadline}`,
    ...product.salesPage.sections.flatMap((section, index) => [
      "",
      `${index + 1}. ${section.title}`,
      section.body,
    ]),
  ].join("\n");
}

type VideoCreative = {
  angle: string;
  hook: string;
  context: string;
  development: string;
  cta: string;
  screenText: string;
};

type AdCopy = {
  angle: string;
  primaryText: string;
  headline: string;
  description: string;
};

function getCleanProductTitle(product: ProductResult) {
  return product.title.replace(/^(Guia pratico|Protocolo passo a passo|Plano de 7 dias|Mapa de acao|Checklist premium):\s*/i, "");
}

function inferBuyerPain(product: ProductResult) {
  // Produto em espanhol: a dor vem da própria página de vendas (os modelos abaixo são em português).
  if (languageOf(product) === "es") return product.salesPage.pains?.[0] || product.copyBlocks.hook;

  const text = `${product.title} ${product.subtitle} ${product.promise}`.toLowerCase();

  if (text.includes("fornecedor") || text.includes("revender")) {
    return "Quer vender, mas ainda não sabe onde comprar com preço bom e margem para lucrar?";
  }

  if (text.includes("financeir") || text.includes("dinheiro") || text.includes("orcamento")) {
    return "Você ganha dinheiro, mas sente que o mês nunca fecha e não sabe exatamente para onde ele vai?";
  }

  if (text.includes("alongamento") || text.includes("corpo") || text.includes("dor")) {
    return "Seu corpo vive travado e você sente que precisa de uma rotina simples para voltar a se movimentar melhor?";
  }

  if (text.includes("marmita") || text.includes("bolo") || text.includes("comida")) {
    return "Você quer vender comida, mas ainda fica em dúvida sobre cardápio, preço e primeiros pedidos?";
  }

  if (text.includes("noiva") || text.includes("casamento")) {
    return "Você quer organizar tudo com mais segurança, sem se perder em gastos, prazos e decisões de última hora?";
  }

  return "Você sabe que precisa resolver isso, mas ainda não encontrou um caminho simples, organizado e fácil de aplicar?";
}

function inferBuyerOutcome(product: ProductResult) {
  const title = getCleanProductTitle(product).toLowerCase();
  const firstModule = product.modules[0]?.toLowerCase();
  const secondModule = product.modules[1]?.toLowerCase();
  const path = [firstModule, secondModule].filter(Boolean).join(", ");

  if (path) {
    return `seguir um passo a passo com ${path} e transformar ${title} em um plano prático`;
  }

  return `aplicar ${title} com mais clareza e menos tentativa e erro`;
}

function withBrief(value: string, brief = "") {
  const cleanBrief = brief.trim();
  return cleanBrief ? `${value} Direção pedida: ${cleanBrief}` : value;
}

function buildVideoCreatives(product: ProductResult, brief = ""): VideoCreative[] {
  if (product.videoScripts?.length) return product.videoScripts;
  const title = getCleanProductTitle(product);
  const pain = inferBuyerPain(product);
  const outcome = inferBuyerOutcome(product);
  const firstBenefit = product.copyBlocks.bullets[0] || product.promise;
  const secondBenefit = product.copyBlocks.bullets[1] || product.subtitle;

  return [
    {
      angle: "Dor direta",
      hook: pain,
      context: `Muita gente tenta resolver no improviso, pula etapas importantes e acaba desistindo porque não tem um caminho claro para seguir.`,
      development: withBrief(
        `${title} mostra como ${outcome}. A ideia é sair da confusão e aplicar uma sequência objetiva, sem depender de teoria pesada ou informações espalhadas.`,
        brief,
      ),
      cta: `Clique em saiba mais e veja como começar com ${title.toLowerCase()} ainda hoje.`,
      screenText: `Comece com ${title}`,
    },
    {
      angle: "Resultado desejado",
      hook: `Imagine ter um plano simples para resolver ${title.toLowerCase()} sem ficar perdido no começo.`,
      context: `O que costuma travar não é falta de vontade. É não saber o que fazer primeiro, o que evitar e como transformar informação em ação prática.`,
      development: withBrief(
        `${firstBenefit}. Além disso, ${secondBenefit.toLowerCase()}. Tudo foi estruturado para facilitar a execução e ajudar a pessoa a avançar com segurança.`,
        brief,
      ),
      cta: `Clique em saiba mais para conhecer ${title} e aplicar o passo a passo.`,
      screenText: "Um plano simples para sair do improviso",
    },
    {
      angle: "Erro comum",
      hook: `O erro que faz muita gente continuar travada em ${title.toLowerCase()} e tentar resolver tudo sem método.`,
      context: `Quando a pessoa tenta juntar dicas soltas, ela perde tempo, fica insegura e quase sempre abandona antes de ver resultado.`,
      development: withBrief(
        `${title} organiza o processo em etapas claras, com orientação prática e foco no que precisa ser feito agora para sair da estagnação.`,
        brief,
      ),
      cta: `Clique em saiba mais e veja como aplicar ${title.toLowerCase()} com mais clareza.`,
      screenText: "Pare de depender de dicas soltas",
    },
  ];
}

function buildCreativeCopy(product: ProductResult, label: string): CreativeCopy {
  return {
    title: getCleanProductTitle(product),
    subtitle: product.subtitle,
    promise: product.promise,
    pain: inferBuyerPain(product),
    // Etiqueta da arte nunca com "guia", "manual" etc. (regra sem leitura).
    label: withoutReadingWords(label),
    modules: product.modules,
    bullets: product.copyBlocks.bullets,
    language: languageOf(product),
  };
}

function buildAdCopies(product: ProductResult, brief = ""): AdCopy[] {
  if (product.ads?.length) return product.ads;
  const cleanTitle = getCleanProductTitle(product);
  const pain = inferBuyerPain(product);
  const outcome = inferBuyerOutcome(product);
  const firstBenefit = product.copyBlocks.bullets[0] || product.promise;
  const secondBenefit = product.copyBlocks.bullets[1] || product.subtitle;
  const briefLine = brief.trim() ? `\nDirecao extra: ${brief.trim()}` : "";

  return [
    {
      angle: "Dor direta",
      primaryText: [
        pain,
        `${cleanTitle} foi criado para te guiar com uma sequência simples, direta e fácil de acompanhar.`,
        `Você vai entender como ${outcome}, sem depender de informações soltas ou tentativa e erro.`,
        `Clique em saiba mais e veja como começar hoje.${briefLine}`,
      ].join("\n"),
      headline: `${cleanTitle} passo a passo`,
      description: "Um caminho simples para começar com mais clareza.",
    },
    {
      angle: "Benefício prático",
      primaryText: [
        `Se você quer uma forma mais simples de aplicar ${cleanTitle.toLowerCase()}, este material foi feito para isso.`,
        `${firstBenefit}.`,
        `${secondBenefit}.`,
        `Acesse agora e veja como transformar uma situação confusa em um plano claro de execução.${briefLine}`,
      ].join("\n"),
      headline: "Saia do improviso",
      description: "Método prático para aplicar no seu ritmo.",
    },
    {
      angle: "Antes e depois",
      primaryText: [
        `Antes: dúvidas, excesso de informação e dificuldade para saber por onde começar.`,
        `Depois: um passo a passo claro para aplicar ${cleanTitle.toLowerCase()} com mais segurança.`,
        `${product.promise}`,
        `Clique em saiba mais e veja se este material faz sentido para o seu momento.${briefLine}`,
      ].join("\n"),
      headline: "Organize o próximo passo",
      description: "Conteúdo direto para aplicar sem complicar.",
    },
  ];
}

function formatVideoCreatives(creatives: VideoCreative[]) {
  return creatives
    .map(
      (creative, index) =>
        `Criativo ${index + 1} - ${creative.angle}\n\nGancho:\n${creative.hook}\n\nContexto:\n${creative.context}\n\nDesenvolvimento:\n${creative.development}\n\nCTA:\n${creative.cta}\n\nTexto na tela:\n${creative.screenText}`,
    )
    .join("\n\n---\n\n");
}

function formatAdCopies(ads: AdCopy[]) {
  return ads
    .map(
      (ad, index) =>
        `Anúncio ${index + 1} - ${ad.angle}\n\nTexto principal:\n${ad.primaryText}\n\nTitulo:\n${ad.headline}\n\nDescricao:\n${ad.description}`,
    )
    .join("\n\n---\n\n");
}

function buildPromptsText(product: ProductResult) {
  return [
    `PROMPTS DO PROJETO - ${product.title}`,
    "",
    ...product.prompts.flatMap((prompt, index) => [`${index + 1}. ${prompt}`, ""]),
  ].join("\n");
}

function buildReviewText(product: ProductResult) {
  return [
    `REVISÃO DA ENTREGA - ${product.title}`,
    "",
    "Antes de vender, confira:",
    "- Abra o 01-produto-pronto.pdf e veja todas as páginas, da capa ao fim.",
    `- Promessa principal: ${product.promise}`,
    `- Título da página de vendas: ${product.salesPage.headline}`,
    `- Texto do botão: ${product.copyBlocks.cta}`,
    "- O exemplo, a promessa e a página falam com o mesmo público?",
    "- Coloque o link do seu checkout nos botões da página de vendas.",
    "- Quer mudar algum texto? Abra o 02-produto-editavel.html, edite e salve em PDF.",
  ].join("\n");
}

function buildVisualDirectionText(product: ProductResult) {
  const palette = resolveDocumentPalette(product);
  return [
    `VISUAL DO PRODUTO - ${product.title}`,
    "",
    "Capa: foto do assunto em cima e cartão claro com o título embaixo.",
    "Páginas: cartões, quadros para preencher, tarefas para marcar e fotos do assunto.",
    "",
    "Cores (use as mesmas nos anúncios e na página):",
    `- Destaque: ${palette.accent}`,
    `- Escura: ${palette.deep}`,
    `- Fundo: ${palette.paper}`,
    "",
    "Fontes: Barlow Condensed nos títulos e Manrope nos textos (as duas são gratuitas no Google Fonts).",
  ].join("\n");
}

const pdfErrorMessage = "Não deu para montar o PDF agora. Seu produto está salvo: espere um minuto e toque em Baixar tudo. Não gasta outro pedido.";

// 01-produto-pronto.pdf vem do servidor. Se falhar, tenta de novo; nunca entrega um PDF fora do padrão.
async function fetchProductPdf(product: ProductResult, token: string) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt) await new Promise((resolve) => window.setTimeout(resolve, attempt * 2000));
    try {
      const response = await fetch("/api/generate/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ product }),
      });
      if (response.ok && response.headers.get("content-type") === "application/pdf") {
        const pdf = new Uint8Array(await response.arrayBuffer());
        // Só usa o PDF se ele chegou inteiro (começa com %PDF e termina com %%EOF).
        const head = new TextDecoder().decode(pdf.subarray(0, 5));
        const tail = new TextDecoder().decode(pdf.subarray(Math.max(0, pdf.length - 1024)));
        if (head === "%PDF-" && tail.includes("%%EOF")) return pdf;
      }
    } catch {
      // Sem resposta: tenta de novo.
    }
  }
  throw new Error(pdfErrorMessage);
}

const crcTable = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

function crc32(data: Uint8Array) {
  let crc = 0xffffffff;
  data.forEach((byte) => {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  });
  return (crc ^ 0xffffffff) >>> 0;
}

function concatBytes(parts: Uint8Array[]) {
  const size = parts.reduce((total, part) => total + part.length, 0);
  const output = new Uint8Array(size);
  let offset = 0;

  parts.forEach((part) => {
    output.set(part, offset);
    offset += part.length;
  });

  return output;
}

function zipHeader(size: number) {
  return new Uint8Array(size);
}

function buildZip(files: { name: string; data: string | Uint8Array }[]) {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  files.forEach((file) => {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = typeof file.data === "string" ? encoder.encode(file.data) : file.data;
    const crc = crc32(dataBytes);
    const local = zipHeader(30 + nameBytes.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, dataBytes.length, true);
    localView.setUint32(22, dataBytes.length, true);
    localView.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    chunks.push(local, dataBytes);

    const central = zipHeader(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, dataBytes.length, true);
    centralView.setUint32(24, dataBytes.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralChunks.push(central);
    offset += local.length + dataBytes.length;
  });

  const centralOffset = offset;
  const centralBytes = concatBytes(centralChunks);
  const end = zipHeader(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralBytes.length, true);
  endView.setUint32(16, centralOffset, true);

  const blobParts = [...chunks, centralBytes, end].map((part) => {
    const copy = new Uint8Array(part.byteLength);
    copy.set(part);
    return copy.buffer;
  });
  return new Blob(blobParts, { type: "application/zip" });
}

function packedLabel(label: string, missing: number) {
  return missing ? `${label}. ${missing === 1 ? "1 arte do pack falhou" : `${missing} artes do pack falharam`}: baixe o pacote de novo para completar.` : label;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Pack de arquivos: cada arte vem do servidor (gerada uma vez e guardada), 4 por vez.
async function fetchPackImages(pack: ProductPack, projectId: string, token: string, onProgress?: (done: number, total: number) => void) {
  const files: { name: string; data: Uint8Array }[] = [];
  let done = 0;
  const fetchOne = async (index: number) => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await fetch("/api/generate/pack-image", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ projectId, index }),
        });
        const extension = packImageExtensions[response.headers.get("content-type") || ""];
        if (response.ok && extension) {
          const number = String(index + 1).padStart(2, "0");
          files.push({ name: `00-pack-de-artes/${number}-${slugify(pack.items[index].name)}.${extension}`, data: new Uint8Array(await response.arrayBuffer()) });
          break;
        }
      } catch {
        // tenta mais uma vez; se falhar de novo, o ZIP sai sem esta arte
      }
      // Antes da segunda tentativa, espera o OpenRouter liberar os pedidos em andamento.
      if (attempt === 0) await new Promise((resolve) => window.setTimeout(resolve, 4000));
    }
    done += 1;
    onProgress?.(done, pack.items.length);
  };
  const queue = pack.items.map((_, index) => index);
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) await fetchOne(queue.shift() as number);
  }));
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

async function buildProjectBundle(
  product: ProductResult,
  token: string,
  oferta?: OfertaConfig,
  projectId?: string,
  onPackProgress?: (done: number, total: number) => void,
) {
  const baseName = slugify(product.title);
  const pdf = await fetchProductPdf(product, token);
  const pack = product.pack && projectId ? product.pack : undefined;
  const packFiles = pack ? await fetchPackImages(pack, projectId as string, token, onPackProgress) : [];
  return {
    filename: `${baseName}-pacote.zip`,
    packMissing: pack ? pack.items.length - packFiles.length : 0,
    blob: buildZip([
      ...packFiles,
      ...(pack ? [{ name: "00-kit-de-prompts-do-pack.txt", data: packPromptsText(pack) }] : []),
      { name: "01-produto-pronto.pdf", data: pdf },
      { name: "02-produto-editavel.html", data: await productEditableHtml(product) },
      { name: "03-pagina-de-vendas.html", data: buildSalesPage(product, oferta, await productCoverPhoto(product)) },
      { name: "04-copy-da-pagina.txt", data: buildCopyText(product) },
      { name: "05-prompts.txt", data: buildPromptsText(product) },
      { name: "06-revisao-da-entrega.txt", data: buildReviewText(product) },
      { name: "07-direcao-visual.txt", data: buildVisualDirectionText(product) },
      { name: "08-dados-do-projeto.json", data: JSON.stringify(product, null, 2) },
    ]),
  };
}

function normalizeAiProduct(data: Partial<ProductResult>, fallback: ProductResult): ProductResult {
  const spanish = data.language === "es";
  const noReading = spanish ? withoutReadingWordsEs : withoutReadingWords;
  const normalized = {
    title: noReading(data.title || fallback.title),
    subtitle: noReading(data.subtitle || fallback.subtitle),
    promise: data.promise || fallback.promise,
    modules: Array.isArray(data.modules) && data.modules.length ? data.modules.slice(0, 7) : fallback.modules,
    productBlueprint:
      Array.isArray(data.productBlueprint) && data.productBlueprint.length
        ? data.productBlueprint.slice(0, 7)
        : fallback.productBlueprint,
    productContent:
      Array.isArray(data.productContent) && data.productContent.length
        ? data.productContent.slice(0, 12).map((block, index) => ({
            ...block,
            title: block?.title || fallback.productContent[index]?.title || `Parte ${index + 1}`,
            body: block?.body || fallback.productContent[index]?.body || fallback.promise,
            task: block?.task || fallback.productContent[index]?.task || "Aplicar este passo antes de avançar.",
          }))
        : fallback.productContent,
    copyBlocks: {
      hook: data.copyBlocks?.hook || fallback.copyBlocks.hook,
      headline: data.copyBlocks?.headline || fallback.copyBlocks.headline,
      bullets:
        Array.isArray(data.copyBlocks?.bullets) && data.copyBlocks.bullets.length
          ? data.copyBlocks.bullets.slice(0, 6)
          : fallback.copyBlocks.bullets,
      cta: data.copyBlocks?.cta || fallback.copyBlocks.cta,
    },
    salesPage: {
      ...normalizeSalesExtras(data.salesPage),
      headline: data.salesPage?.headline || fallback.salesPage.headline,
      subheadline: data.salesPage?.subheadline || fallback.salesPage.subheadline,
      sections:
        Array.isArray(data.salesPage?.sections) && data.salesPage.sections.length
          ? data.salesPage.sections.slice(0, 8).map((section, index) => ({
              title: section?.title || fallback.salesPage.sections[index]?.title || `Seção ${index + 1}`,
              body: section?.body || fallback.salesPage.sections[index]?.body || fallback.promise,
            }))
          : fallback.salesPage.sections,
      cta: data.salesPage?.cta || fallback.salesPage.cta,
    },
    landingSections:
      Array.isArray(data.landingSections) && data.landingSections.length
        ? data.landingSections.slice(0, 9)
        : fallback.landingSections,
    prompts: Array.isArray(data.prompts) && data.prompts.length ? data.prompts.slice(0, 6) : fallback.prompts,
    ...(data.format ? { format: data.format } : {}),
    ...(data.intro ? { intro: data.intro } : {}),
    ...(data.closing ? { closing: data.closing } : {}),
    ...(spanish ? { language: "es" as const, market: "latam" as const } : {}),
    ...(data.resumoPt ? { resumoPt: data.resumoPt } : {}),
    ...(data.ads?.length ? { ads: data.ads } : {}),
    ...(data.videoScripts?.length ? { videoScripts: data.videoScripts } : {}),
    ...(data.pack?.items?.length ? { pack: data.pack } : {}),
  };

  return spanish ? normalized : sanitizeProductLanguage(normalized);
}

function professionalizeText(value: string) {
  return value
    .replace(/\bChecklist final para o aluno saber exatamente quando esta pronto para vender\b/gi, "Checklist final para confirmar que a entrega está pronta para vender")
    .replace(/\bEscreva o objetivo principal do aluno\b/gi, "Defina o objetivo principal da entrega")
    .replace(/\bo aluno precisa entender\b/gi, "e preciso entender")
    .replace(/\bA entrega central deve guiar o aluno\b/gi, "A entrega central deve conduzir a execução")
    .replace(/\bpara o aluno concluir\b/gi, "para aplicar")
    .replace(/\bdo aluno\b/gi, "da entrega")
    .replace(/\bpara o aluno\b/gi, "para aplicar")
    .replace(/\bo aluno\b/gi, "a pessoa")
    .replace(/\baluno\b/gi, "pessoa");
}

function sanitizeProductLanguage(product: ProductResult): ProductResult {
  return {
    ...product,
    title: professionalizeText(product.title),
    subtitle: professionalizeText(product.subtitle),
    promise: professionalizeText(product.promise),
    modules: product.modules.map(professionalizeText),
    productBlueprint: product.productBlueprint.map(professionalizeText),
    productContent: product.productContent.map((block) => ({
      ...block,
      title: professionalizeText(block.title),
      body: professionalizeText(block.body),
      task: professionalizeText(block.task),
    })),
    copyBlocks: {
      hook: professionalizeText(product.copyBlocks.hook),
      headline: professionalizeText(product.copyBlocks.headline),
      bullets: product.copyBlocks.bullets.map(professionalizeText),
      cta: professionalizeText(product.copyBlocks.cta),
    },
    salesPage: {
      ...product.salesPage,
      headline: professionalizeText(product.salesPage.headline),
      subheadline: professionalizeText(product.salesPage.subheadline),
      sections: product.salesPage.sections.map((section) => ({
        title: professionalizeText(section.title),
        body: professionalizeText(section.body),
      })),
      cta: professionalizeText(product.salesPage.cta),
    },
    landingSections: product.landingSections.map(professionalizeText),
    prompts: product.prompts.map(professionalizeText),
  };
}

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [mode, setMode] = useState<"login" | "forgot" | "set-password">("login");
  const [linkToken, setLinkToken] = useState("");
  const [loginNotice, setLoginNotice] = useState("");
  const [name, setName] = useState("Usuário");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginFailed, setLoginFailed] = useState(false);
  const [sessionToken, setSessionToken] = useState(() =>
    typeof window === "undefined" ? "" : window.localStorage.getItem(sessionKey) || "",
  );
  const [accessStatus, setAccessStatus] = useState<AccessStatus>("pending");
  const [niche, setNiche] = useState("marmita fit");
  const [audience, setAudience] = useState("pessoas que querem vender comida saudável");
  const [productType, setProductType] = useState(productTypes[0]);
  const [tone, setTone] = useState(toneOptions[0]);
  const [trendSearch, setTrendSearch] = useState("");
  const [trendCategory, setTrendCategory] = useState("Todos");
  const [trendOpportunities, setTrendOpportunities] = useState<TrendProduct[]>(trendProducts);
  const [trendOpportunitiesLatam, setTrendOpportunitiesLatam] = useState<TrendProduct[]>([]);
  const [panelUpdates, setPanelUpdates] = useState<PanelUpdate[]>([]);
  const [goldKits, setGoldKits] = useState<Record<string, GoldKit>>({});
  const [selectedTrendProduct, setSelectedTrendProduct] = useState<TrendProduct | null>(null);
  const [productBrief, setProductBrief] = useState("");
  const [studentProductInfo, setStudentProductInfo] = useState("");
  const [activeView, setActiveView] = useState<ActiveView>("inicio");
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickNiche, setQuickNiche] = useState("");
  const [accessExpiresAt, setAccessExpiresAt] = useState("");
  const [trailFlags, setTrailFlags] = useState<Record<string, boolean>>(() =>
    typeof window === "undefined" ? {} : readTrail(),
  );
  const [copyMode, setCopyMode] = useState<"video" | "ad">("ad");
  const [copyBrief, setCopyBrief] = useState("");
  const [result, setResult] = useState<ProductResult | null>(() =>
    buildProduct("marmita fit", productTypes[0], "pessoas que querem vender comida saudável", toneOptions[0]),
  );
  const [currentProjectId, setCurrentProjectId] = useState("");
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>([]);
  const [recentCutoff] = useState(() => Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [usage, setUsage] = useState<UsageState>({
    productsUsed: 0,
    productsLimit: 5,
    copyEditsPerProductLimit: 5,
    copyUsage: {},
  });
  const [copiedLabel, setCopiedLabel] = useState("");
  const [packageError, setPackageError] = useState("");
  const [sheetCount, setSheetCount] = useState(0);
  const [activeGeneration, setActiveGeneration] = useState<"product" | "copy" | null>(null);
  const [, setGenerationSource] = useState("Rascunho rápido");
  const [lastPackageName, setLastPackageName] = useState("");

  const canAccess = accessStatus === "active";
  // "Produtos em dólar" usa as mesmas telas de nichos e de pedido, com a lista e o idioma da América Latina.
  const isLatam = activeView === "radarLatam" || activeView === "geradorLatam";
  const visibleTrends = isLatam ? trendOpportunitiesLatam : trendOpportunities;

  const trendCategories = useMemo(() => {
    return ["Todos", ...Array.from(new Set(visibleTrends.map((product) => product.category)))];
  }, [visibleTrends]);

  const filteredTrendProducts = useMemo(() => {
    const query = trendSearch.trim().toLowerCase();

    return visibleTrends.filter((product) => {
      const matchesCategory = trendCategory === "Todos" || product.category === trendCategory;
      const matchesSearch =
        !query ||
        product.title.toLowerCase().includes(query) ||
        product.niche.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query) ||
        product.audience.toLowerCase().includes(query) ||
        product.angle.toLowerCase().includes(query) ||
        (product.promise || "").toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [trendCategory, visibleTrends, trendSearch]);

  const lockedTrendCards = useMemo(() => Array.from({ length: 6 }, (_, index) => index), []);

  const recentSavedProjects = useMemo(() => {
    return savedProjects.filter((project) => {
      if (!project.created_at) return true;
      const createdAt = new Date(project.created_at).getTime();
      return Number.isNaN(createdAt) || createdAt >= recentCutoff;
    });
  }, [recentCutoff, savedProjects]);

  const statusCopy = useMemo(() => {
    if (accessStatus === "active") {
      return {
        label: "Acesso ativo",
        text: `Produtos neste mês: ${usage.productsUsed}/${usage.productsLimit}. Alterações por produto: ${usage.copyEditsPerProductLimit}.`,
      };
    }

    if (accessStatus === "pending") {
      return {
        label: "Pagamento pendente",
        text: "Seu acesso será liberado assim que a compra for confirmada.",
      };
    }

    if (accessStatus === "expired") {
      return {
        label: "Acesso expirado",
        text: "O período de acesso terminou.",
      };
    }

    return {
      label: "Acesso bloqueado",
      text: "O acesso foi bloqueado por cancelamento, reembolso ou revisão.",
    };
  }, [accessStatus, usage.copyEditsPerProductLimit, usage.productsLimit, usage.productsUsed]);

  // Caminho do aluno em 5 passos. "Colocar à venda" e "Divulgar" leem o que ele marcou na lista de lançamento.
  const trailSteps = useMemo(() => {
    const hasProject = savedProjects.length > 0 || usage.productsUsed > 0;
    const launch = typeof window === "undefined" || activeView !== "inicio" ? {} : readLaunchDone(email);
    const onSale = launchSaleItems.every((id) => launch[id]);

    return [
      { id: "radar", label: "Escolher o que vender", done: Boolean(trailFlags.radar) || hasProject },
      { id: "pedido", label: "Fazer o pedido", done: hasProject },
      { id: "pacote", label: "Receber e baixar", done: hasProject && (Boolean(trailFlags.pacote) || Boolean(lastPackageName)) },
      { id: "venda", label: "Colocar à venda", done: hasProject && onSale },
      { id: "divulgar", label: "Divulgar", done: hasProject && Boolean(launch[launchAdsItem]) },
    ];
  }, [activeView, email, lastPackageName, savedProjects.length, trailFlags, usage.productsUsed]);

  const trailCurrent = trailSteps.findIndex((step) => !step.done);
  const lastProject = savedProjects[0];
  const nextStep = {
    pacote: { title: "Seu produto está pronto", text: "Abra, leia do começo ao fim e baixe os arquivos.", label: "Abrir o produto" },
    venda: { title: "Continue de onde parou", text: "Falta colocar seu produto à venda.", label: "Colocar à venda" },
    divulgar: { title: "Falta divulgar", text: "Seu produto já está à venda. Agora mostre para as pessoas certas.", label: "Divulgar" },
    fim: { title: "Seu produto está no ar", text: "Crie mais imagens e textos para continuar divulgando.", label: "Continuar divulgando" },
  }[(trailSteps[trailCurrent]?.id || "fim") as "pacote" | "venda" | "divulgar" | "fim"];
  const firstName = name.trim().split(/\s+/)[0] || "";
  const productsLeft = Math.max(usage.productsLimit - usage.productsUsed, 0);
  const expiresLabel = accessExpiresAt ? new Date(accessExpiresAt).toLocaleDateString("pt-BR") : "";

  useEffect(() => {
    if (lastPackageName) saveTrail({ ...readTrail(), pacote: true });
  }, [lastPackageName]);

  // Criativos de um projeto com Lâmpada de Ouro: anúncios salvos na edição + fotos já guardadas (sem chave, sem custo).
  const currentGold = (savedProjects.find((project) => project.id === currentProjectId)?.payload as { premium?: { ads?: GoldKit["ads"] } } | undefined)?.premium;
  const goldRequested = useRef(new Set<string>());
  useEffect(() => {
    const ads = typeof currentGold === "object" ? currentGold.ads : undefined;
    if (activeView !== "criativos" || !currentProjectId || !ads?.length || goldKits[currentProjectId] || !sessionToken) return;
    if (goldRequested.current.has(currentProjectId)) return;
    const projectId = currentProjectId;
    goldRequested.current.add(projectId);
    Promise.all(
      [...new Set(ads.map((ad) => ad.photo))].map((photoId) =>
        fetch("/api/premium/image", {
          method: "POST",
          headers: { Authorization: `Bearer ${sessionToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ projectId, photoId }),
        })
          .then((response) => (response.ok ? response.blob() : null))
          .then((blob): [string, string] => [photoId, blob ? URL.createObjectURL(blob) : ""])
          .catch((): [string, string] => [photoId, ""]),
      ),
    ).then((list) => setGoldKits((current) => ({ ...current, [projectId]: { photos: Object.fromEntries(list.filter(([, url]) => url)), ads } })));
  }, [activeView, currentProjectId, currentGold, goldKits, sessionToken]);

  async function authenticatedJson(path: string, init: RequestInit = {}) {
    const response = await fetch(path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sessionToken}`,
        ...(init.headers || {}),
      },
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Ação indisponível.");
    }

    return data;
  }

  async function loadAccount(token: string) {
    const response = await fetch("/api/auth/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Sessão invalida.");
    }

    // Aluno de uma área de membros sem acesso ao Painel: segue para a área dele.
    if (data.redirect) {
      window.localStorage.removeItem(sessionKey);
      window.location.replace(data.redirect);
      return;
    }

    setName(data.user.name || data.profile.name || "Usuário");
    setEmail(data.user.email);
    setAccessStatus(data.profile.access_status);
    setAccessExpiresAt(data.profile.access_expires_at || "");
    setUsage(data.usage);
    setSavedProjects(data.projects);
    if (Array.isArray(data.trends) && data.trends.length) {
      setTrendOpportunities(data.trends);
    }
    if (Array.isArray(data.trendsLatam)) {
      setTrendOpportunitiesLatam(data.trendsLatam);
    }
    if (Array.isArray(data.updates)) {
      setPanelUpdates(data.updates);
    }
    setIsLoggedIn(true);

    if (data.projects?.[0]) {
      const fallback = buildProduct(niche, productType, audience, tone);
      setCurrentProjectId(data.projects[0].id);
      setResult(normalizeAiProduct(data.projects[0].payload, fallback));
    }
  }

  function updateSavedProject(project: SavedProject) {
    setSavedProjects((projects) => [project, ...projects.filter((item) => item.id !== project.id)].slice(0, 12));
  }

  useEffect(() => {
    // Link de convite/recuperacao tem prioridade sobre a sessao salva.
    if (!sessionToken || window.location.hash.includes("access_token")) return;

    const timer = window.setTimeout(() => {
      loadAccount(sessionToken).catch(() => {
        window.localStorage.removeItem(sessionKey);
        setSessionToken("");
        setIsLoggedIn(false);
      });
    }, 0);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Links do Supabase (convite apos a compra ou recuperacao) chegam com o token no hash.
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const linkError = params.get("error_description");
    const token = params.get("access_token");
    const type = params.get("type");

    if (!linkError && !token) return;

    window.history.replaceState(null, "", window.location.pathname);

    const timer = window.setTimeout(() => {
      if (linkError) {
        setMode("forgot");
        setLoginError("Este link expirou ou já foi usado. Informe seu email para receber um novo.");
        return;
      }

      if (token && (type === "invite" || type === "recovery")) {
        setLinkToken(token);
        setMode("set-password");
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!copiedLabel || activeGeneration) return;

    const timer = window.setTimeout(() => {
      setCopiedLabel("");
    }, 3800);

    return () => window.clearTimeout(timer);
  }, [activeGeneration, copiedLabel]);

  async function submitAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();

    setLoginError("");
    setLoginNotice("");
    setLoginFailed(false);

    try {
      if (mode === "forgot") {
        if (!cleanEmail) throw new Error("Informe seu email.");

        const response = await fetch("/api/auth/recover", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: cleanEmail }),
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || "Não foi possível enviar o link.");

        setLoginNotice(data.message);
        return;
      }

      if (mode === "set-password") {
        if (password.length < 8) throw new Error("A senha precisa ter pelo menos 8 caracteres.");
        if (password !== passwordConfirm) throw new Error("As senhas não conferem.");

        const response = await fetch("/api/auth/password", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${linkToken}` },
          body: JSON.stringify({ password }),
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || "Não foi possível salvar a senha.");

        window.localStorage.setItem(sessionKey, linkToken);
        setSessionToken(linkToken);
        setLinkToken("");
        setPassword("");
        setPasswordConfirm("");
        setMode("login");
        await loadAccount(linkToken);
        return;
      }

      if (!cleanEmail || !password.trim()) {
        throw new Error("Preencha email e senha para acessar.");
      }

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const data = await response.json();

      if (!response.ok) {
        setLoginFailed(true);
        throw new Error(data.error || "Não foi possível acessar.");
      }

      if (data.redirect) {
        window.location.replace(data.redirect as string);
        return;
      }

      const token = data.session.accessToken as string;
      window.localStorage.setItem(sessionKey, token);
      setSessionToken(token);
      setName(data.user.name || "Usuário");
      setEmail(cleanEmail);
      await loadAccount(token);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Erro ao acessar.");
    }
  }

  function generateProduct() {
    const nextResult = buildProduct(niche, productType, audience, tone);
    setResult(nextResult);
    setGenerationSource("Rascunho rápido");
    setActiveView("produto");
  }

  async function generateProductWithAi() {
    if (!sessionToken) {
      setCopiedLabel("Faça login para criar produtos");
      return;
    }

    setActiveGeneration("product");
    setCopiedLabel("Criando produto completo...");
    const fullProductBrief = [
      productBrief,
      studentProductInfo.trim() ? `Informações extras do projeto:\n${studentProductInfo.trim()}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      const data = await authenticatedJson("/api/generate/product", {
        method: "POST",
        body: JSON.stringify({ niche, audience, productType, tone, productBrief: fullProductBrief, language: isLatam ? "es" : "pt" }),
      });
      const product = normalizeAiProduct(data.product, buildProduct(niche, productType, audience, tone));
      setResult(product);
      setCurrentProjectId(data.project.id);
      setUsage(data.usage);
      setSavedProjects((projects) => [data.project, ...projects.filter((project) => project.id !== data.project.id)].slice(0, 12));
      setGenerationSource(data.source === "internal" ? "Criação concluída" : "Criação automática concluída");
      setActiveView("produto");
      await deliverPackage(product, data.project.id, undefined, "Produto completo criado e pacote baixado");
    } catch (error) {
      setGenerationSource("Rascunho rápido");
      setCopiedLabel(error instanceof Error ? error.message.slice(0, 120) : "Erro ao gerar com IA");
    } finally {
      setActiveGeneration(null);
    }
  }

  async function generateCopyWithAi() {
    if (!currentProjectId) {
      setCopiedLabel("Crie ou abra um produto antes de alterar os textos");
      return;
    }

    setActiveGeneration("copy");
    setCopiedLabel("Escrevendo os textos...");

    try {
      const data = await authenticatedJson("/api/generate/copy", {
        method: "POST",
        body: JSON.stringify({ projectId: currentProjectId, audience, tone, copyBrief }),
      });
      data.project.payload = sanitizeProductLanguage(data.project.payload);
      setResult(data.project.payload);
      setUsage(data.usage);
      updateSavedProject(data.project);
      setGenerationSource("Copy criada com automação");
      setCopiedLabel("Textos criados");
      setActiveView("copy");
    } catch (error) {
      setCopiedLabel(error instanceof Error ? error.message.slice(0, 120) : "Erro ao criar os textos");
    } finally {
      setActiveGeneration(null);
    }
  }

  function applyTrendProduct(product: TrendProduct) {
    if (!canAccess) {
      setCopiedLabel("Acesso aguardando confirmação");
      return;
    }

    setNiche(product.niche);
    setAudience(product.audience);
    setProductType(product.productType);
    setTone("Direto e popular");
    setProductBrief(getOpportunityBrief(product));
    setResult(buildProduct(product.niche, product.productType, product.audience, "Direto e popular"));
    setGenerationSource("Oportunidade aplicada do radar");
    setSelectedTrendProduct(null);
    setCopiedLabel("Ideia levada para o pedido");
    goTo(isLatam ? "geradorLatam" : "gerador");
    if (!trailFlags.radar) {
      const nextTrail = { ...trailFlags, radar: true };
      setTrailFlags(nextTrail);
      saveTrail(nextTrail);
    }
  }

  function selectSavedProject(projectId: string, view: ActiveView = "copy") {
    const project = savedProjects.find((item) => item.id === projectId);
    if (!project) return;

    setPackageError("");
    setCurrentProjectId(project.id);
    setResult(sanitizeProductLanguage(project.payload));
    setActiveView(view);
  }

  async function copyText(label: string, value: string) {
    await window.navigator.clipboard.writeText(value);
    setCopiedLabel(label);
  }

  // Monta e baixa o pacote. Se o PDF falhar, o produto continua salvo e o aviso fica na tela até dar certo.
  async function deliverPackage(product: ProductResult, projectId: string, oferta: OfertaConfig | undefined, doneLabel: string) {
    setPackageError("");
    try {
      const bundle = await buildProjectBundle(product, sessionToken, oferta, projectId || undefined, (done, total) =>
        setCopiedLabel(`Preparando as artes do pack: ${done} de ${total}`),
      );
      downloadBlob(bundle.blob, bundle.filename);
      setLastPackageName(bundle.filename);
      setCopiedLabel(packedLabel(doneLabel, bundle.packMissing));
    } catch (error) {
      console.warn("Pacote não baixou.", error);
      setPackageError(pdfErrorMessage);
      setCopiedLabel("O PDF não saiu agora. Espere um minuto e baixe de novo.");
    }
  }

  async function downloadProject() {
    if (!result) return;

    setCopiedLabel("Preparando o pacote...");
    await deliverPackage(result, currentProjectId, readOferta(currentProjectId), "Pacote do projeto baixado");
  }

  async function downloadSalesPage(oferta: OfertaConfig) {
    if (!result) return;
    const html = buildSalesPage(result, oferta, await productCoverPhoto(result));
    downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), `${slugify(result.title)}-pagina.html`);
    setCopiedLabel("Página de vendas baixada");
  }

  function goTo(view: ActiveView) {
    setActiveView(view);
    setMenuOpen(false);
    // Trocar entre Brasil e América Latina limpa o filtro de categoria (as categorias mudam).
    if ((view === "radarLatam") !== (activeView === "radarLatam")) setTrendCategory("Todos");
    if (view === "radar" && !trailFlags.radar) {
      const nextTrail = { ...trailFlags, radar: true };
      setTrailFlags(nextTrail);
      saveTrail(nextTrail);
    }
    window.scrollTo({ top: 0 });
  }

  function continueTrail() {
    const step = trailSteps[trailCurrent]?.id;
    if (!lastProject) goTo("gerador");
    else if (step === "pacote") selectSavedProject(lastProject.id, "produto");
    else if (step === "venda") goTo("lancamento");
    else selectSavedProject(lastProject.id, "criativos");
  }

  function startOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = quickNiche.trim();
    if (value) setNiche(value);
    goTo("gerador");
  }

  async function downloadSavedProject(project: SavedProject) {
    setCopiedLabel("Preparando o pacote...");
    await deliverPackage(sanitizeProductLanguage(project.payload), project.id, readOferta(project.id), "Pacote do projeto baixado");
  }

  function logout() {
    window.localStorage.removeItem(sessionKey);
    setSessionToken("");
    setIsLoggedIn(false);
  }

  if (!isLoggedIn || mode === "set-password") {
    return (
      <main className="pn pi-login">
        <form className="pi-login-card" onSubmit={submitAccess}>
          <p className="pi-eyebrow">
            <LampMark />
            Método Gênio
          </p>
          <h1>
            {mode === "login" && "Bem-vindo de volta"}
            {mode === "forgot" && "Recuperar acesso"}
            {mode === "set-password" && "Defina sua senha"}
          </h1>
          <p className="pi-sub">
            {mode === "login" && "Entre para fazer seu próximo pedido."}
            {mode === "forgot" && "Informe seu e-mail e enviaremos um link para criar uma nova senha."}
            {mode === "set-password" && "Crie uma senha para acessar o painel."}
          </p>

          {mode !== "set-password" && (
            <label className="pi-field">
              <span>E-mail</span>
              <div className="pi-input">
                <Icon name="mail" />
                <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" placeholder="seu@email.com" />
              </div>
            </label>
          )}
          {mode !== "forgot" && (
            <label className="pi-field">
              <span>{mode === "set-password" ? "Nova senha" : "Senha"}</span>
              <div className="pi-input">
                <Icon name="lock" />
                <input
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  type="password"
                  autoComplete={mode === "set-password" ? "new-password" : "current-password"}
                  placeholder="••••••••"
                />
              </div>
            </label>
          )}
          {mode === "set-password" && (
            <label className="pi-field">
              <span>Confirme a senha</span>
              <div className="pi-input">
                <Icon name="lock" />
                <input
                  value={passwordConfirm}
                  onChange={(event) => setPasswordConfirm(event.target.value)}
                  type="password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                />
              </div>
            </label>
          )}
          {loginError && <p className="form-error">{loginError}</p>}
          {loginNotice && <p className="form-notice">{loginNotice}</p>}
          {mode === "login" && loginFailed && (
            <div className="pi-not-student">
              <p>
                <strong>Já é aluno?</strong> Use &quot;Esqueci minha senha&quot; logo abaixo com o e-mail da compra.
              </p>
              <p>
                <strong>Ainda não é aluno?</strong> O painel é exclusivo de quem tem o Método Gênio.
              </p>
              <a className="pi-btn-ghost" href="/metodo-genio?utm_source=painel&utm_medium=login&utm_campaign=metodo-genio&utm_content=erro-login">
                Conhecer o Método Gênio
                <Icon name="arrow" />
              </a>
            </div>
          )}

          <button className="pi-btn-main" type="submit">
            {mode === "login" && "Entrar no painel"}
            {mode === "forgot" && "Enviar link"}
            {mode === "set-password" && "Salvar senha e entrar"}
            <Icon name="arrow" />
          </button>

          <div className="pi-login-links">
            {mode === "login" && (
              <button type="button" className="pi-link" onClick={() => { setMode("forgot"); setLoginError(""); setLoginNotice(""); }}>
                Esqueci minha senha
              </button>
            )}
            {mode === "forgot" && (
              <button type="button" className="pi-link" onClick={() => { setMode("login"); setLoginError(""); setLoginNotice(""); }}>
                Voltar para o login
              </button>
            )}
          </div>

          <p className="pi-secure">
            <Icon name="shield" />
            Acesso exclusivo para quem tem o Método Gênio
          </p>
          {mode === "login" && (
            <p className="pi-join">
              Ainda não é aluno? <a href="/metodo-genio?utm_source=painel&utm_medium=login&utm_campaign=metodo-genio&utm_content=link-rodape-login">Conheça o Método Gênio</a>
            </p>
          )}
        </form>
      </main>
    );
  }

  return (
    <main className="pn pi-shell">
      <aside className={`pi-side ${menuOpen ? "open" : ""}`}>
        <div className="pi-brand">
          <strong>Método Gênio</strong>
          <button type="button" className="pi-side-close" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}>
            <Icon name="close" />
          </button>
        </div>

        <nav className="pi-nav" aria-label="Navegação principal">
          {menuGroups.map((group) => (
            <div key={group.title || "principal"}>
              {group.title && <p className="pi-sec">{group.title}</p>}
              {group.items.map((item) => (
                <button
                  className={activeView === item.id || (item.id === "arquivos" && activeView === "produto") ? "on" : ""}
                  aria-current={activeView === item.id ? "page" : undefined}
                  key={item.id}
                  onClick={() => goTo(item.id)}
                  type="button"
                >
                  <Icon name={item.icon} />
                  {item.label}
                </button>
              ))}
            </div>
          ))}
          <div>
            <p className="pi-sec">Ajuda</p>
            <button className={activeView === "mentor" ? "on" : ""} onClick={() => goTo("mentor")} type="button">
              <Icon name="chat" />
              Tirar dúvidas
            </button>
            <a href={lessonsUrl} target="_blank" rel="noreferrer">
              <Icon name="play" />
              Aulas
              <span className="pi-ext">
                <Icon name="external" />
              </span>
            </a>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                window.dispatchEvent(new Event(OPEN_SUGGEST_EVENT));
              }}
            >
              <Icon name="send" />
              Sugerir melhoria
            </button>
            <a href="/manual" target="_blank" rel="noreferrer">
              <Icon name="doc" />
              Manual das aulas
              <span className="pi-ext">
                <Icon name="external" />
              </span>
            </a>
          </div>
        </nav>

        <div className={`pi-status ${accessStatus}`}>
          <p className="pi-status-row">
            <span className="pi-dot" />
            {statusCopy.label}
          </p>
          {canAccess ? (
            <>
              {expiresLabel && <small>Válido até {expiresLabel}</small>}
              <div className="pi-meter">
                <span>Produtos este mês</span>
                <b>{usage.productsUsed}/{usage.productsLimit}</b>
              </div>
              <div className="pi-bar">
                <i style={{ width: `${Math.min((usage.productsUsed / Math.max(usage.productsLimit, 1)) * 100, 100)}%` }} />
              </div>
            </>
          ) : (
            <small>{statusCopy.text}</small>
          )}
        </div>

        <div className="pi-user">
          <span className="pi-avatar">{(firstName || email || "?").charAt(0).toUpperCase()}</span>
          <div>
            <strong>{firstName || "Minha conta"}</strong>
            <small>{email}</small>
          </div>
          <button type="button" onClick={logout} aria-label="Sair" title="Sair">
            <Icon name="logout" />
          </button>
        </div>
      </aside>

      {menuOpen && <button type="button" className="pi-scrim" aria-label="Fechar menu" onClick={() => setMenuOpen(false)} />}

      <section className="pi-main">
        <header className="pi-top">
          <button type="button" className="pi-burger" aria-label="Abrir menu" onClick={() => setMenuOpen(true)}>
            <Icon name="menu" />
          </button>
          <div className="pi-mbrand">
            Método Gênio
          </div>
          <div className="pi-grow" />
          <PanelUpdates updates={panelUpdates} email={email} token={sessionToken} onGo={(view) => view in viewLabels && goTo(view as ActiveView)} />
          {!canAccess && (
            <span className="pi-pill pi-live inactive">
              <span className="pi-dot" />
              {statusCopy.label}
            </span>
          )}
        </header>

        <div className="pi-content">
        {!canAccess && (
          <section className="blocked-state" aria-live="polite">
            <h2>{statusCopy.label}</h2>
            <p>{statusCopy.text}</p>
            <p>Se você acredita que seu acesso deveria estar ativo, aguarde a confirmação da compra ou fale com o suporte.</p>
          </section>
        )}

        {activeView === "inicio" && (
          <div className="pi-home">
            <h1>{lastProject ? nextStep.title : "Vamos criar seu primeiro produto"}</h1>
            <p className="pi-home-sub">{lastProject ? nextStep.text : "Escreva a sua ideia ou escolha uma pronta mais abaixo."}</p>

            <section className={`pi-now ${lastProject ? "has-product" : ""}`} aria-label="Próximo passo">
              {lastProject ? (
                <>
                  <div className="pi-now-cover" aria-hidden="true">
                    <ProductCover product={lastProject.payload} />
                  </div>
                  <div className="pi-now-text">
                    <h2>{lastProject.title}</h2>
                    <p>
                      Produto, página e textos prontos
                      {lastProject.created_at ? `. Criado ${formatRelativeDate(lastProject.created_at)}.` : "."}
                    </p>
                    <button type="button" className="pi-btn-main" onClick={continueTrail}>
                      {nextStep.label}
                    </button>
                  </div>
                </>
              ) : (
                <form className="pi-now-text" onSubmit={startOrder}>
                  <label htmlFor="pi-ideia">O que você quer vender?</label>
                  <input
                    id="pi-ideia"
                    required
                    value={quickNiche}
                    onChange={(event) => setQuickNiche(event.target.value)}
                    placeholder="Ex.: receitas de bolo de pote"
                  />
                  <button type="submit" className="pi-btn-main">
                    Continuar
                  </button>
                </form>
              )}
              <ol className="pi-path" aria-label="Seu caminho">
                {trailSteps.map((step, index) => (
                  <li key={step.id} className={step.done ? "done" : index === trailCurrent ? "now" : ""} aria-current={index === trailCurrent ? "step" : undefined}>
                    <span>{step.done ? <Icon name="check" /> : index + 1}</span>
                    {step.label}
                  </li>
                ))}
              </ol>
            </section>

            {canAccess && trendOpportunities.length > 0 && (
              <>
                <div className="pi-h2-row">
                  <h2 className="pi-h2">{lastProject ? "Ideias para o próximo" : "Ou comece por uma destas"}</h2>
                  <button type="button" onClick={() => goTo("radar")}>Ver todas</button>
                </div>
                <div className="pi-ideas">
                  {trendOpportunities.slice(0, 4).map((product) => (
                    <button type="button" key={product.title} onClick={() => applyTrendProduct(product)}>
                      <small>{displayText(product.category)}</small>
                      <strong>{product.title}</strong>
                      <span>Usar esta ideia</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {savedProjects.length > 1 && (
              <>
                <div className="pi-h2-row">
                  <h2 className="pi-h2">Outros produtos seus</h2>
                  <button type="button" onClick={() => goTo("arquivos")}>Ver todos</button>
                </div>
                <div className="pi-files-list">
                  {savedProjects.slice(1, 4).map((project) => (
                    <div className="pi-file" key={project.id}>
                      <div className="pi-file-info">
                        <strong>{project.title}</strong>
                        <small>{project.created_at ? `Criado ${formatRelativeDate(project.created_at)}` : "Pronto para baixar"}</small>
                      </div>
                      <div className="pi-file-actions">
                        <button type="button" className="pi-btn-soft" onClick={() => selectSavedProject(project.id, "produto")}>
                          Abrir
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {canAccess && activeView === "criativos" && (
          <section className="pi-view">
            <header className="pi-view-head">
              <div>
                <h2>Imagens para anunciar</h2>
                <p>Imagens, carrossel e vídeo para anunciar o produto, sem gravar e sem aparecer. Escolha o produto, ajuste a cor e baixe.</p>
              </div>
            </header>
            <div className="pi-card pi-cr-pick">
              <label className="pi-label">
                Produto
                <select value={currentProjectId} onChange={(event) => selectSavedProject(event.target.value, "criativos")}>
                  <option value="">{savedProjects.length ? "Selecione um produto criado" : "Exemplo (crie um produto para usar o seu)"}</option>
                  {recentSavedProjects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {result && (
              <ImageCreatives
                copy={buildCreativeCopy(result, languageOf(result) === "es" ? "" : displayText(productType))}
                captions={buildAdCopies(result).map((ad) => ad.primaryText)}
                product={result}
                projectKey={currentProjectId}
                gold={goldKits[currentProjectId]}
                makeZip={buildZip}
                onCopy={copyText}
              />
            )}
          </section>
        )}

        {canAccess && activeView === "mockup" && (
          <section className="pi-view">
            <header className="pi-view-head">
              <div>
                <h2>Capa em 3D</h2>
                <p>A capa do seu produto impressa, no tablet e no celular, pronta para a página de vendas e para os anúncios. Ajuste o texto e baixe a imagem.</p>
              </div>
            </header>
            <ProductMockup key={currentProjectId || result?.title || "exemplo"} product={result} />
          </section>
        )}

        {canAccess && activeView === "calculadora" && (
          <section className="pi-view">
            <header className="pi-view-head">
              <div>
                <h2>Calculadora de lucro</h2>
                <p>Descubra quanto sobra por venda, o custo por venda máximo nos anúncios e quantas vendas por dia você precisa para bater a meta.</p>
              </div>
            </header>
            <ProfitCalculator onOpenLaunch={() => goTo("lancamento")} />
          </section>
        )}

        {canAccess && activeView === "lancamento" && (
          <section className="pi-view">
            <header className="pi-view-head">
              <div>
                <h2>Colocar à venda</h2>
                <p>Do produto pronto ao primeiro anúncio no ar, na ordem certa. Marque cada etapa: o progresso fica salvo neste aparelho.</p>
              </div>
            </header>
            <LaunchChecklist userKey={email} onNavigate={goTo} />
          </section>
        )}

        {canAccess && (
          <section className={`pi-view view-panel ${activeView === "mentor" ? "" : "is-hidden"}`}>
            <header className="pi-view-head">
              <div>
                <h2>Tirar dúvidas</h2>
                <p>Tire dúvidas sobre o seu produto, preço, página, anúncios e vendas. Respostas curtas e práticas, na hora.</p>
              </div>
            </header>
            <MentorChat
              userKey={email}
              request={authenticatedJson}
              active={activeView === "mentor"}
              context={currentProjectId && result ? { title: result.title, promise: result.promise, niche, audience } : {}}
            />
          </section>
        )}

        {activeView === "ouro" && canAccess && (
          <section className="pi-view view-panel">
            <header className="pi-view-head">
              <div>
                <h2>Lâmpada de Ouro</h2>
                <p>Seu produto reescrito por uma IA mais forte, com fotos reais e diagramação de designer. As fotos também viram fundo dos seus criativos.</p>
              </div>
            </header>
            <GoldLamp
              token={sessionToken}
              projects={savedProjects.map((project) => ({ id: project.id, title: project.title, premium: Boolean((project.payload as { premium?: unknown })?.premium) }))}
              currentProjectId={currentProjectId}
              onKit={(projectId, kit) => {
                setGoldKits((current) => ({ ...current, [projectId]: kit }));
                // A lista de projetos passa a saber que este já tem edição de ouro.
                setSavedProjects((projects) =>
                  projects.map((project) => (project.id === projectId ? { ...project, payload: { ...project.payload, premium: (project.payload as { premium?: unknown }).premium || true } as ProductResult } : project)),
                );
              }}
            />
          </section>
        )}

        <div className={canAccess ? "content-grid single-view" : "content-grid single-view locked"}>
          <section className={`pi-view view-panel ${activeView === "radar" || activeView === "radarLatam" ? "" : "is-hidden"} ${canAccess ? "" : "is-locked"}`} id="tendencias">
            <header className="pi-view-head">
              <div>
                <h2>{isLatam ? "Ideias em espanhol" : "Ideias que vendem"}</h2>
                <p>
                  {isLatam
                    ? "Anúncios em espanhol ativos há mais de 30 dias no México, Colômbia, Argentina, Chile e Peru. O produto sai em espanhol e você vende em dólar."
                    : "Ideias de produtos de até R$ 97. Escolha uma e ela já vai preenchida para o pedido."}
                </p>
              </div>
            </header>

            <div className="pi-toolbar" aria-disabled={!canAccess}>
              <div className="pi-search">
                <Icon name="search" />
                <input
                  value={trendSearch}
                  onChange={(event) => setTrendSearch(event.target.value)}
                  placeholder="Pesquisar: beleza, alimentação, renda extra..."
                  aria-label="Pesquisar oportunidade"
                  disabled={!canAccess}
                />
              </div>
              <div className="pi-filter" role="group" aria-label="Categoria">
                {trendCategories.map((category) => (
                  <button
                    type="button"
                    key={category}
                    className={trendCategory === category ? "on" : ""}
                    onClick={() => setTrendCategory(category)}
                    disabled={!canAccess}
                  >
                    {displayText(category)}
                  </button>
                ))}
              </div>
            </div>

            {canAccess ? (
              <>
                {filteredTrendProducts.length === 0 && (
                  <p className="pi-empty">
                    {isLatam && !visibleTrends.length
                      ? "A primeira coleta da América Latina sai no próximo dia 1º ou 15. Enquanto isso, faça o pedido em espanhol com o assunto que você quiser."
                      : "Nenhuma oportunidade encontrada para essa busca."}
                  </p>
                )}
                <div className="pi-trend-grid">
                  {filteredTrendProducts.map((product) => (
                    <article className="pi-trend" key={product.title}>
                      <div className="pi-trend-top">
                        <div className="pi-tags">
                          <span className={`pi-tag status-${getTrendStatus(product).toLowerCase()}`}>{displayText(getTrendStatus(product))}</span>
                          <span className="pi-tag">{displayText(product.category)}</span>
                        </div>
                        <span className="pi-score" style={{ "--p": product.score } as CSSProperties} aria-label={`Pontuação ${product.score} de 100`}>
                          <b>{product.score}</b>
                        </span>
                      </div>
                      <h3>{product.title}</h3>
                      <p className="pi-trend-promise">{product.promise || product.angle}</p>
                      {hasAdProof(product) && (
                        <p className="pi-trend-proof">
                          <Icon name="trend" />
                          {product.adSignal}
                        </p>
                      )}
                      <dl className="pi-trend-meta">
                        <div>
                          <dt>Formato</dt>
                          <dd>{displayText(product.productType)}</dd>
                        </div>
                        <div>
                          <dt>Preço</dt>
                          <dd>{product.price}</dd>
                        </div>
                        <div className="wide">
                          <dt>Canal</dt>
                          <dd>{displayText(product.channel || "Orgânico + trafego pago")}</dd>
                        </div>
                      </dl>
                      <p className="pi-trend-angle">
                        <Icon name="target" />
                        {product.salesAngle || product.angle}
                      </p>
                      <div className="pi-trend-actions">
                        <button type="button" className="pi-btn-soft" onClick={() => setSelectedTrendProduct(product)}>
                          Ver plano
                        </button>
                        <button type="button" className="pi-btn-grad" onClick={() => applyTrendProduct(product)}>
                          Usar no pedido
                          <Icon name="arrow" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
                {selectedTrendProduct && (
                  <div className="pi-modal" role="dialog" aria-modal="true" aria-label="Plano da oportunidade">
                    <button type="button" className="pi-modal-scrim" aria-label="Fechar" onClick={() => setSelectedTrendProduct(null)} />
                    <div className="pi-modal-card">
                      <div className="pi-modal-head">
                        <div>
                          <p className="pi-kicker">{displayText(getTrendStatus(selectedTrendProduct))} · {selectedTrendProduct.price}</p>
                          <h2>{selectedTrendProduct.title}</h2>
                        </div>
                        <button type="button" className="pi-icon-btn" onClick={() => setSelectedTrendProduct(null)} aria-label="Fechar">
                          <Icon name="close" />
                        </button>
                      </div>
                      <div className="pi-brief-grid">
                        <div>
                          <span>Promessa</span>
                          <p>{selectedTrendProduct.promise || selectedTrendProduct.angle}</p>
                        </div>
                        <div>
                          <span>Público-alvo</span>
                          <p>{selectedTrendProduct.audience}</p>
                        </div>
                        <div>
                          <span>Ângulo de venda</span>
                          <p>{selectedTrendProduct.salesAngle || selectedTrendProduct.angle}</p>
                        </div>
                        <div>
                          <span>Canal recomendado</span>
                          <p>{displayText(selectedTrendProduct.channel || "Orgânico + trafego pago")}</p>
                        </div>
                        <div>
                          <span>Formatos de criativo</span>
                          <p>{(selectedTrendProduct.creativeFormats || [selectedTrendProduct.adSignal]).join(", ")}</p>
                        </div>
                        <div>
                          <span>Página sugerida</span>
                          <p>{selectedTrendProduct.pageType || "Landing curta com prova e checkout"}</p>
                        </div>
                      </div>
                      {hasAdProof(selectedTrendProduct) && (
                        <div className="pi-insight pi-proof">
                          <span><Icon name="trend" />Prova na Biblioteca de Anúncios</span>
                          <p>{selectedTrendProduct.adSignal}</p>
                          {selectedTrendProduct.trendSignal && <p>{selectedTrendProduct.trendSignal}</p>}
                          {selectedTrendProduct.searchSignal && <p>{selectedTrendProduct.searchSignal}</p>}
                        </div>
                      )}
                      <div className="pi-insight">
                        <span><Icon name="star" />Insight estratégico</span>
                        <p>{selectedTrendProduct.strategicInsight || selectedTrendProduct.trendSignal}</p>
                      </div>
                      <div className="pi-tags">
                        {(selectedTrendProduct.tags || ["oportunidade", selectedTrendProduct.category]).map((tag) => (
                          <span className="pi-tag" key={tag}>{displayText(tag)}</span>
                        ))}
                      </div>
                      <div className="pi-modal-actions">
                        <button type="button" className="pi-btn-soft" onClick={() => setSelectedTrendProduct(null)}>
                          Fechar
                        </button>
                        <button type="button" className="pi-btn-grad" onClick={() => applyTrendProduct(selectedTrendProduct)}>
                          Aplicar no pedido
                          <Icon name="arrow" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="pi-locked" aria-live="polite">
                <div className="pi-locked-copy">
                  <span className="pi-ico" style={{ "--c": "var(--pi-amber)" } as CSSProperties}><Icon name="lock" /></span>
                  <h3>Ideias liberadas após a confirmação</h3>
                  <p>As ideias e os planos ficam disponíveis assim que o pagamento for aprovado.</p>
                </div>
                <div className="pi-trend-grid" aria-hidden="true">
                  {lockedTrendCards.map((item) => (
                    <article className="pi-trend pi-trend-ghost" key={item}>
                      <span className="pi-ph short" />
                      <span className="pi-ph title" />
                      <span className="pi-ph" />
                      <span className="pi-ph medium" />
                      <span className="pi-ph button" />
                    </article>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className={`pi-view view-panel ${activeView === "gerador" || activeView === "geradorLatam" ? "" : "is-hidden"}`} id="gerador">
            <header className="pi-view-head">
              <div>
                <h2>{isLatam ? "Pedido em espanhol" : "Faça o seu pedido ao gênio"}</h2>
                <p>
                  {isLatam
                    ? "Escreva em português. Você recebe tudo em espanhol, com preço em dólar, e um resumo em português para entender o produto."
                    : "Responda como se estivesse contando para um amigo. O produto, a página e os textos baixam sozinhos no final."}
                </p>
              </div>
              {canAccess && (
                <span className="pi-quota">
                  <b>{productsLeft}</b> de {usage.productsLimit} pedidos disponíveis este mês
                </span>
              )}
            </header>

            {productBrief && (
              <div className="pi-applied">
                <Icon name="check" />
                <div>
                  <strong>Ideia escolhida</strong>
                  <span>O pedido já está preenchido com ela. Você pode mudar o que quiser.</span>
                </div>
              </div>
            )}

            <div className="pi-order">
              <div className="pi-order-form">
                <div className="pi-card">
                  <p className="pi-step-title"><span>1</span>O que você quer vender?</p>
                  <div className="pi-form-grid">
                    <label className="pi-label">
                      Produto ou assunto
                      <input
                        value={niche}
                        onChange={(event) => {
                          setNiche(event.target.value);
                          setProductBrief("");
                        }}
                        placeholder="Ex.: bolo de pote"
                      />
                    </label>
                    <label className="pi-label">
                      Para quem é?
                      <input
                        value={audience}
                        onChange={(event) => {
                          setAudience(event.target.value);
                          setProductBrief("");
                        }}
                        placeholder="Ex.: mães que querem renda extra"
                      />
                    </label>
                  </div>
                </div>

                <div className="pi-card">
                  <p className="pi-step-title"><span>2</span>Como o produto deve ser?</p>
                  <div className="pi-formats" role="radiogroup" aria-label="Formato do produto">
                    {productTypes.map((type) => (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={productType === type}
                        key={type}
                        className={productType === type ? "on" : ""}
                        onClick={() => setProductType(type)}
                      >
                        <Icon name={productTypeIcons[type] || "doc"} />
                        <strong>{displayText(type)}</strong>
                        <small>{productTypeHints[type]}</small>
                      </button>
                    ))}
                  </div>
                  <p className="pi-sub-label">Jeito de falar</p>
                  <div className="pi-filter" role="radiogroup" aria-label="Tom da comunicação">
                    {toneOptions.map((option) => (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={tone === option}
                        key={option}
                        className={tone === option ? "on" : ""}
                        onClick={() => setTone(option)}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pi-card">
                  <p className="pi-step-title"><span>3</span>Quer pedir mais alguma coisa? <em>opcional</em></p>
                  <textarea
                    className="pi-textarea"
                    value={studentProductInfo}
                    onChange={(event) => setStudentProductInfo(event.target.value)}
                    placeholder="Ex.: entrega simples para iniciantes, com exemplos práticos, sem linguagem técnica e um bônus de cardápio semanal."
                    rows={4}
                    aria-label="Detalhes do pedido"
                  />
                </div>
              </div>

              <aside className="pi-order-side">
                <div className="pi-card pi-summary">
                  <p className="pi-kicker">O que você recebe</p>
                  <h3>{niche.trim() ? `${displayText(productType)}: ${niche.trim()}` : "Escreva o que você quer vender"}</h3>
                  <ul className="pi-files">
                    {packageItems.map((item) => (
                      <li key={item.label}>
                        <Icon name={item.icon} />
                        {item.label}
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="pi-btn-main" onClick={generateProductWithAi} disabled={activeGeneration !== null}>
                    {activeGeneration === "product" ? "Criando..." : "Fazer o pedido"}
                  </button>
                  {!isLatam && (
                    <button type="button" className="pi-btn-text" onClick={generateProduct} disabled={activeGeneration !== null}>
                      Ver um rascunho rápido antes
                    </button>
                  )}
                  {currentProjectId && lastPackageName && (
                    <div className="pi-ready">
                      <div>
                        <strong>Pacote pronto</strong>
                        <span>{lastPackageName}</span>
                      </div>
                      <button type="button" className="pi-dl" onClick={downloadProject} aria-label="Baixar novamente">
                        <Icon name="download" />
                      </button>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </section>

          {result && (
            <>
              <section className={`pi-view view-panel ${activeView === "produto" ? "" : "is-hidden"}`} id="produto">
                <header className="pi-view-head">
                  <div>
                    <h2>{result.title}</h2>
                    <p>{result.subtitle}</p>
                  </div>
                </header>

                {!currentProjectId && (
                  <div className="pi-draft">
                    <Icon name="star" />
                    <p>Esta é uma prévia em rascunho. Faça o pedido para receber o produto completo, com PDF, página de vendas e textos.</p>
                    <button type="button" className="pi-btn-grad" onClick={() => goTo("gerador")}>
                      Fazer o pedido
                    </button>
                  </div>
                )}

                {packageError && (
                  <div className="pi-draft" role="alert">
                    <p>{packageError}</p>
                  </div>
                )}

                <ProductPages product={result} onPages={setSheetCount} />

                <div className="pi-product-hero">
                  <div className="pi-card pi-product-info">
                    <p className="pi-kicker">Promessa</p>
                    <p className="pi-promise">{result.promise}</p>
                    <div className="pi-stats">
                      <div>
                        <b>{result.modules.length}</b>
                        <span>módulos</span>
                      </div>
                      <div>
                        <b>{result.productContent.length}</b>
                        <span>seções de conteúdo</span>
                      </div>
                      <div>
                        <b>{sheetCount || "..."}</b>
                        <span>páginas no PDF</span>
                      </div>
                    </div>
                    <div className="pi-actions">
                      <button type="button" className="pi-btn-grad" onClick={downloadProject}>
                        <Icon name="download" />
                        Baixar tudo
                      </button>
                      {currentProjectId && (
                        <button type="button" className="pi-btn-soft" onClick={() => goTo("lancamento")}>
                          <Icon name="list" />
                          Colocar à venda
                        </button>
                      )}
                      <button type="button" className="pi-btn-soft" onClick={() => goTo("copy")}>
                        <Icon name="chat" />
                        Criar textos
                      </button>
                    </div>
                  </div>
                </div>

                {result.resumoPt && (
                  <div className="pi-card pi-summary-pt">
                    <h3 className="pi-card-title">Resumo em português</h3>
                    <p>{result.resumoPt}</p>
                    <small>O produto, o PDF, a página de vendas, os textos e as imagens estão em espanhol. Na Cakto, crie o produto com a moeda em dólar.</small>
                  </div>
                )}

                {currentProjectId && (
                  <SalesPageSetup key={currentProjectId} projectId={currentProjectId} language={languageOf(result)} onDownload={downloadSalesPage} />
                )}

                <div className="pi-two">
                  <div className="pi-card">
                    <h3 className="pi-card-title">Módulos</h3>
                    <ol className="pi-olist">
                      {result.modules.map((module, index) => (
                        <li key={module}>
                          <span>{String(index + 1).padStart(2, "0")}</span>
                          {module}
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div className="pi-card">
                    <h3 className="pi-card-title">Estrutura da entrega</h3>
                    <ul className="pi-checklist">
                      {result.productBlueprint.map((item) => (
                        <li key={item}>
                          <Icon name="check" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <h3 className="pi-section-title">Conteúdo completo</h3>
                <div className="pi-blocks">
                  {result.productContent.map((block, index) => (
                    <article className="pi-block" key={`${block.title}-${index}`}>
                      <span className="pi-block-n">{String(index + 1).padStart(2, "0")}</span>
                      <div>
                        <h4>{block.title}</h4>
                        <p>{block.body}</p>
                        <p className="pi-block-task">
                          <Icon name="target" />
                          {block.task}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className={`pi-view view-panel ${activeView === "copy" ? "" : "is-hidden"}`} id="copy">
                <header className="pi-view-head">
                  <div>
                    <h2>Textos de venda</h2>
                    <p>Textos de anúncio e, para quem quiser aparecer, roteiros para gravar. As imagens ficam em Imagens para anunciar.</p>
                  </div>
                  {currentProjectId && (
                    <span className="pi-quota">
                      <b>{usage.copyUsage[currentProjectId] || 0}</b> de {usage.copyEditsPerProductLimit} alterações usadas neste produto
                    </span>
                  )}
                </header>

                <div className="pi-card pi-copy-config">
                  <div className="pi-form-grid">
                    <label className="pi-label">
                      Produto
                      <select value={currentProjectId} onChange={(event) => selectSavedProject(event.target.value, "copy")}>
                        <option value="">Selecione um produto criado</option>
                        {recentSavedProjects.map((project) => (
                          <option key={project.id} value={project.id}>
                            {project.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="pi-label">
                      O que você precisa
                      <div className="pi-segment" role="group" aria-label="O que você precisa">
                        <button className={copyMode === "ad" ? "on" : ""} onClick={() => setCopyMode("ad")} type="button">
                          <Icon name="page" />
                          Textos de anúncio
                        </button>
                        <button className={copyMode === "video" ? "on" : ""} onClick={() => setCopyMode("video")} type="button">
                          <Icon name="play" />
                          Roteiros para gravar
                        </button>
                      </div>
                    </div>
                  </div>
                  <label className="pi-label pi-copy-brief">
                    <span>Pedido específico <em>opcional</em></span>
                    <textarea
                      className="pi-textarea"
                      value={copyBrief}
                      onChange={(event) => setCopyBrief(event.target.value)}
                      placeholder="Ex.: texto mais direto, falando de falta de tempo e chamando para o WhatsApp."
                      rows={3}
                    />
                  </label>
                  <div className="pi-actions">
                    <button type="button" className="pi-btn-grad" onClick={generateCopyWithAi} disabled={activeGeneration !== null}>
                      {activeGeneration === "copy" ? "Criando..." : "Criar textos"}
                    </button>
                    <button
                      type="button"
                      className="pi-btn-soft"
                      onClick={() =>
                        copyText(
                          "Textos copiados",
                          copyMode === "video"
                            ? formatVideoCreatives(buildVideoCreatives(result, copyBrief))
                            : formatAdCopies(buildAdCopies(result, copyBrief)),
                        )
                      }
                    >
                      Copiar tudo
                    </button>
                  </div>
                </div>

                {copyMode === "video" ? (
                  <div className="pi-copy-grid">
                    {buildVideoCreatives(result, copyBrief).map((creative, index) => (
                      <article className="pi-copy" key={`${creative.angle}-${index}`}>
                        <div className="pi-copy-head">
                          <div>
                            <span>Criativo {String(index + 1).padStart(2, "0")}</span>
                            <strong>{creative.angle}</strong>
                          </div>
                          <button type="button" className="pi-icon-btn" aria-label="Copiar criativo" onClick={() => copyText("Criativo copiado", formatVideoCreatives([creative]))}>
                            <Icon name="copy" />
                          </button>
                        </div>
                        <dl className="pi-copy-parts">
                          <dt className="c1">Gancho</dt>
                          <dd>{creative.hook}</dd>
                          <dt className="c2">Contexto</dt>
                          <dd>{creative.context}</dd>
                          <dt className="c3">Desenvolvimento</dt>
                          <dd>{creative.development}</dd>
                          <dt className="c4">CTA</dt>
                          <dd>{creative.cta}</dd>
                          <dt className="c5">Texto na tela</dt>
                          <dd>{creative.screenText}</dd>
                        </dl>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="pi-copy-grid">
                    {buildAdCopies(result, copyBrief).map((ad, index) => (
                      <article className="pi-copy" key={`${ad.angle}-${index}`}>
                        <div className="pi-copy-head">
                          <div>
                            <span>Anúncio {String(index + 1).padStart(2, "0")}</span>
                            <strong>{ad.angle}</strong>
                          </div>
                          <button type="button" className="pi-icon-btn" aria-label="Copiar anúncio" onClick={() => copyText("Anúncio copiado", formatAdCopies([ad]))}>
                            <Icon name="copy" />
                          </button>
                        </div>
                        <dl className="pi-copy-parts">
                          <dt className="c1">Texto principal</dt>
                          <dd className="pi-multiline">{ad.primaryText}</dd>
                          <dt className="c2">Título</dt>
                          <dd className="pi-headline">{ad.headline}</dd>
                          <dt className="c3">Descrição</dt>
                          <dd>{ad.description}</dd>
                        </dl>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className={`pi-view view-panel ${activeView === "arquivos" ? "" : "is-hidden"}`} id="arquivos">
                <header className="pi-view-head">
                  <div>
                    <h2>Meus produtos</h2>
                    <p>Abra ou baixe de novo o que você já criou. Cada produto fica disponível por 30 dias.</p>
                  </div>
                </header>

                <div className="pi-usage">
                  <div className="pi-card">
                    <span>Produtos este mês</span>
                    <b>{usage.productsUsed}<small>/{usage.productsLimit}</small></b>
                    <div className="pi-bar">
                      <i style={{ width: `${Math.min((usage.productsUsed / Math.max(usage.productsLimit, 1)) * 100, 100)}%` }} />
                    </div>
                  </div>
                  <div className="pi-card">
                    <span>Alterações de texto neste produto</span>
                    <b>{currentProjectId ? usage.copyUsage[currentProjectId] || 0 : 0}<small>/{usage.copyEditsPerProductLimit}</small></b>
                    <div className="pi-bar">
                      <i style={{ width: `${currentProjectId ? Math.min(((usage.copyUsage[currentProjectId] || 0) / Math.max(usage.copyEditsPerProductLimit, 1)) * 100, 100) : 0}%` }} />
                    </div>
                  </div>
                  <div className="pi-card">
                    <span>Disponibilidade</span>
                    <b>30<small> dias</small></b>
                    <p>para baixar cada pacote</p>
                  </div>
                </div>

                <h3 className="pi-section-title">Seus produtos</h3>
                {savedProjects.length === 0 ? (
                  <div className="pi-card pi-empty-state">
                    <span className="pi-ico" style={{ "--c": "var(--pi-violet)" } as CSSProperties}><Icon name="folder" /></span>
                    <h4>Nenhum produto ainda</h4>
                    <p>Faça o primeiro pedido e ele aparece aqui para baixar quando quiser.</p>
                    <button type="button" className="pi-btn-grad" onClick={() => goTo("gerador")}>
                      Fazer o pedido
                      <Icon name="arrow" />
                    </button>
                  </div>
                ) : (
                  <div className="pi-files-list">
                    {savedProjects.map((project, index) => (
                      <div className={`pi-file ${project.id === currentProjectId ? "on" : ""}`} key={project.id}>
                        <span className={`pi-thumb t${index % 3}`} />
                        <div className="pi-file-info">
                          <strong>{project.title}</strong>
                          <small>
                            Produto completo
                            {languageOf(project.payload) === "es" ? " · espanhol, em dólar" : ""}
                            {project.created_at ? ` · criado ${formatRelativeDate(project.created_at)}` : ""}
                          </small>
                        </div>
                        <div className="pi-file-actions">
                          <button type="button" className="pi-btn-soft" onClick={() => selectSavedProject(project.id, "produto")}>
                            Abrir
                          </button>
                          <button type="button" className="pi-btn-soft pi-hide-xs" onClick={() => selectSavedProject(project.id, "copy")}>
                            Textos
                          </button>
                          <button type="button" className="pi-btn-grad" onClick={() => downloadSavedProject(project)}>
                            <Icon name="download" />
                            <span className="pi-hide-xs">Baixar</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {currentProjectId && result.prompts.length > 0 && (
                  <>
                    <h3 className="pi-section-title">Prompts do produto aberto</h3>
                    <div className="pi-prompts">
                      {result.prompts.map((prompt) => (
                        <button type="button" key={prompt} onClick={() => copyText("Prompt copiado", prompt)}>
                          <span>{prompt}</span>
                          <Icon name="copy" />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </>
          )}
        </div>

        </div>

        {activeGeneration && <GenerationOverlay kind={activeGeneration} />}

        <div className={`toast ${copiedLabel ? "show" : ""} ${activeGeneration ? "working" : ""}`} aria-live="polite">
          <span>{copiedLabel}</span>
          {activeGeneration && (
            <div className="toast-progress" aria-hidden="true">
              <span />
            </div>
          )}
        </div>
      </section>

    </main>
  );
}
