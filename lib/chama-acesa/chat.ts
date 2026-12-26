// Chat 1 a 1: tipos compartilhados (servidor, tela, bancada) e ajudas puras de ordenação, não lidas e datas.
import type { InfoLimite, MotivoDenuncia } from "./chat-regra.ts";
import type { MidiaChat, TipoMensagem, TipoMidia } from "./chat-midia.ts";

export interface PessoaChat { codigo: string; nome: string; foto: string | null }

export interface ConversaResumo {
  id: string;
  com: PessoaChat;
  /** Começo da última mensagem (uma linha). Nulo = conversa sem mensagens. */
  ultima: string | null;
  ultimaEm: string | null;
  ultimaMinha: boolean;
  naoLidas: number;
}

export interface ListaConversas {
  itens: ConversaResumo[];
  naoLidasTotal: number;
  /** Esta pessoa pode começar uma conversa nova (depende do Premium e de REGRA_CHAT). */
  podeIniciar: boolean;
}

export interface MensagemChat {
  id: string;
  minha: boolean;
  texto: string;
  criado: string;
  apagada: boolean;
  /** Ausente = texto. Foto/áudio: `texto` é a legenda (pode ser vazia). */
  tipo?: TipoMensagem;
  /** URL assinada curta (1 h). Ausente se o arquivo expirou ou foi apagado. */
  midia?: MidiaChat;
  /** O arquivo passou de 15 dias e foi apagado: a tela mostra "Foto expirada" / "Áudio expirado". */
  expirada?: boolean;
}

export interface PaginaMensagens {
  /** Em ordem cronológica (mais antiga primeiro). */
  itens: MensagemChat[];
  /** `criado` da mensagem mais nova que veio (use em `depois`). */
  cursor: string | null;
  /** Há mensagens mais antigas que as devolvidas (só na carga inicial / `antes`). */
  maisAntigas: boolean;
  conversa: string | null;
  com: PessoaChat;
  podeEnviar: boolean;
  /** Pode enviar foto e áudio (só Premium). Falso = a tela mostra o cadeado "Disponível no Premium". */
  podeMidia?: boolean;
  /** Por que não pode enviar ("premium" = mostrar o convite ao Premium). */
  motivo?: "premium";
  /** Contagem do limite de quem não é Premium (ausente = limite geral, sem contador na tela). */
  limite?: InfoLimite;
}

export type AcaoChat =
  | { tipo: "enviar"; codigo: string; texto: string; cid: string }
  | { tipo: "marcarLida"; codigo: string }
  | { tipo: "denunciar"; codigo: string; mensagem?: string; motivo: MotivoDenuncia }
  | { tipo: "apagarMinha"; mensagem: string }
  | { tipo: "excluirConversa"; codigo: string; ate?: string | null };

export interface ArmazemChat {
  conversas(): Promise<ListaConversas>;
  /** Sem `depois` = as mais recentes (até 40). Com `depois` = só as mais novas que o cursor. Com `antes` = página mais antiga. */
  mensagens(p: { codigo: string; depois?: string | null; antes?: string | null }): Promise<PaginaMensagens>;
  /** `cid` = id gerado no aparelho (uuid): repetir o envio com o mesmo `cid` nunca duplica a mensagem. */
  enviar(p: { codigo: string; texto: string; cid: string }): Promise<{ mensagem: MensagemChat; podeEnviar: boolean; limite?: InfoLimite }>;
  /** Foto ou áudio (só Premium; o servidor confere). `arquivo` já vem leve (foto reduzida, áudio de voz). */
  enviarMidia(p: { codigo: string; cid: string; tipo: TipoMidia; arquivo: Blob; mime: string; duracao?: number; legenda?: string; largura?: number; altura?: number }): Promise<{ mensagem: MensagemChat; podeEnviar: boolean; limite?: InfoLimite }>;
  /** Nova URL assinada (a de antes expira em 1 h). */
  urlMidia(mensagem: string): Promise<string | null>;
  marcarLida(codigo: string): Promise<void>;
  denunciar(p: { codigo: string; mensagem?: string; motivo: MotivoDenuncia }): Promise<void>;
  apagarMinha(mensagem: string): Promise<void>;
  /** Some só para mim; volta se chegar mensagem nova. `ate` = `criado` da última mensagem que eu vi. */
  excluirConversa(codigo: string, ate?: string | null): Promise<void>;
  naoLidas(): Promise<number>;
}

