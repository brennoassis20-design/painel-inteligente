import { POCAO_MS, PRECO, RODADAS_COM_XP } from "./talentos.ts";
import type { Aviso, Estado } from "./regras.ts";
import type { EstadoBaus } from "./bau.ts";

// Extras do Chama Acesa (itens 4 a 7 do plano 2026-11-27): Dia do Senhor, Hora da vigília, Voto de 7 dias, Brasa de irmão.
// Funções puras. regras.ts chama os GANCHOS abaixo; o resto da lógica fica aqui.
// Gravado em chama_perfil.extras (jsonb) junto com talentos e restauravel.

/** Estado dos extras. Todos opcionais: perfis antigos chegam com {}. */
export interface Extras {
  /** Domingo (AAAA-MM-DD) coberto pelo escudo do Dia do Senhor. */
  escudoDomingo?: string | null;
  /** Instante (ms) até quando o XP vale em dobro (Hora da vigília). */
  vigiliaAte?: number | null;
  /** Data da última vigília (1 por dia). */
  vigiliaDia?: string | null;
  /** Voto de 7 dias em andamento. */
  voto?: { inicio: string; chamaInicio: number; aposta: number } | null;
  /** semana (segunda) -> já deu brasa a um irmão nesta semana (desde 21/12 guarda o nome de quem recebeu; antes era true). */
  presentes?: Record<string, boolean | string>;
  /** Desafio da Palavra: id do versículo -> quantas vezes a pessoa acertou (3+ = guardado no coração). */
  versos?: Record<string, number>;
  /** Maná do dia: último dia recolhido e quantos dias seguidos. */
  mana?: { dia: string | null; seq: number };
  /** Aviso de domingo "Palavra no coração": semana (segunda) em que foi enviado e o total de versículos naquela hora. */
  versosSemana?: { semana: string; total: number } | null;
  /** Tour do app: última versão já vista (tour.ts). */
  tourVersao?: number;
  /** Novidades do sininho já vistas (ids de novidades.json). */
  novidadesVistas?: string[];
  /** Plataforma em que a pessoa abriu o app pela última vez como Android (app da Play Store). Quem tem "android" não recebe a cobrança do dia 4 (núcleo grátis). */
  plataforma?: "android";
  /** Baús surpresa (bau.ts): pendentes, abertos e histórico para idempotência. */
  baus?: EstadoBaus;
  /** Desafio da Palavra: rodadas feitas hoje (só as primeiras RODADAS_COM_XP dão XP). */
  praticaDia?: { dia: string; n: number } | null;
  /** Dia (AAAA-MM-DD) em que comprou a poção de XP (1 por dia). */
  pocaoDia?: string | null;
  /** Avatar (avatar.ts): peças escolhidas e itens comprados. */
  avatar?: Record<string, string> | null;
  guardaRoupa?: string[];
  /** Ofensiva com amigos: marcos já pagos ("<idOfensiva>:<marco>"), para não pagar duas vezes. */
  marcosAmigos?: string[];
  /** Dias congelados (brasa ou escudo) já somados na chama desde o último dia feito: a meta e a brasa que caíram neles saem no próximo dia completo. */
  congelados?: number;
}

export const VIGILIA_MS = 15 * 60 * 1000;
export const DIAS_DO_VOTO = 7;
/** Máximo de brasas que um amigo guarda (não sabemos o plano dele). */
export const MAX_BRASAS_AMIGO = 2;

/** Amigo (quem a pessoa convidou) como a tela vê. */
export interface AmigoChama { codigo: string; nome: string; chama: number; brasas: number; /** Dia (AAAA-MM-DD) em que o convidado começou; serve para o aviso "aceitou seu convite". */ inicio?: string | null; /** Brasa de irmão (21/12): foto, se já acendeu hoje e se nunca pôs nome (vai para o fim). */ foto?: string | null; acendeuHoje?: boolean; semNome?: boolean }

/** Quem recebeu a brasa desta semana (null = ainda não deu; "" = deu antes de guardarmos o nome). */
export function brasaDaSemana(e: Estado, hoje: string): string | null {
  const v = ex(e).presentes?.[semanaDe(hoje)];
  if (!v) return null;
  return typeof v === "string" ? v : "";
}

