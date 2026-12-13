// Cobrança do Google Play (só no app Android): regras PURAS (sem rede, sem banco).
// A parte com rede/banco fica em google-play-servidor.ts. Documentação: docs/google-play-cobranca.md.
import { PACOTE_ANDROID } from "./plataforma.ts";

export const PACOTE_PLAY = PACOTE_ANDROID;
/** Produtos a criar no Play Console (IDs exatos). */
export const SKU_MENSAL = "premium_mensal"; // assinatura, base plan "mensal"
export const SKU_VITALICIO = "premium_vitalicio"; // produto único (compra avulsa)
export const BASE_PLAN_MENSAL = "mensal";
export const SKUS_PLAY = [SKU_MENSAL, SKU_VITALICIO] as const;
export type SkuPlay = (typeof SKUS_PLAY)[number];
export const ehSkuPlay = (v: unknown): v is SkuPlay => v === SKU_MENSAL || v === SKU_VITALICIO;
/** Produtos da área (mp_products.slug) que o acesso do Google grava, os mesmos que a Eduzz já usa. */
export const SLUG_POR_SKU: Record<SkuPlay, string> = { [SKU_MENSAL]: "chama-acesa-mensal", [SKU_VITALICIO]: "chama-acesa-21-dias" };
export const PROVEDOR_PLAY = "google_play";

export interface AcessoGoogle {
  /** true = a pessoa tem direito ao Premium agora. */
  valido: boolean;
  sku: SkuPlay;
  slug: string;
  /** Status para mp_access.status. */
  status: "active" | "expired" | "refunded";
  /** Fim do acesso (assinatura) ou null (vitalício). */
  expiraEm: string | null;
  orderId: string | null;
  /** O Google exige confirmar (acknowledge) a compra em até 3 dias, senão reembolsa. */
  confirmar: boolean;
  teste: boolean;
  motivo?: string;
}

const invalido = (sku: SkuPlay, motivo: string, extra: Partial<AcessoGoogle> = {}): AcessoGoogle => ({ valido: false, sku, slug: SLUG_POR_SKU[sku], status: "expired", expiraEm: null, orderId: null, confirmar: false, teste: false, motivo, ...extra });

// ---- subscriptionsv2.get ----
export interface RespostaAssinatura {
  subscriptionState?: string;
  latestOrderId?: string;
  acknowledgementState?: string;
  testPurchase?: unknown;
  lineItems?: { productId?: string; expiryTime?: string }[];
}
const ESTADOS_COM_ACESSO = new Set(["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"]);

