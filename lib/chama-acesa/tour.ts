// Tour do app (coach marks): quando mostrar e quais são os passos. Funções puras; a tela fica em app/membros/chama/Tour.tsx.
// Aparece UMA vez por versão (TOUR_VERSAO) para todo mundo. Subir a versão faz o tour aparecer de novo para todos.

import type { VisaoInstalar } from "./instalar-regra.ts";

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

export type AbaTour = "hoje" | "biblia" | "irmaos" | "liga";
export interface PassoTour {
  id: string;
  /** Aba onde o passo acontece (o tour troca sozinho). */
  aba: AbaTour;
  /** Seletores CSS do elemento a destacar (o primeiro que existir). Sem nenhum, vira cartão central. */
  alvo: string[];
  titulo: string;
  texto: string;
  /** Passo que ensina a instalar o app (mostra as instruções do celular dentro do balão). */
  instalar?: boolean;
}

// Menu de baixo: 1 Hoje · 2 Bíblia · 3 Comunidade · 4 Bate-papo · 5 Liga.
const navAba = (n: number) => `.ch-nav-barra button:nth-child(${n})`;

export const PASSOS_TOUR: readonly PassoTour[] = [
  { id: "boas-vindas", aba: "hoje", alvo: [], titulo: "Sua chama com Deus 🔥", texto: "Cada dia que você faz mantém a sua chama acesa. Vamos dar uma volta rápida pelo app?" },
  { id: "chama", aba: "hoje", alvo: [".ch-chama-hero"], titulo: "A sua chama", texto: "Aqui estão os dias seguidos. Não deixe a chama apagar: um pouquinho por dia basta." },
  { id: "dia", aba: "hoje", alvo: [".ch-missao"], titulo: "Missão de hoje", texto: "Em uns 5 minutos: Palavra, oração e a missão do dia. Toque em Começar e o app te leva ao próximo passo. Na Palavra você também pode OUVIR o devocional." },
  { id: "brasas", aba: "hoje", alvo: [".ch-tesouro-barra"], titulo: "Brasas e talentos", texto: "A brasa guarda a chama se você esquecer um dia (você ganha 1 a cada 14 dias). Os talentos compram brasas e salvam a chama no Tesouro." },
  { id: "metas", aba: "hoje", alvo: [".ch-meta-semana"], titulo: "Metas automáticas", texto: "As metas contam sozinhas: é só cumprir o dia. Ao chegar em 3, 7, 21, 30… dias, a meta acende e abre um estudo bíblico daquele número." },
  { id: "biblia", aba: "biblia", alvo: [navAba(2)], titulo: "Bíblia", texto: "Planos de leitura e a explicação dos versículos, tudo dentro do app." },
  { id: "irmaos", aba: "irmaos", alvo: [navAba(3)], titulo: "Comunidade", texto: "Veja as conquistas de todos, reaja com Aquecer e Amém e adicione irmãos. As conversas ficam em Bate-papo. Quem entra pelo seu convite vira seu amigo na hora e você ganha uma brasa." },
  { id: "liga", aba: "liga", alvo: [navAba(5)], titulo: "Liga", texto: "Cada dia com Deus rende XP. Some XP na semana e suba de liga." },
  { id: "perfil", aba: "hoje", alvo: [".ch-topo-avatar"], titulo: "Seu perfil", texto: "Toque no seu avatar lá em cima para pôr nome e foto. É assim que os irmãos te encontram. Ali também ficam amigos, versículos guardados, tesouro, metas, o código de convite e a conta." },
  { id: "sino", aba: "hoje", alvo: [".ch-sino"], titulo: "Sininho", texto: "Ative os avisos para receber o lembrete diário e o aviso de meta chegando. As novidades do app também aparecem aqui. Pronto! Agora é só acender a chama de hoje." },
];

export const PASSO_INSTALAR: PassoTour = {
  id: "instalar", aba: "hoje", alvo: [], instalar: true,
  titulo: "Instale o app no celular 📲",
  texto: "Assim a chama abre com um toque, direto da tela de início, e os lembretes funcionam.",
};

/** Passos do tour para esta pessoa: o de instalar vem PRIMEIRO, só para quem ainda não instalou (já instalado, computador e app da Play Store pulam). */
export function passosDoTour(visao: VisaoInstalar, base: readonly PassoTour[] = PASSOS_TOUR): readonly PassoTour[] {
  return visao === "nada" ? base : [PASSO_INSTALAR, ...base];
}

export const ULTIMO_PASSO = PASSOS_TOUR.length - 1;