/** Brasa de irmão: só quem ainda cabe brasa; sem nome vai para o fim; primeiro quem tem menos, depois quem ainda não acendeu hoje, depois a maior chama. */
export function amigosQuePrecisam(l: AmigoChama[]): AmigoChama[] {
  return l.filter((a) => a.brasas < MAX_BRASAS_AMIGO).sort((a, b) => Number(Boolean(a.semNome)) - Number(Boolean(b.semNome)) || a.brasas - b.brasas || Number(Boolean(a.acendeuHoje)) - Number(Boolean(b.acendeuHoje)) || b.chama - a.chama || a.nome.localeCompare(b.nome));
}

/** Filtra pelo que a pessoa digitou (nome sem acento, ou código). */
export function filtrarAmigos(l: AmigoChama[], q: string): AmigoChama[] {
  const n = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const b = n(q);
  if (!b) return l;
  return l.filter((a) => n(a.nome).includes(b) || a.codigo.toLowerCase().startsWith(b));
}

// Datas locais (evita import circular com regras.ts).
const utc = (d: string) => { const [a, m, x] = d.split("-").map(Number); return Date.UTC(a, m - 1, x); };
const somar = (d: string, n: number) => new Date(utc(d) + n * 86_400_000).toISOString().slice(0, 10);
const semanaDe = (d: string) => somar(d, -((new Date(utc(d)).getUTCDay() + 6) % 7));

type Res = { estado: Estado; erro?: string };
const ex = (e: Estado): Extras => e.extras ?? {};
const erro = (estado: Estado, msg: string): Res => ({ estado, erro: msg });

// ------------------------------------------------------------------ 4. Dia do Senhor

/** Domingo que o escudo protegeria: hoje (se é domingo e o dia ainda não foi feito) ou o próximo. */
export function domingoDoEscudo(e: Estado, hoje: string): string {
  const dow = new Date(utc(hoje)).getUTCDay();
  if (dow === 0 && e.ultimaData !== hoje) return hoje;
  return somar(hoje, (7 - dow) % 7 || 7);
}

export function escudoAtivo(e: Estado, hoje: string): boolean {
  const d = ex(e).escudoDomingo;
  if (!d || d < hoje) return false;
  return !(d === hoje && e.ultimaData === hoje);
}

export function comprarEscudo(e: Estado, hoje: string): Res {
  if (escudoAtivo(e, hoje)) return erro(e, "Você já tem um escudo guardado para o domingo.");
  if ((e.talentos ?? 0) < PRECO.escudoDomingo) return erro(e, `Faltam talentos: o escudo custa ${PRECO.escudoDomingo}.`);
  return { estado: { ...e, talentos: e.talentos - PRECO.escudoDomingo, extras: { ...ex(e), escudoDomingo: domingoDoEscudo(e, hoje) } } };
}

/** Limpa o escudo que já passou (usado ou não). Devolve o mesmo objeto se nada mudou. */
export function semEscudoPassado(extras: Extras, hoje: string): Extras {
  return extras.escudoDomingo && extras.escudoDomingo < hoje ? { ...extras, escudoDomingo: null } : extras;
}

/**
 * GANCHO-EXTRAS (atualizarParaHoje): recebe os dias de calendário pulados e devolve quais ficam cobertos
 * por extras (domingo com escudo) ANTES de gastar brasa.
 */
export function diasCobertosPorExtras(extras: Extras, pulados: string[]): string[] {
  const d = extras.escudoDomingo;
  return d && pulados.includes(d) ? [d] : [];
}

// ------------------------------------------------------------------ 5. Hora da vigília

/** GANCHO-EXTRAS (somarXp): XP em dobro enquanto a vigília durar. */
export function multiplicadorXp(extras: Extras, agora: number): number {
  return extras.vigiliaAte != null && agora < extras.vigiliaAte ? 2 : 1;
}

/** Segundos que faltam da vigília (0 = não há). */
export function segundosDeVigilia(extras: Extras, agora: number): number {
  return extras.vigiliaAte != null && agora < extras.vigiliaAte ? Math.ceil((extras.vigiliaAte - agora) / 1000) : 0;
}

// ------------------------------------------------------------------ Poção de XP (19/12): gasto de talentos que vale a pena

