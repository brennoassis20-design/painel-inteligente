// Quando e como ensinar a instalar o app (regra pura, sem tela). Usada pelo cartão do Hoje, pelo sininho e pelo 1º passo do tour.
import type { Plataforma } from "./plataforma.ts";

export type VisaoInstalar = "nada" | "ios" | "ios-outro" | "android" | "android-outro";

export interface SituacaoInstalar {
  /** "android" = app da Play Store (TWA): nunca ensina a instalar. */
  plataformaApp: Plataforma;
  /** display-mode standalone / navigator.standalone. */
  instalado: boolean;
  sistema: "ios" | "android" | "desktop";
  /** Navegador dentro de Instagram/Facebook/WhatsApp/TikTok. */
  navegadorInterno: boolean;
  /** iPhone/iPad com Chrome, Firefox, Edge… (só o Safari instala). */
  iosNaoSafari: boolean;
}

/** Qual instrução mostrar. "nada" = não mostrar (já instalado, computador ou app da Play Store). */
export function visaoDeInstalacao(s: SituacaoInstalar): VisaoInstalar {
  if (s.plataformaApp === "android" || s.instalado || s.sistema === "desktop") return "nada";
  if (s.sistema === "ios") return s.navegadorInterno || s.iosNaoSafari ? "ios-outro" : "ios";
  return s.navegadorInterno ? "android-outro" : "android";
}
