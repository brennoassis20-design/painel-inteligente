// Duelo da Palavra: dois amigos respondem às mesmas perguntas ao mesmo tempo; quem acertar mais vence.
// Regras puras (servidor, bancada e testes usam as mesmas). Servidor em duelo-servico.ts / duelo-servidor.ts.
import type { Pergunta } from "./pratica.ts";

export const PERGUNTAS_DUELO = 5;
export const SEGUNDOS_PERGUNTA = 20;
/** Versículo inteiro na tela depois de responder; passa sozinho. */
export const SEGUNDOS_VERSICULO = 8;
export const CONTAGEM_MS = 4_000;
/** Convite sem resposta. */
export const CONVITE_MS = 24 * 3600_000;
/** Depois de aceitar, tempo para os dois entrarem na sala. */
export const SALA_MS = 10 * 60_000;
/** Quem deu sinal há menos que isso está na sala. */
export const PRESENCA_MS = 10_000;
/** Um terminou e o outro sumiu há mais que isso: fecha sem esperar. */
export const SUMIU_MS = 30_000;
/** Tempo máximo do duelo inteiro (com folga para a internet); o que faltou conta como erro. */
export const MAXIMO_MS = (PERGUNTAS_DUELO * (SEGUNDOS_PERGUNTA + SEGUNDOS_VERSICULO) + 20) * 1000;
export const MAX_ENVIADOS = 8;
/** Convites não aceitos para o mesmo amigo em 24 h, antes de parar de avisar o celular dele. */
export const MAX_SEM_RESPOSTA = 5;

export type StatusDuelo = "pendente" | "sala" | "ativo" | "fim" | "recusado" | "cancelado" | "expirado";
/** Opção escolhida em cada pergunta, na ordem; null = o tempo acabou. */
export type Escolhas = (number | null)[];

export interface Duelo {
  id: string;
  /** Quem chamou. */
  a: string;
  b: string;
  status: StatusDuelo;
  perguntas: Pergunta[];
  respostas_a: Escolhas;
  respostas_b: Escolhas;
  a_viu: string | null;
  b_viu: string | null;
  acertos_a: number | null;
  acertos_b: number | null;
  vencedor: string | null;
  criado: string;
  aceito_em: string | null;
  inicio_em: string | null;
  fim_em: string | null;
}

export interface PessoaDuelo { codigo: string; nome: string; foto?: string | null }
export interface Placar { eu: number; outro: number; empates: number }

export interface VisaoDuelo {
  id: string;
  status: StatusDuelo;
  com: PessoaDuelo;
  euChamei: boolean;
  /** Relógio do servidor (ms), para os dois começarem juntos. */
  agora: number;
  inicioEm: number | null;
  /** Só depois que o duelo começa. */
  perguntas: Pergunta[];
  minhas: Escolhas;
  /** Certo/errado do amigo em cada pergunta que ele já respondeu. */
  dele: boolean[];
  outroPresente: boolean;
  resultado: "venci" | "perdi" | "empate" | null;
  meusAcertos: number;
  acertosDele: number;
  placar: Placar | null;
}

export interface ConviteDuelo { id: string; com: PessoaDuelo }
export interface ResumoDuelo { id: string; com: PessoaDuelo; meus: number; dele: number; resultado: "venci" | "perdi" | "empate" }
export interface PainelDuelos {
  recebidos: ConviteDuelo[];
  enviados: ConviteDuelo[];
  /** Aceitos, esperando os dois na sala, ou já valendo. */
  prontos: ConviteDuelo[];
  ultimos: ResumoDuelo[];
}

export const VIVOS: readonly StatusDuelo[] = ["pendente", "sala", "ativo"];
export const acabou = (s: StatusDuelo) => !VIVOS.includes(s);
export const ladoDe = (d: Pick<Duelo, "a" | "b">, eu: string): "a" | "b" | null => (d.a === eu ? "a" : d.b === eu ? "b" : null);
export const outroDe = (d: Pick<Duelo, "a" | "b">, eu: string) => (d.a === eu ? d.b : d.a);
const ms = (x: string | null) => (x ? Date.parse(x) : 0);

export const certas = (perguntas: readonly Pergunta[], r: Escolhas): boolean[] => r.map((k, i) => k !== null && perguntas[i]?.correta === k);
export const contarAcertos = (perguntas: readonly Pergunta[], r: Escolhas) => certas(perguntas, r).filter(Boolean).length;
export const presente = (viu: string | null, agora: number, limite = PRESENCA_MS) => Boolean(viu) && agora - ms(viu) <= limite;

/** Aceita a lista que o aparelho mandou: só cresce, não muda o que já foi respondido e só com opção que existe. */
export function juntarEscolhas(guardadas: Escolhas, novas: unknown, perguntas: readonly Pergunta[]): Escolhas {
  if (!Array.isArray(novas) || novas.length <= guardadas.length) return guardadas;
  const out = [...guardadas];
  for (let i = guardadas.length; i < Math.min(novas.length, perguntas.length); i += 1) {
    const k = novas[i];
    out.push(Number.isInteger(k) && k >= 0 && k < perguntas[i].opcoes.length ? (k as number) : null);
  }
  return out;
}