/** Pode comprar a poção agora? Devolve o motivo quando não pode. */
export function motivoSemPocao(e: Estado, hoje: string): string | null {
  if (ex(e).pocaoDia === hoje) return "Você já usou a poção de hoje. Amanhã tem outra.";
  if ((e.talentos ?? 0) < PRECO.pocao) return `Faltam ${PRECO.pocao - (e.talentos ?? 0)} talentos: a poção custa ${PRECO.pocao}.`;
  return null;
}

/** Compra a poção: XP em dobro por 15 min (soma com a vigília que já estiver correndo). */
export function comprarPocao(e: Estado, hoje: string, agora: number): Res {
  const m = motivoSemPocao(e, hoje);
  if (m) return erro(e, m);
  const x = ex(e);
  return { estado: { ...e, talentos: e.talentos - PRECO.pocao, extras: { ...x, pocaoDia: hoje, vigiliaAte: Math.max(x.vigiliaAte ?? 0, agora) + POCAO_MS } } };
}

/** Rodadas do Desafio que ainda dão XP hoje. */
export function rodadasComXpRestantes(extras: Extras | undefined | null, hoje: string): number {
  const p = extras?.praticaDia;
  return Math.max(0, RODADAS_COM_XP - (p && p.dia === hoje ? p.n : 0));
}

// ------------------------------------------------------------------ 6. Voto de 7 dias

export function fazerVoto(e: Estado, hoje: string): Res {
  if (ex(e).voto) return erro(e, "Você já tem um voto em andamento.");
  if ((e.talentos ?? 0) < PRECO.voto) return erro(e, `Faltam talentos: o voto custa ${PRECO.voto}.`);
  return { estado: { ...e, talentos: e.talentos - PRECO.voto, extras: { ...ex(e), voto: { inicio: hoje, chamaInicio: e.chama, aposta: PRECO.voto } } } };
}

/** Chama apagou com voto ativo: os talentos separados se perdem. */
export function quebrarVoto(extras: Extras, avisos: Aviso[]): { extras: Extras; avisos: Aviso[] } {
  return extras.voto ? { extras: { ...extras, voto: null }, avisos: [...avisos, "voto_quebrado"] } : { extras, avisos };
}

// ------------------------------------------------------------------ ao completar o dia (vigília e voto)

export function aoCompletarDia(e: Estado, hoje: string, agora: number): Estado {
  let extras = ex(e);
  let estado = e;
  if (extras.vigiliaDia !== hoje) extras = { ...extras, vigiliaDia: hoje, vigiliaAte: Math.max(extras.vigiliaAte ?? 0, agora) + VIGILIA_MS };
  const v = extras.voto;
  if (v && e.chama >= v.chamaInicio + DIAS_DO_VOTO) {
    extras = { ...extras, voto: null };
    estado = { ...estado, talentos: (estado.talentos ?? 0) + v.aposta * 2, avisos: [...estado.avisos, "voto_cumprido"] };
  }
  return { ...estado, extras };
}

// ------------------------------------------------------------------ 7. Brasa de irmão

export function podeDarBrasa(e: Estado, hoje: string): string | null {
  const quem = brasaDaSemana(e, hoje);
  if (quem != null) return quem ? `Você já deu a brasa desta semana para ${quem}. Na segunda pode dar outra.` : "Você já deu uma brasa esta semana. Na segunda pode dar outra.";
  if (e.brasas < 1) return "Você precisa ter uma brasa guardada para dar.";
  return null;
}

/** Lado de quem dá: gasta 1 brasa e marca a semana. `amigo` vem do servidor (null = não é amigo). */
export function darBrasa(e: Estado, para: string, hoje: string, amigo: AmigoChama | null | undefined): Res {
  if (!amigo || amigo.codigo !== para) return erro(e, "Amigo não encontrado. Só dá para presentear seus amigos (amizade aceita) ou quem você convidou.");
  const m = podeDarBrasa(e, hoje);
  if (m) return erro(e, m);
  if (amigo.brasas >= MAX_BRASAS_AMIGO) return erro(e, "Seu amigo já está com as brasas cheias.");
  const sem = semanaDe(hoje);
  return { estado: { ...e, brasas: e.brasas - 1, extras: { ...ex(e), presentes: { [sem]: amigo.nome || true } } } };
}