/** Transforma a resposta do Google (assinatura) em acesso. Cancelada mantém o acesso até o fim do período pago. */
export function acessoDaAssinatura(r: RespostaAssinatura | null | undefined, agora: number = Date.now(), sku: SkuPlay = SKU_MENSAL): AcessoGoogle {
  if (!r || typeof r !== "object") return invalido(sku, "Resposta vazia do Google.");
  const item = (r.lineItems ?? []).find((l) => l.productId === sku);
  if (!item) return invalido(sku, "A compra não é deste produto.");
  const expira = item.expiryTime ? new Date(item.expiryTime).getTime() : NaN;
  if (!Number.isFinite(expira)) return invalido(sku, "Sem data de vencimento.");
  const base = { sku, slug: SLUG_POR_SKU[sku], expiraEm: new Date(expira).toISOString(), orderId: r.latestOrderId ?? null, teste: Boolean(r.testPurchase), confirmar: r.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING" };
  const estado = String(r.subscriptionState ?? "");
  if (ESTADOS_COM_ACESSO.has(estado) && expira > agora) return { ...base, valido: true, status: "active" };
  if (estado === "SUBSCRIPTION_STATE_PENDING") return { ...base, valido: false, status: "expired", confirmar: false, motivo: "Pagamento ainda pendente." };
  return { ...base, valido: false, status: "expired", confirmar: false, motivo: "Assinatura sem acesso (vencida, suspensa ou pausada)." };
}

// ---- products.get (vitalício) ----
export interface RespostaProduto {
  /** 0 = comprado, 1 = cancelado/reembolsado, 2 = pendente. */
  purchaseState?: number;
  /** 0 = não confirmado, 1 = confirmado. */
  acknowledgementState?: number;
  orderId?: string;
  purchaseType?: number; // 0 = teste
  productId?: string;
}
export function acessoDoProduto(r: RespostaProduto | null | undefined, sku: SkuPlay = SKU_VITALICIO): AcessoGoogle {
  if (!r || typeof r !== "object") return invalido(sku, "Resposta vazia do Google.");
  if (r.productId && r.productId !== sku) return invalido(sku, "A compra não é deste produto.");
  const base = { sku, slug: SLUG_POR_SKU[sku], expiraEm: null, orderId: r.orderId ?? null, teste: r.purchaseType === 0 };
  if (r.purchaseState === 0) return { ...base, valido: true, status: "active", confirmar: r.acknowledgementState === 0 };
  if (r.purchaseState === 1) return { ...base, valido: false, status: "refunded", confirmar: false, motivo: "Compra cancelada ou reembolsada." };
  return { ...base, valido: false, status: "expired", confirmar: false, motivo: "Pagamento ainda pendente." };
}

// ---- Notificações em tempo real (RTDN, Pub/Sub push) ----
export type EventoRtdn =
  | { tipo: "assinatura"; token: string; sku: SkuPlay }
  | { tipo: "produto"; token: string; sku: SkuPlay }
  | { tipo: "ignorar"; motivo: string };

/** Lê o corpo do push do Pub/Sub: { message: { data: base64(JSON) } }. */
export function lerRtdn(corpo: unknown): EventoRtdn {
  const data = (corpo as { message?: { data?: string } } | null)?.message?.data;
  if (!data) return { tipo: "ignorar", motivo: "sem dados" };
  let m: { packageName?: string; subscriptionNotification?: { purchaseToken?: string; subscriptionId?: string }; oneTimeProductNotification?: { purchaseToken?: string; sku?: string }; testNotification?: unknown };
  try { m = JSON.parse(Buffer.from(data, "base64").toString("utf8")); } catch { return { tipo: "ignorar", motivo: "dados ilegíveis" }; }
  if (m.packageName !== PACOTE_PLAY) return { tipo: "ignorar", motivo: "outro pacote" };
  if (m.testNotification) return { tipo: "ignorar", motivo: "notificação de teste" };
  const a = m.subscriptionNotification;
  if (a?.purchaseToken && a.subscriptionId === SKU_MENSAL) return { tipo: "assinatura", token: a.purchaseToken, sku: SKU_MENSAL };
  const p = m.oneTimeProductNotification;
  if (p?.purchaseToken && p.sku === SKU_VITALICIO) return { tipo: "produto", token: p.purchaseToken, sku: SKU_VITALICIO };
  return { tipo: "ignorar", motivo: "evento sem produto do Chama Acesa" };
}

export interface DepsRtdn {
  /** Reconsulta a compra no Google (a notificação só avisa; o dado vem da API). */
  consultar(evento: { tipo: "assinatura" | "produto"; token: string; sku: SkuPlay }): Promise<AcessoGoogle>;
  /** Quem é o dono do token (gravado quando a pessoa comprou). null = token desconhecido. */
  vinculo(token: string): Promise<{ email: string; areaId: number } | null>;
  /** Atualiza mp_access (status e vencimento) e o registro do token. */
  gravar(v: { email: string; areaId: number; token: string; acesso: AcessoGoogle }): Promise<void>;
}
export type ResultadoRtdn = { ok: true; atualizado: boolean; status?: AcessoGoogle["status"]; expiraEm?: string | null; motivo?: string };

/** Renovação, cancelamento, vencimento ou reembolso: reconsulta o Google e grava o novo vencimento/status. */
export async function processarRtdn(corpo: unknown, deps: DepsRtdn): Promise<ResultadoRtdn> {
  const ev = lerRtdn(corpo);
  if (ev.tipo === "ignorar") return { ok: true, atualizado: false, motivo: ev.motivo };
  const v = await deps.vinculo(ev.token);
  if (!v) return { ok: true, atualizado: false, motivo: "token desconhecido" };
  const acesso = await deps.consultar(ev);
  await deps.gravar({ email: v.email, areaId: v.areaId, token: ev.token, acesso });
  return { ok: true, atualizado: true, status: acesso.valido ? "active" : acesso.status, expiraEm: acesso.expiraEm };
}