/** Convite vencido (24 h) ou sala vazia (10 min). */
export function venceu(d: Duelo, agora: number): boolean {
  if (d.status === "pendente") return agora - ms(d.criado) > CONVITE_MS;
  if (d.status === "sala") return agora - ms(d.aceito_em) > SALA_MS;
  return false;
}

export const podeComecar = (d: Duelo, agora: number) => d.status === "sala" && presente(d.a_viu, agora) && presente(d.b_viu, agora);

/** O duelo já pode ser fechado? Os dois terminaram, o tempo acabou, ou um terminou e o outro saiu. */
export function podeFechar(d: Duelo, agora: number): boolean {
  if (d.status !== "ativo") return false;
  const n = d.perguntas.length;
  const fimA = d.respostas_a.length >= n;
  const fimB = d.respostas_b.length >= n;
  if (fimA && fimB) return true;
  const inicio = ms(d.inicio_em);
  if (agora > inicio + MAXIMO_MS) return true;
  if (agora < inicio) return false;
  return (fimA && !presente(d.b_viu, agora, SUMIU_MS)) || (fimB && !presente(d.a_viu, agora, SUMIU_MS));
}

/** Placar final: mais acertos vence; igual = empate. */
export function fechar(d: Duelo): Pick<Duelo, "acertos_a" | "acertos_b" | "vencedor"> {
  const a = contarAcertos(d.perguntas, d.respostas_a);
  const b = contarAcertos(d.perguntas, d.respostas_b);
  return { acertos_a: a, acertos_b: b, vencedor: a === b ? null : a > b ? d.a : d.b };
}

export function resultadoPara(d: Duelo, eu: string): "venci" | "perdi" | "empate" {
  return d.vencedor === null ? "empate" : d.vencedor === eu ? "venci" : "perdi";
}

export function placarDe(fins: readonly Pick<Duelo, "vencedor">[], eu: string): Placar {
  return { eu: fins.filter((x) => x.vencedor === eu).length, outro: fins.filter((x) => x.vencedor && x.vencedor !== eu).length, empates: fins.filter((x) => !x.vencedor).length };
}

export function visao(d: Duelo, eu: string, com: PessoaDuelo, agora: number, placar: Placar | null = null): VisaoDuelo {
  const souA = d.a === eu;
  const valendo = d.status === "ativo" || d.status === "fim";
  const minhas = souA ? d.respostas_a : d.respostas_b;
  const dele = souA ? d.respostas_b : d.respostas_a;
  return {
    id: d.id, status: d.status, com, euChamei: souA, agora, inicioEm: d.inicio_em ? ms(d.inicio_em) : null,
    perguntas: valendo ? d.perguntas : [], minhas, dele: certas(d.perguntas, dele),
    outroPresente: presente(souA ? d.b_viu : d.a_viu, agora),
    resultado: d.status === "fim" ? resultadoPara(d, eu) : null,
    meusAcertos: contarAcertos(d.perguntas, minhas), acertosDele: contarAcertos(d.perguntas, dele), placar,
  };
}

// ---------------------------------------------------------------- textos

export const textoChamado = (nome: string) => ({ titulo: `⚡ ${nome} te chamou para um duelo!`, corpo: "5 versículos, os dois ao mesmo tempo. Quem acertar mais vence. Toque para aceitar." });
export const textoAceitou = (nome: string) => ({ titulo: `⚡ ${nome} aceitou o duelo!`, corpo: "Entre agora: o duelo começa quando os dois estiverem na sala." });

// ---------------------------------------------------------------- armazém (tela)

export interface ArmazemDuelos {
  painel(): Promise<PainelDuelos>;
  /** Chama o amigo (ou entra no duelo que já existe entre os dois). */
  convidar(codigo: string): Promise<VisaoDuelo>;
  responder(id: string, aceitar: boolean): Promise<VisaoDuelo>;
  cancelar(id: string): Promise<VisaoDuelo>;
  /** Sinal de presença + respostas até aqui; devolve como está o duelo. */
  sincronizar(id: string, escolhas: Escolhas): Promise<VisaoDuelo>;
}

export type ChamadaDuelos = <T = unknown>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;

export function criarDuelosRemoto(chamar: ChamadaDuelos): ArmazemDuelos {
  const r = "/api/membros/chama-duelo";
  return {
    painel: () => chamar<PainelDuelos>(r),
    convidar: (codigo) => chamar<VisaoDuelo>(r, { body: { acao: "convidar", codigo } }),
    responder: (id, aceitar) => chamar<VisaoDuelo>(r, { body: { acao: "responder", id, aceitar } }),
    cancelar: (id) => chamar<VisaoDuelo>(r, { body: { acao: "cancelar", id } }),
    sincronizar: (id, escolhas) => chamar<VisaoDuelo>(r, { body: { acao: "sincronizar", id, escolhas } }),
  };
}
