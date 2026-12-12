// Tour do app (coach marks): quando mostrar e quais são os passos. Funções puras; a tela fica em app/membros/chama/Tour.tsx.
// Aparece UMA vez por versão (TOUR_VERSAO) para todo mundo. Subir a versão faz o tour aparecer de novo para todos.

export const TOUR_VERSAO = 1;
export const CHAVE_TOUR = "chama-tour-versao";

/** Lê a versão do tour guardada no aparelho; tolera lixo. */
export function lerTourVersao(bruto: string | null): number {
  const n = Number(bruto);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/** O tour ainda não foi visto (nesta versão), nem neste aparelho nem no perfil? */
export function tourPendente(local: number, servidor: number | undefined, versao = TOUR_VERSAO): boolean {
  return Math.max(local || 0, servidor || 0) < versao;
}

export type TelaDeAbertura = "cena" | "tour" | null;

/** Ordem ao abrir o app: tela prioritária (brasa/apagando/meta) primeiro, depois o tour. Nada antes do carregamento. */
export function telaDeAbertura(o: { carregado: boolean; cenaPrioritaria: boolean; tourPendente: boolean; naAbas: boolean }): TelaDeAbertura {
  if (!o.carregado || !o.naAbas) return null;
  if (o.cenaPrioritaria) return "cena";
  return o.tourPendente ? "tour" : null;
}

export type AbaTour = "hoje" | "jornada" | "liga" | "biblia" | "conquistas";
export interface PassoTour {
  id: string;
  /** Aba onde o passo acontece (o tour troca sozinho). */
  aba: AbaTour;
  /** Seletores CSS do elemento a destacar (o primeiro que existir). Sem nenhum, vira cartão central. */
  alvo: string[];
  titulo: string;
  texto: string;
}

const navAba = (n: number) => `.ch-nav-barra button:nth-child(${n})`;

export const PASSOS_TOUR: readonly PassoTour[] = [
  { id: "boas-vindas", aba: "hoje", alvo: [], titulo: "Sua chama com Deus 🔥", texto: "Cada dia que você faz mantém a sua chama acesa. Vamos dar uma volta rápida pelo app?" },
  { id: "chama", aba: "hoje", alvo: [".ch-hero"], titulo: "A sua chama", texto: "Aqui estão os dias seguidos e a sua semana. Não deixe a chama apagar: um pouquinho por dia basta." },
  { id: "dia", aba: "hoje", alvo: [".ch-dia"], titulo: "Seu dia com Deus", texto: "Três passos em uns 5 minutos: Palavra, oração e missão. Na Palavra, o Premium deixa você OUVIR o devocional narrado." },
  { id: "brasas", aba: "hoje", alvo: [".ch-tesouro-barra"], titulo: "Brasas e talentos", texto: "A brasa guarda a chama se você esquecer um dia (você ganha 1 a cada 7 dias). Os talentos compram brasas e salvam a chama no Tesouro." },
  { id: "metas", aba: "conquistas", alvo: [".ch-prox-meta"], titulo: "Metas automáticas", texto: "Você não precisa fazer nada além de manter a chama. Ao chegar em 3, 7, 21, 30… dias, a meta acende sozinha e abre um estudo bíblico daquele número." },
  { id: "liga", aba: "liga", alvo: [navAba(3)], titulo: "Liga", texto: "Cada dia com Deus rende XP. Some XP na semana e suba de liga." },
  { id: "biblia", aba: "biblia", alvo: [navAba(4)], titulo: "Bíblia", texto: "Planos de leitura e a explicação dos versículos, tudo dentro do app." },
  { id: "palavra", aba: "conquistas", alvo: ["[data-tour='guardados']"], titulo: "Desafio da Palavra e Maná", texto: "No Desafio da Palavra, quem acerta o mesmo versículo 3 vezes o guarda no coração. E depois de fazer o dia, o Maná do dia traz um prêmio." },
  { id: "sino", aba: "hoje", alvo: [".ch-sino"], titulo: "Sininho", texto: "Ative os avisos para receber o lembrete diário e o aviso de meta chegando. As novidades do app também aparecem aqui." },
  { id: "amigos", aba: "conquistas", alvo: ["[data-tour='amigos']"], titulo: "Convide um amigo", texto: "Quando um amigo começa a jornada pelo seu convite, você ganha uma brasa. Pronto! Agora é só acender a chama de hoje." },
];

export const ULTIMO_PASSO = PASSOS_TOUR.length - 1;