// ---------------------------------------------------------------- ordenação e não lidas

/** Excluída por mim e sem nada novo depois. */
export const conversaExcluida = (ultimaEm: string | null, limpaAte: string | null | undefined): boolean => Boolean(limpaAte) && (!ultimaEm || Date.parse(ultimaEm) <= Date.parse(limpaAte!));
/** Até onde excluir: o que a pessoa viu, nunca além da última mensagem (o texto da data vai inteiro, com microssegundos). */
export function corteExclusao(ate: unknown, ultimaEm: string | null): string | null {
  const t = typeof ate === "string" && !Number.isNaN(Date.parse(ate)) ? ate : null;
  if (!ultimaEm || !t) return ultimaEm ?? t;
  return Date.parse(t) < Date.parse(ultimaEm) ? t : ultimaEm;
}

/** Mais recente primeiro; conversa sem mensagem vai para o fim. */
export function ordenarConversas<T extends { ultimaEm: string | null }>(l: readonly T[]): T[] {
  return [...l].sort((a, b) => (b.ultimaEm ? Date.parse(b.ultimaEm) : 0) - (a.ultimaEm ? Date.parse(a.ultimaEm) : 0));
}

/** Quantas mensagens dos OUTROS (não apagadas) chegaram depois de `lidaAte`. Mensagem minha nunca conta. */
export function contarNaoLidas(msgs: readonly { autor: string; criado: string; apagada?: boolean }[], eu: string, lidaAte: string | null | undefined): number {
  const corte = lidaAte ? Date.parse(lidaAte) : 0;
  return msgs.filter((m) => m.autor !== eu && !m.apagada && Date.parse(m.criado) > corte).length;
}

export const totalNaoLidas = (l: readonly { naoLidas: number }[]): number => l.reduce((s, c) => s + c.naoLidas, 0);
/** Texto do selo: até 9, depois "9+". */
export const rotuloBadge = (n: number): string => (n > 9 ? "9+" : String(n));

// ---------------------------------------------------------------- datas (sempre em Brasília)

const dataDe = (iso: string): string => {
  const d = new Date(iso);
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return p; // AAAA-MM-DD
};
export const hora = (iso: string): string => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

/** "Hoje", "Ontem" ou "12/12/2026". */
export function rotuloDia(iso: string, agoraMs = Date.now()): string {
  const d = dataDe(iso);
  const hoje = dataDe(new Date(agoraMs).toISOString());
  const ontem = dataDe(new Date(agoraMs - 86400_000).toISOString());
  if (d === hoje) return "Hoje";
  if (d === ontem) return "Ontem";
  const [a, m, di] = d.split("-");
  return `${di}/${m}/${a}`;
}

/** Na lista: hora se for hoje, "Ontem" ou dia/mês. */
export function rotuloLista(iso: string, agoraMs = Date.now()): string {
  const r = rotuloDia(iso, agoraMs);
  if (r === "Hoje") return hora(iso);
  if (r === "Ontem") return r;
  return r.slice(0, 5);
}

export type LinhaConversa = { tipo: "dia"; chave: string; rotulo: string } | { tipo: "msg"; chave: string; m: MensagemChat };

/** Intercala um separador de dia antes da primeira mensagem de cada dia (mensagens já em ordem cronológica). */
export function comSeparadores(msgs: readonly MensagemChat[], agoraMs = Date.now()): LinhaConversa[] {
  const out: LinhaConversa[] = [];
  let ultimo = "";
  for (const m of msgs) {
    const d = dataDe(m.criado);
    if (d !== ultimo) { out.push({ tipo: "dia", chave: `d${d}`, rotulo: rotuloDia(m.criado, agoraMs) }); ultimo = d; }
    out.push({ tipo: "msg", chave: m.id, m });
  }
  return out;
}

/** Junta mensagens novas às que já estão na tela, sem repetir (pelo id) e em ordem cronológica. */
export function juntarMensagens(atuais: readonly MensagemChat[], novas: readonly MensagemChat[]): MensagemChat[] {
  const mapa = new Map<string, MensagemChat>();
  for (const m of [...atuais, ...novas]) mapa.set(m.id, m);
  return [...mapa.values()].sort((a, b) => (a.criado < b.criado ? -1 : a.criado > b.criado ? 1 : a.id < b.id ? -1 : 1));
}

