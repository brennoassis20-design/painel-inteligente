// Telas de tela cheia da chama (brasa guardou, apagando, meta batida): quando aparecer cada uma. Funções puras.
// O que a pessoa já viu fica no aparelho (localStorage); as chaves e a leitura ficam aqui, a tela só chama.
import { diffDias, somarDias, type Estado } from "./regras.ts";
import { ehMeta } from "./marcos.ts";

export type CenaAbertura = "brasa" | "apagando" | null;

/** Chaves do localStorage. */
export const CHAVE_ADIADO = "chama-apagando-adiado";
export const CHAVE_METAS_VISTAS = "chama-metas-vistas";

/** Há chama apagada que ainda dá para restaurar hoje? */
export function restauravelHoje(e: Pick<Estado, "restauravel">, hoje: string): boolean {
  return Boolean(e.restauravel && hoje <= e.restauravel.ate);
}

/**
 * Qual tela de tela cheia aparece ao abrir o app.
 * - "apagando": há chama restaurável e a pessoa não disse "Agora não" hoje (`adiadoEm` = data guardada).
 * - "brasa": o aviso brasa_salvou está pendente.
 * A chama apagando vem primeiro (é a que tem prazo).
 */
export function cenaDeAbertura(e: Pick<Estado, "restauravel" | "avisos">, hoje: string, adiadoEm: string | null): CenaAbertura {
  if (restauravelHoje(e, hoje) && adiadoEm !== hoje) return "apagando";
  if (e.avisos.includes("brasa_salvou")) return "brasa";
  return null;
}

/** Última data em que um dia foi concluído (ou null). */
function ultimoConcluido(e: Pick<Estado, "concluidos">): string | null {
  const datas = Object.values(e.concluidos ?? {});
  return datas.length ? datas.reduce((a, b) => (a > b ? a : b)) : null;
}

/** Quantos dias de calendário a brasa cobriu (pelo último dia feito). Pelo menos 1. */
export function diasSalvosPelaBrasa(e: Pick<Estado, "concluidos">, hoje: string): number {
  const u = ultimoConcluido(e);
  return u ? Math.max(1, diffDias(u, hoje) - 1) : 1;
}

export type SituacaoDia = "feito" | "salvo" | "hoje" | "vazio";
export interface DiaSemana { data: string; letra: string; situacao: SituacaoDia }
const LETRAS = ["D", "S", "T", "Q", "Q", "S", "S"];

/** Domingo da semana desta data. */
function domingoDa(data: string): string {
  const d = new Date(`${data}T12:00:00Z`).getUTCDay();
  return somarDias(data, -d);
}

/** Semana de domingo a sábado: dias feitos, dias salvos pela brasa (os `salvos` dias antes de hoje) e hoje (a semana do dia salvo, se hoje abriu uma semana nova). */
export function semanaDaTela(e: Pick<Estado, "concluidos">, hoje: string, salvos: number, hojeFeito = false): DiaSemana[] {
  const feitos = new Set(Object.values(e.concluidos ?? {}));
  // Se hoje é domingo (ou o dia salvo caiu na semana anterior), mostra a semana do dia salvo: é ele que a tela precisa pintar de azul.
  const ontem = somarDias(hoje, -1);
  const dom = salvos > 0 && domingoDa(ontem) !== domingoDa(hoje) ? domingoDa(ontem) : domingoDa(hoje);
  return Array.from({ length: 7 }, (_, i) => {
    const data = somarDias(dom, i);
    let situacao: SituacaoDia = "vazio";
    if (feitos.has(data) || (data === hoje && hojeFeito)) situacao = "feito";
    else if (data < hoje && diffDias(data, hoje) <= salvos) situacao = "salvo";
    else if (data === hoje) situacao = "hoje";
    return { data, letra: LETRAS[i], situacao };
  });
}

/** Texto da tela da brasa: o dia guardado também conta na chama. */
export function textoBrasaSalvou(salvos: number): string {
  return salvos <= 1 ? "Sua brasa guardou a chama de ontem, e o dia contou" : `Sua brasa guardou a chama dos últimos ${salvos} dias, e eles contaram`;
}

/** "Restam X brasas". */
export function textoBrasasRestantes(n: number): string {
  if (n <= 0) return "Você não tem mais brasas guardadas";
  return n === 1 ? "Resta 1 brasa" : `Restam ${n} brasas`;
}

/** Meta batida e ainda não comemorada neste aparelho? */
export function deveComemorarMeta(chama: number, diasMetas: readonly number[], vistas: readonly number[]): boolean {
  return ehMeta(chama, diasMetas) && !vistas.includes(chama);
}

/** Lê a lista de metas vistas (JSON no localStorage); tolera lixo. */
export function lerMetasVistas(bruto: string | null): number[] {
  try {
    const v = JSON.parse(bruto ?? "[]");
    return Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

/** Oferta leve de brasa depois de restaurar: só com talentos para comprar e abaixo do máximo. */
export function oferecerBrasa(e: Pick<Estado, "talentos" | "brasas">, preco: number, max: number): boolean {
  return (e.talentos ?? 0) >= preco && e.brasas < max;
}
