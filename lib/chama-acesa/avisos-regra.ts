// Quando pedir as notificações (regra pura, sem tela). Web push só chega a quem permitiu; no iPhone só com o app instalado (iOS 16.4+).
// Pedimos nos momentos certos, no máximo UMA vez por dia, no máximo MAX_PEDIDOS vezes no total, e nunca insistimos com quem negou.
import type { VisaoInstalar } from "./instalar-regra.ts";

export type Momento = "pos-tour" | "segunda-abertura" | "dia-completo" | "primeiro-chat";
export type Permissao = "default" | "granted" | "denied" | "unsupported";
export const MAX_PEDIDOS = 6;
export const CHAVE_AVISOS = "chama-avisos-pedido";

/** O que fica guardado no aparelho (localStorage). */
export interface EstadoPedidos {
  /** Último dia (AAAA-MM-DD) em que mostramos o cartão. */
  ultimo: string | null;
  /** Quantas vezes já mostramos (nunca passa de MAX_PEDIDOS). */
  total: number;
  /** Dias distintos em que o app foi aberto (guarda só os 3 primeiros). */
  dias: string[];
  /** Já perguntamos no primeiro chat. */
  chat: boolean;
}
export const estadoVazio = (): EstadoPedidos => ({ ultimo: null, total: 0, dias: [], chat: false });

export function lerEstado(bruto: string | null): EstadoPedidos {
  try {
    const v = JSON.parse(bruto ?? "null") as Partial<EstadoPedidos> | null;
    if (!v || typeof v !== "object") return estadoVazio();
    return { ultimo: typeof v.ultimo === "string" ? v.ultimo : null, total: Math.max(0, Math.floor(Number(v.total)) || 0), dias: Array.isArray(v.dias) ? v.dias.filter((d): d is string => typeof d === "string").slice(0, 3) : [], chat: v.chat === true };
  } catch {
    return estadoVazio();
  }
}

/** Anota que o app foi aberto hoje (dias distintos). */
export function registrarAbertura(e: EstadoPedidos, hoje: string): EstadoPedidos {
  return e.dias.includes(hoje) || e.dias.length >= 3 ? e : { ...e, dias: [...e.dias, hoje] };
}

/** Anota que o cartão foi mostrado. */
export function registrarPedido(e: EstadoPedidos, hoje: string, momento: Momento): EstadoPedidos {
  return { ...e, ultimo: hoje, total: Math.min(MAX_PEDIDOS, e.total + 1), chat: e.chat || momento === "primeiro-chat" };
}

export interface SituacaoAvisos {
  momento: Momento;
  permissao: Permissao;
  /** Dia de hoje (Brasília). */
  hoje: string;
  estado: EstadoPedidos;
  /** Visão de instalação (instalar-regra.ts): "nada" = já instalado, computador ou app da Play Store. */
  visaoInstalar: VisaoInstalar;
  sistema: "ios" | "android" | "desktop";
  /** O servidor tem o aparelho no app (só para o aviso de diagnóstico; não muda a decisão). */
}

export type VarianteAvisos = "ativar" | "instalar-primeiro";

/**
 * Mostrar o cartão agora? `variante`: "ativar" = botão Ativar; "instalar-primeiro" = iPhone fora da tela de início (o Safari não deixa pedir
 * permissão): mostra o passo de instalação. Negado/ligado/sem suporte = nunca (negado vira só uma dica em Perfil > Conta).
 */
export function decidirCartaoAvisos(s: SituacaoAvisos): { mostrar: false } | { mostrar: true; variante: VarianteAvisos } {
  if (s.permissao === "granted" || s.permissao === "denied") return { mostrar: false };
  const precisaInstalar = s.sistema === "ios" && (s.visaoInstalar === "ios" || s.visaoInstalar === "ios-outro");
  if (s.permissao === "unsupported" && !precisaInstalar) return { mostrar: false }; // computador/navegador sem push
  if (s.estado.ultimo === s.hoje) return { mostrar: false }; // no máximo 1 vez por dia
  if (s.estado.total >= MAX_PEDIDOS) return { mostrar: false }; // nunca em ciclo
  if (s.momento === "segunda-abertura" && !(s.estado.dias.length >= 2 && s.estado.dias[0] !== s.hoje)) return { mostrar: false };
  if (s.momento === "primeiro-chat" && s.estado.chat) return { mostrar: false };
  return { mostrar: true, variante: precisaInstalar ? "instalar-primeiro" : "ativar" };
}

/** Textos por momento. */
export const TEXTO_AVISOS: Record<Momento, { titulo: string; sub: string }> = {
  "pos-tour": { titulo: "Ative as notificações", sub: "Assim a chama não apaga e você não perde nada." },
  "segunda-abertura": { titulo: "Ative as notificações", sub: "Quem liga os avisos mantém a chama acesa por mais tempo." },
  "dia-completo": { titulo: "Ative as notificações", sub: "Amanhã a chama te lembra na hora certa." },
  "primeiro-chat": { titulo: "Quer saber quando um irmão te responder?", sub: "Ative as notificações e veja as mensagens na hora." },
};
export const BENEFICIOS_AVISOS = [
  "Lembrete para manter a chama acesa",
  "Mensagens dos irmãos",
  "Aviso quando alguém aquecer a sua chama",
] as const;

/** Dica para quem negou (Perfil > Conta). */
export function dicaPermissaoNegada(sistema: "ios" | "android" | "desktop"): string {
  if (sistema === "ios") return "Os avisos estão bloqueados. No iPhone: Ajustes › Notificações › Chama Acesa › Permitir notificações.";
  if (sistema === "android") return "Os avisos estão bloqueados. No Android: segure o ícone do app › Informações do app › Notificações › Permitir (ou, no navegador, toque no cadeado ao lado do endereço › Permissões).";
  return "Os avisos estão bloqueados neste navegador. Toque no cadeado ao lado do endereço e permita as notificações.";
}

/** Número da bolinha do ícone do app: mensagens não lidas do chat (0 = limpa). Limite de exibição 99. */
export const numeroDoBadge = (naoLidas: number): number => Math.max(0, Math.min(99, Math.floor(Number(naoLidas)) || 0));
