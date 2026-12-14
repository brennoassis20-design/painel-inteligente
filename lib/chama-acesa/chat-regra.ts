// Chat 1 a 1 entre irmãos: regras PURAS (sem banco, sem tela). O servidor, a bancada e os testes usam este código.
// Só texto na v1. Só entre amigos mútuos (seguir nos dois sentidos) e sem bloqueio em nenhuma direção.
import { relacaoCom, type Relacoes } from "./amigos.ts";

// ---------------------------------------------------------------- Premium (a "opção paga" do chat)

/** livre = todos enviam; premium_inicia = só Premium começa conversa nova (quem não é Premium lê e responde as que um Premium começou); premium_total = só Premium envia. */
export type ModoChat = "livre" | "premium_inicia" | "premium_total";
export const MODOS_CHAT: readonly ModoChat[] = ["livre", "premium_inicia", "premium_total"];
/** ÚNICO lugar onde se decide o que o Premium libera no chat. Trocar aqui muda servidor e telas. */
export const REGRA_CHAT: ModoChat = "premium_inicia";
/** Limites de quem NÃO é Premium e responde (modo premium_inicia): 1 por minuto e 10 por dia (dia do calendário de Brasília), somando todas as conversas. */
export const LIMITE_GRATIS_POR_MINUTO = 1;
export const LIMITE_GRATIS_POR_DIA = 10;

export interface SituacaoEnvio {
  /** Quem quer enviar tem Premium (web: Eduzz; Android: Google Play; admin conta como Premium). */
  premium: boolean;
  /** Já existe conversa entre os dois. */
  conversaExiste: boolean;
  /** A conversa foi começada por quem quer enviar. */
  criadaPorMim: boolean;
  /** Quem começou a conversa era Premium nesse momento (gravado na conversa). */
  criadaPremium: boolean;
}

export function podeEnviarPorPremium(modo: ModoChat, s: SituacaoEnvio): { ok: true } | { ok: false; motivo: "premium" } {
  if (modo === "livre") return { ok: true };
  if (s.premium) return { ok: true };
  if (modo === "premium_inicia" && s.conversaExiste && !s.criadaPorMim && s.criadaPremium) return { ok: true };
  return { ok: false, motivo: "premium" };
}

/** Sem Premium, em modo premium_inicia, ainda dá para responder; só não dá para começar conversa. Usado para avisar na tela "Nova conversa". */
export const podeIniciarConversa = (modo: ModoChat, premium: boolean): boolean => modo === "livre" || premium;

// ---------------------------------------------------------------- quem pode conversar

export type MotivoSemChat = "si-mesmo" | "bloqueado" | "nao-amigos";

/** Só amigos mútuos, sem bloqueio em nenhuma direção (bloqueio vence tudo e corta na hora). */
export function podeConversar(eu: string, outro: string, r: Relacoes): { ok: true } | { ok: false; motivo: MotivoSemChat } {
  const rel = relacaoCom(eu, outro, r);
  if (rel === "voce") return { ok: false, motivo: "si-mesmo" };
  if (rel === "bloqueado") return { ok: false, motivo: "bloqueado" };
  if (rel !== "amigos") return { ok: false, motivo: "nao-amigos" };
  return { ok: true };
}

export const MENSAGEM_SEM_CHAT: Record<MotivoSemChat, string> = {
  "si-mesmo": "Você não pode conversar consigo mesmo.",
  bloqueado: "Não foi possível abrir esta conversa.",
  "nao-amigos": "Só dá para conversar com quem é seu amigo (vocês dois se seguem).",
};

/** Par ordenado (user_a < user_b) usado na tabela chama_conversas. */
export const parOrdenado = (x: string, y: string): [string, string] => (x < y ? [x, y] : [y, x]);

// ---------------------------------------------------------------- texto e limites

export const MAX_TEXTO = 1000;
export const LIMITE_POR_MINUTO = 20;
export const LIMITE_POR_DIA = 200;
export const INTERVALO_PUSH_CHAT_MS = 2 * 60 * 1000;
export const MOTIVOS_DENUNCIA = ["spam", "assedio", "conteudo", "outro"] as const;
export type MotivoDenuncia = (typeof MOTIVOS_DENUNCIA)[number];
export const ROTULO_DENUNCIA: Record<MotivoDenuncia, string> = { spam: "Spam ou propaganda", assedio: "Assédio ou ofensa", conteudo: "Conteúdo impróprio", outro: "Outro motivo" };

