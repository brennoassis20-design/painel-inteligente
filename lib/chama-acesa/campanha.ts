// Campanha "o app agora é gratuito + tem bate-papo" (14/12/2026): regras puras. Envio da manhã = todos; da noite = só quem ainda não acendeu a chama hoje.
export type Envio = "manha" | "noite";
export const CAMPANHA = "2026-12-14-gratis-batepapo";
export const chaveEnvio = (e: Envio): string => `${CAMPANHA}:${e}`;
export const ehEnvio = (v: unknown): v is Envio => v === "manha" || v === "noite";

export const TEXTO_CAMPANHA: Record<Envio, { titulo: string; corpo: string; botao: string }> = {
  manha: { titulo: "Chama Acesa agora é gratuito — e tem bate-papo 💬", corpo: "Todo o app liberado. Agora você também conversa com seus irmãos: mande uma mensagem, um áudio ou uma foto. Toque para acender sua chama hoje.", botao: "Acender minha chama" },
  noite: { titulo: "Seus irmãos estão conversando 🔥", corpo: "Ainda dá tempo de acender a chama hoje e mandar um oi no Bate-papo. Leva 5 minutos.", botao: "Acender minha chama" },
};

/** Cada envio só sai 1 vez: `marcas` = chaves já gravadas (mp_events). */
export const jaEnviado = (marcas: readonly string[], envio: Envio): boolean => marcas.includes(chaveEnvio(envio));

export interface PessoaCampanha { id: string; email: string | null }

/**
 * Quem recebe à noite: todo mundo que NÃO acendeu hoje (ultima_data diferente de hoje em Brasília) ou que nem tem perfil.
 * `ultimaData` = user_id -> ultima_data do chama_perfil (ausente = sem perfil).
 */
export function quemRecebeNoite(pessoas: readonly PessoaCampanha[], ultimaData: ReadonlyMap<string, string | null>, hoje: string): PessoaCampanha[] {
  return pessoas.filter((p) => ultimaData.get(p.id) !== hoje);
}
