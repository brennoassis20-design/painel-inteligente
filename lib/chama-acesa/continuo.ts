// O dia depois do 21: a jornada inicial (dias.json) acaba, mas a chama continua com um devocional próprio por dia
// (dias-ano.json, dias 22 a 365: versículo inteiro na tela + reflexão + oração + missão). Depois do 365 a série recomeça no 22.
// O plano de leitura da pessoa é um complemento (cartão "Sua leitura de hoje"), nunca substitui o devocional.
// Lógica pura: o número do dia é contínuo (22, 23, ... milhares) e guarda os dias ativos ao longo dos anos.
import type { Dia } from "./dias.ts";
import type { Versiculo } from "./pratica.ts";

export const PRIMEIRO_DIA_CONTINUO = 22;
export const ULTIMO_DIA_DO_ANO = 365;

/** Qual devocional escrito vale para este dia: até o 365 é o próprio número; depois a série 22 a 365 se repete. */
export function diaDoConteudo(dia: number): number {
  if (dia <= ULTIMO_DIA_DO_ANO) return dia;
  return PRIMEIRO_DIA_CONTINUO + ((dia - PRIMEIRO_DIA_CONTINUO) % (ULTIMO_DIA_DO_ANO - PRIMEIRO_DIA_CONTINUO + 1));
}

/** Só os devocionais que a tela pode precisar agora (ontem, hoje e amanhã), já com o número real do dia. O ano inteiro não vai para o celular. */
export function janelaDoAno(ano: readonly Dia[], atual: number): Dia[] {
  const saida: Dia[] = [];
  for (let dia = Math.max(PRIMEIRO_DIA_CONTINUO, atual - 1); dia <= atual + 1; dia += 1) {
    const d = ano.find((x) => x.dia === diaDoConteudo(dia));
    if (d) saida.push({ ...d, dia });
  }
  return saida;
}

export const ORACOES_CONTINUAS = [
  "Senhor, obrigado por mais um dia. Abre os meus olhos para a Tua Palavra e o meu coração para fazer o que ela diz. Amém.",
  "Deus, eu entrego o meu dia nas Tuas mãos. Guarda os meus passos, as minhas palavras e os meus pensamentos. Amém.",
  "Pai, ensina-me a confiar quando eu não entendo. Que a Tua paz guarde a minha casa e as pessoas que eu amo. Amém.",
  "Senhor, dá-me coragem para o que eu preciso enfrentar hoje e gentileza com quem eu encontrar. Amém.",
  "Deus, agradeço pelo que eu já tenho e peço sabedoria para o que ainda não sei. Fica comigo neste dia. Amém.",
  "Jesus, eu venho como estou, cansado ou animado. Acende de novo em mim o desejo de estar perto de Ti. Amém.",
  "Senhor, perdoa o que eu errei e ajuda-me a perdoar quem me feriu. Que o meu dia seja inteiro Teu. Amém.",
];

function mdc(a: number, b: number): number {
  return b === 0 ? a : mdc(b, a % b);
}

/** Escolha estável: o mesmo dia sempre cai no mesmo item, e dias seguidos não parecem uma lista em ordem. */
export function escolherPorDia<T>(lista: readonly T[], dia: number, passoBase = 7): T | undefined {
  const n = lista.length;
  if (!n) return undefined;
  let passo = passoBase;
  while (mdc(passo, n) !== 1) passo += 1;
  return lista[(((dia * passo) % n) + n) % n];
}

/** Conteúdo do dia contínuo: o devocional escrito (`dias`) ou, se ele não veio (painel antigo guardado no aparelho), um versículo com reflexão curta. */
export function montarDiaContinuo(args: { dia: number; missoes: readonly string[]; versiculos: readonly Versiculo[]; dias?: readonly Dia[] }): Dia {
  const { dia, missoes, versiculos, dias } = args;
  const escrito = dias?.find((d) => d.dia === dia);
  if (escrito) return escrito;
  const v = escolherPorDia(versiculos, dia, 11);
  return {
    dia,
    titulo: "A Palavra de hoje",
    referencia: v?.referencia ?? "Salmos 119:105",
    versiculo: v?.texto ?? "A Tua palavra é lâmpada para os meus pés e luz para o meu caminho.",
    reflexao: "Leia o versículo duas vezes, devagar.\n\nO que ele diz sobre Deus? E o que ele pede de você hoje? Escolha uma palavra dele para carregar durante o dia.",
    oracao: escolherPorDia(ORACOES_CONTINUAS, dia, 3) ?? ORACOES_CONTINUAS[0],
    missao: escolherPorDia(missoes, dia, 7) ?? "Agradeça a Deus por 3 coisas antes de dormir.",
    jejum: null,
    medalha: null,
  };
}
