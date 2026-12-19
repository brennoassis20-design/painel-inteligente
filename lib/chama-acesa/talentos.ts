// Talentos: a moeda do Chama Acesa (parábola dos talentos, Mt 25). Ganha cumprindo a jornada e gasta no Tesouro
// (brasa guardada, restaurar a chama e os extras). Valores num lugar só para ajustar sem caçar no código.
import type { PlanoChama } from "./conta.ts";

// Economia apertada em 19/12 (todos acharam fácil): ~15 talentos/dia para quem faz tudo; o jogo puxa o gasto (poção, roupas, brasa).
export const TALENTOS_GANHO = { dia: 3, meta: 10, estudo: 10, praticaPerfeita: 1, ligaSubiu: 10, ligaFicou: 3, convite: 10 } as const;

export const PRECO = { brasa: 80, restaurar: 100, escudoDomingo: 30, voto: 25, pocao: 40 } as const;

/** Poção de XP: XP em dobro por 15 minutos, 1 por dia, comprada com talentos. */
export const POCAO_MS = 15 * 60 * 1000;
/** Desafio da Palavra: só as primeiras rodadas do dia dão XP e talentos (depois é treino). */
export const RODADAS_COM_XP = 2;

/** Brasas guardadas: 2 no grátis e 3 no Premium (mensal, vitalício ou admin), na web e no Android. */
export const MAX_BRASAS_VITALICIO = 3;
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- parâmetro mantido por compatibilidade
export function maxBrasasDoPlano(plano: PlanoChama | null | undefined, padrao = 2, _plataforma: "web" | "android" = "web"): number {
  return plano === "mensal" || plano === "vitalicio" || plano === "admin" ? MAX_BRASAS_VITALICIO : padrao;
}

/** Janela para restaurar: até 2 dias de calendário depois do dia perdido (48 h depois que ele acabou). */
export const DIAS_PARA_RESTAURAR = 2;

/** Passos do caminho por esforço para restaurar a chama. */
export type PassoVolta = "dia" | "pratica" | "leitura";
export const PASSOS_VOLTA: readonly PassoVolta[] = ["dia", "pratica", "leitura"];

export const LEITURA_VOLTA = {
  titulo: "A volta",
  referencia: "Lucas 15:20-24",
  texto:
    "E, levantando-se, foi para seu pai. E, quando ainda estava longe, viu-o seu pai, e se moveu de íntima compaixão, e, correndo, lançou-se-lhe ao pescoço e o beijou. E o filho lhe disse: Pai, pequei contra o céu e perante ti, e já não sou digno de ser chamado teu filho. Mas o pai disse aos seus servos: Trazei depressa a melhor roupa; e vesti-lho, e ponde-lhe um anel na mão, e alparcas nos pés; e trazei o bezerro cevado, e matai-o; e comamos, e alegremo-nos; porque este meu filho estava morto, e reviveu; tinha-se perdido, e foi achado. E começaram a alegrar-se.",
  reflexao:
    "O filho não precisou consertar tudo antes de voltar. Ele só levantou e foi. O Pai já estava olhando a estrada. Falhar um dia não apaga o que Deus começou em você: a graça te recebe de volta. Hoje é dia de levantar.",
  oracao: "Pai, eu volto. Obrigado porque o Senhor corre ao meu encontro. Reacende em mim o fogo do altar e me ajuda a permanecer. Amém.",
} as const;
