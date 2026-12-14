// Preços do Chama Acesa (texto de tela), por plataforma.
// Desde dez/2026 as duas plataformas têm o mesmo modelo: núcleo grátis para sempre + Premium R$ 9,90/mês ou R$ 79,90 vitalício.
//  - web/iPhone (PWA): o Premium é cobrado pela Eduzz (nunca pela Google Play).
//  - android (Google Play): cobrança só pelo Google Play (nunca Eduzz nem link externo dentro do app).
// Os valores reais cobrados são os das ofertas na Eduzz (web) e dos produtos do Play Console (android); aqui só o que aparece escrito.
import type { Plataforma } from "./plataforma.ts";

export interface PrecosChama {
  mensal: string;
  vitalicio: string;
  /** 12 meses no mensal. Aparece na tela de cobrança como comparação com o vitalício. */
  total12: string;
  /** Parcela do vitalício quando CHAMA_PARCELA_VITALICIO não está definida (null = "à vista ou parcelado"). */
  parcelaPadrao: string | null;
}
export const PRECOS: Record<Plataforma, PrecosChama> = {
  web: { mensal: "R$ 9,90", vitalicio: "R$ 79,90", total12: "R$ 118,80", parcelaPadrao: null },
  android: { mensal: "R$ 9,90", vitalicio: "R$ 79,90", total12: "R$ 118,80", parcelaPadrao: null },
};
export const precosDe = (p: Plataforma | null | undefined): PrecosChama => PRECOS[p === "android" ? "android" : "web"];

// Atalhos do modelo web.
export const PRECO_MENSAL = PRECOS.web.mensal;
export const PRECO_VITALICIO = PRECOS.web.vitalicio;
export const TOTAL_MENSAL_12_MESES = PRECOS.web.total12;
export const PARCELA_PADRAO: string | null = PRECOS.web.parcelaPadrao;

export interface OfertasChama {
  /** Checkout Eduzz do plano vitalício (só web). */
  vitalicioUrl: string | null;
  /** Checkout Eduzz da assinatura mensal (só web). */
  mensalUrl: string | null;
  /** Texto pronto da parcela (ex.: "12x de R$ 14,96"). Vazio = a tela diz "R$ 147 à vista ou parcelado". */
  parcelaVitalicio: string | null;
}

/** Textos do bloco do vitalício: linha grande e linha de apoio. */
export function textosVitalicio(parcela: string | null | undefined, plataforma: Plataforma = "web"): { grande: string; apoio: string } {
  const p = (parcela || "").trim();
  const v = precosDe(plataforma).vitalicio;
  return p
    ? { grande: p, apoio: `ou ${v} à vista` }
    : { grande: `${v} à vista ou parcelado`, apoio: "pagamento único" };
}

/** Tem as duas ofertas novas? Sem nenhuma, a tela cai no botão único do link antigo (CHAMA_CHECKOUT_URL). */
export const temOfertas = (o: OfertasChama | null | undefined): o is OfertasChama => Boolean(o && (o.vitalicioUrl || o.mensalUrl));
