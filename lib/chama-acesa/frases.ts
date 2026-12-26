// Comentários prontos da Comunidade: a pessoa escolhe uma frase, nunca digita. O banco guarda só o código (chama_comentarios.frase).
// Pode mudar o texto e criar códigos novos; não reaproveite nem apague um código em uso (o comentário antigo sumiria).
export const FRASES = {
  constancia: "Que constância linda! 🔥",
  juntos: "Seguimos juntos! 🤝",
  proxima_meta: "Rumo à próxima meta! 💪",
  nao_apaga: "Não deixa apagar! 🕯️",
  de_volta: "Que bom te ver de volta! 🤗",
  recomecar: "Recomeçar também é vitória! 🌅",
  subida: "Parabéns pela subida! 🏆",
  la_em_cima: "Te vejo lá em cima! 😄",
  palavra: "A Palavra transforma! 📖",
  no_coracao: "Guardada no coração! ❤️",
  gloria: "Glória a Deus! 🙌",
  abencoe: "Deus te abençoe! 🙏",
  inspiracao: "Que inspiração! ✨",
} as const;
export type Frase = keyof typeof FRASES;

const POR_TIPO: Record<string, readonly Frase[]> = {
  dia: ["constancia", "juntos"],
  meta: ["constancia", "proxima_meta", "nao_apaga"],
  restaurada: ["de_volta", "recomecar"],
  liga: ["subida", "la_em_cima"],
  plano: ["palavra", "no_coracao"],
  versos: ["palavra", "no_coracao"],
};
const SEMPRE: readonly Frase[] = ["gloria", "abencoe", "inspiracao"];

/** Frases oferecidas em cada tipo de conquista: as dela primeiro, depois as que servem para todas. */
export const frasesDe = (tipo: string): Frase[] => [...(Object.hasOwn(POR_TIPO, tipo) ? POR_TIPO[tipo] : []), ...SEMPRE];
/** Texto da frase; null se o código não existe. */
export const textoDaFrase = (frase: string): string | null => (Object.hasOwn(FRASES, frase) ? FRASES[frase as Frase] : null);
export const podeUsarFrase = (tipo: string, frase: unknown): frase is Frase => (frasesDe(tipo) as unknown[]).includes(frase);
