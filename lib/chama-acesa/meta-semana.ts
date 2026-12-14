// Meta da semana: cartão no Hoje ("Meta da semana: 5 dias com Deus · 3 de 5"). Conta sozinha: é só cumprir o dia.
// Regra pura (sem banco, sem tela). A semana vai de segunda a domingo (mesma semana do quadro do Hoje).
import { inicioSemana, somarDias } from "./regras.ts";

/** Quantos dias da semana a pessoa precisa cumprir para bater a meta semanal. */
export const META_SEMANAL_DIAS = 5;

export interface MetaSemana {
  feitos: number;
  meta: number;
  /** 0 a 100. */
  pct: number;
  batida: boolean;
}

/** `concluidos` = datas (AAAA-MM-DD) dos dias cumpridos; `feitoHoje` cobre o dia de hoje antes de a data entrar na lista. */
export function metaDaSemana(concluidos: readonly string[], hoje: string, feitoHoje = false, meta = META_SEMANAL_DIAS): MetaSemana {
  const ini = inicioSemana(hoje);
  const datas = new Set(concluidos);
  if (feitoHoje) datas.add(hoje);
  let feitos = 0;
  for (let i = 0; i < 7; i += 1) if (datas.has(somarDias(ini, i))) feitos += 1;
  const f = Math.min(feitos, meta);
  return { feitos: f, meta, pct: Math.round((f / meta) * 100), batida: feitos >= meta };
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** "Membro desde nov/2026" a partir do dia em que a pessoa começou (AAAA-MM-DD). Sem data = "Membro novo". */
export function membroDesde(inicio: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(String(inicio ?? ""));
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return "Membro novo";
  return `Membro desde ${MESES[Number(m[2]) - 1]}/${m[1]}`;
}

/** Código de convite para mostrar: 8 caracteres em dois grupos (a busca aceita com ou sem o traço). */
export function codigoBonito(codigo: string): string {
  const c = String(codigo ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}

/** Convidados recentes que ainda não viram o aviso "aceitou seu convite" (inicio nulo = acabou de entrar). */
export function convitesParaAvisar(amigos: readonly { codigo: string; nome: string; inicio?: string | null }[] | undefined, vistas: readonly string[], hoje: string, janelaDias = 7): { codigo: string; nome: string }[] {
  const limite = somarDias(hoje, -janelaDias);
  return (amigos ?? []).filter((a) => a.codigo && !vistas.includes(`convite:${a.codigo}`) && (!a.inicio || a.inicio >= limite)).map((a) => ({ codigo: a.codigo, nome: a.nome }));
}
