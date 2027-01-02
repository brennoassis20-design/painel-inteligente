// Menu inferior preso no meio da tela (iPhone, app instalado): às vezes o iOS não devolve a altura da tela depois que o
// teclado fecha, e tudo que é `position: fixed` fica encolhido pela altura do teclado. Regras puras; a tela usa MenuNoLugar.tsx.

/** Diferença menor que isso não é teclado (barra do sistema, arredondamento). */
export const MINIMO_PRESO = 120;

export interface MedidaFixa {
  /** Largura e altura da área fixa agora (px). */
  largura: number;
  altura: number;
  /** Há um campo de texto em foco (teclado aberto é normal: nada a corrigir). */
  digitando: boolean;
}

/** Guarda a maior altura vista em cada largura (virar o aparelho muda a largura e não mistura as duas). */
export function maiorAltura(vistas: Readonly<Record<number, number>>, m: Pick<MedidaFixa, "largura" | "altura">): Record<number, number> {
  const k = Math.round(m.largura);
  return { ...vistas, [k]: Math.max(vistas[k] ?? 0, Math.round(m.altura)) };
}

/** Quanto falta (px) para a área fixa voltar ao tamanho inteiro; 0 = está no lugar. */
export function faltaNaTela(vistas: Readonly<Record<number, number>>, m: MedidaFixa): number {
  if (m.digitando) return 0;
  const cheia = vistas[Math.round(m.largura)] ?? 0;
  const falta = cheia - Math.round(m.altura);
  return falta > MINIMO_PRESO && falta < cheia ? falta : 0;
}

/** Tipos de <input> que abrem o teclado. */
export function abreTeclado(tag: string, tipo = "text"): boolean {
  const t = tag.toUpperCase();
  if (t === "TEXTAREA") return true;
  return t === "INPUT" && !["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"].includes(tipo.toLowerCase());
}