/** Limpa e valida o texto: só texto (HTML não é tratado, a tela escreve como texto puro), sem vazio, até 1000 caracteres. */
export function validarTexto(cru: unknown): { ok: true; texto: string } | { ok: false; erro: string } {
  if (typeof cru !== "string") return { ok: false, erro: "Escreva uma mensagem." };
  // eslint-disable-next-line no-control-regex -- tira caracteres de controle (menos quebra de linha e tab)
  const t = cru.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "").replace(/\n{3,}/g, "\n\n").trim();
  if (!t) return { ok: false, erro: "Escreva uma mensagem." };
  if (Array.from(t).length > MAX_TEXTO) return { ok: false, erro: `A mensagem passou de ${MAX_TEXTO} caracteres.` };
  return { ok: true, texto: t };
}

/** Dia do calendário de Brasília (AAAA-MM-DD) de um instante em ms. */
export const diaSP = (ms: number): string => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));

/** Início (ms) do dia de Brasília que contém `agora` (Brasília não tem horário de verão desde 2019: UTC-3). */
export const inicioDiaSP = (agora: number): number => Date.parse(`${diaSP(agora)}T00:00:00-03:00`);

export interface InfoLimite {
  /** Limite reduzido de quem não é Premium (premium_inicia). */
  gratis: boolean;
  usadasHoje: number;
  maxDia: number;
  /** Quanto falta (ms) para poder enviar de novo; 0 = já pode. */
  esperarMs: number;
  /** Bateu o teto do dia. */
  esgotado: boolean;
}

/**
 * Situação de envio de uma pessoa. `momentos` = instantes (ms) das mensagens que ela enviou (todas as conversas).
 * Premium (ou modo livre): 20 por minuto e 200 por dia (janela de 24 h). Sem Premium em premium_inicia: 1 por minuto e 10 por dia do calendário de Brasília.
 */
export function situacaoLimite(momentos: readonly number[], agora: number, gratis: boolean): InfoLimite {
  if (gratis) {
    const hoje = diaSP(agora);
    const doDia = momentos.filter((m) => m <= agora && diaSP(m) === hoje);
    const ultima = momentos.reduce((x, m) => (m > x ? m : x), 0);
    const esperarMs = Math.max(0, ultima + 60_000 / LIMITE_GRATIS_POR_MINUTO - agora);
    return { gratis, usadasHoje: doDia.length, maxDia: LIMITE_GRATIS_POR_DIA, esperarMs: ultima ? esperarMs : 0, esgotado: doDia.length >= LIMITE_GRATIS_POR_DIA };
  }
  const dia = momentos.filter((m) => agora - m < 24 * 3600_000);
  const min = momentos.filter((m) => agora - m < 60_000).sort((x, y) => x - y);
  const esperarMs = min.length >= LIMITE_POR_MINUTO ? Math.max(0, min[min.length - LIMITE_POR_MINUTO] + 60_000 - agora) : 0;
  return { gratis, usadasHoje: dia.length, maxDia: LIMITE_POR_DIA, esperarMs, esgotado: dia.length >= LIMITE_POR_DIA };
}

/** Pode enviar agora? Recusa por dia ou por minuto, com texto pronto para a tela. */
export function checarLimiteEnvio(momentos: readonly number[], agora: number, gratis = false): { ok: true } | { ok: false; motivo: "minuto" | "dia"; erro: string; esperarMs: number } {
  const s = situacaoLimite(momentos, agora, gratis);
  if (s.esgotado) return { ok: false, motivo: "dia", esperarMs: 0, erro: gratis ? `Você usou as ${s.maxDia} mensagens de hoje. Assine o Premium e converse sem limite.` : "Você chegou ao limite de mensagens de hoje. Volte amanhã." };
  if (s.esperarMs > 0) return { ok: false, motivo: "minuto", esperarMs: s.esperarMs, erro: gratis ? "Você pode enviar 1 mensagem por minuto. Espere um pouco." : "Muitas mensagens seguidas. Espere um minutinho." };
  return { ok: true };
}

export const temLink = (texto: string): boolean => /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|br|io|me|ly)\b)/i.test(texto);

// ---------------------------------------------------------------- aviso (push)

const colapsar = (t: string) => t.replace(/\s+/g, " ").trim();

/** Começo da mensagem para lista e push (uma linha, até `max` caracteres). */
export function previaTexto(texto: string, max = 80): string {
  const t = colapsar(texto);
  const p = Array.from(t);
  return p.length <= max ? t : `${p.slice(0, max).join("").trimEnd()}…`;
}

/** "Fulano: começo da mensagem…" */
export function textoPushChat(nome: string, texto: string): { titulo: string; corpo: string } {
  return { titulo: "Nova mensagem 💬", corpo: `${colapsar(nome) || "Um irmão"}: ${previaTexto(texto, 90)}` };
}

/** No máximo 1 aviso por conversa a cada 2 minutos (por destinatário). */
export function decidirPushChat(ultimoPush: string | null | undefined, agora: number): boolean {
  if (!ultimoPush) return true;
  const t = Date.parse(ultimoPush);
  return Number.isNaN(t) || agora - t >= INTERVALO_PUSH_CHAT_MS;
}
