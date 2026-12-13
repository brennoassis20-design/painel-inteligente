// Camada única de compra do Premium no app ANDROID (Google Play). `comprar(plano)` usa a Digital Goods API + Payment Request
// (método https://play.google.com/billing). Na web/iPhone NÃO se usa esta camada: o checkout Eduzz segue como sempre
// (OfertasBloco). Dentro do app Android é PROIBIDO mostrar ou abrir link de pagamento fora do Google Play.
import { SKU_MENSAL, SKU_VITALICIO, type SkuPlay } from "./google-play.ts";
import { precosDe } from "./precos.ts";

export type PlanoCompra = "mensal" | "vitalicio";
export const SKU_PLAY: Record<PlanoCompra, SkuPlay> = { mensal: SKU_MENSAL, vitalicio: SKU_VITALICIO };
export const URL_PLAY_BILLING = "https://play.google.com/billing";

/** NEXT_PUBLIC_CHAMA_PLAY_BILLING=on liga a cobrança do Google no Android. Desligado = "Premium em breve" (sem Eduzz). */
export const playBillingLigado = (valor: string | undefined | null): boolean => String(valor || "").trim().toLowerCase() === "on";

// Tipos mínimos da Digital Goods API (não existem no lib.dom).
interface ItemDigital { itemId: string; title?: string; price?: { currency: string; value: string } }
interface ServicoDigital {
  getDetails(ids: string[]): Promise<ItemDigital[]>;
  listPurchases(): Promise<{ itemId: string; purchaseToken: string }[]>;
}
type JanelaPlay = { getDigitalGoodsService?: (url: string) => Promise<ServicoDigital>; PaymentRequest?: new (metodos: unknown[]) => { show(): Promise<{ details?: { purchaseToken?: string }; complete(r?: string): Promise<void> }> } };

/** Dentro do app Android da Play Store o navegador expõe `getDigitalGoodsService`. */
export function googlePlayDisponivel(janela: object | null | undefined = typeof window !== "undefined" ? window : null): boolean {
  return Boolean(janela && "getDigitalGoodsService" in janela);
}

export interface DepsCompra {
  janela?: object | null;
  /** Envia o token ao servidor (rota /api/membros/chama-google-play), que valida no Google. */
  enviar(sku: SkuPlay, purchaseToken: string): Promise<{ ok: boolean; erro?: string }>;
}
export type ResultadoCompra =
  | { estado: "ok"; sku: SkuPlay }
  | { estado: "cancelado" }
  | { estado: "indisponivel"; mensagem: string }
  | { estado: "erro"; mensagem: string };

const MSG_INDISPONIVEL = "A cobrança do Google Play só funciona dentro do app instalado pela Play Store.";
const MSG_ERRO = "Não foi possível concluir a compra agora. Se algum valor foi cobrado, use “Restaurar compras” em Minha conta.";

async function servico(janela: object): Promise<ServicoDigital> {
  return (janela as JanelaPlay).getDigitalGoodsService!(URL_PLAY_BILLING);
}

/** Compra o plano pelo Google Play. Nunca abre link externo. */
export async function comprar(plano: PlanoCompra, deps: DepsCompra): Promise<ResultadoCompra> {
  const janela = deps.janela ?? (typeof window !== "undefined" ? window : null);
  if (!janela || !googlePlayDisponivel(janela)) return { estado: "indisponivel", mensagem: MSG_INDISPONIVEL };
  const sku = SKU_PLAY[plano];
  const J = janela as JanelaPlay;
  try {
    await servico(janela); // confirma que o Play Billing responde antes de abrir o pagamento
    if (!J.PaymentRequest) return { estado: "indisponivel", mensagem: MSG_INDISPONIVEL };
    const pedido = new J.PaymentRequest([{ supportedMethods: URL_PLAY_BILLING, data: { sku } }]);
    let resposta;
    try {
      resposta = await pedido.show();
    } catch (e) {
      const nome = (e as { name?: string })?.name;
      if (nome === "AbortError" || nome === "NotAllowedError") return { estado: "cancelado" };
      return { estado: "erro", mensagem: MSG_ERRO };
    }
    const token = resposta.details?.purchaseToken;
    if (!token) { await resposta.complete("fail").catch(() => undefined); return { estado: "erro", mensagem: MSG_ERRO }; }
    const r = await deps.enviar(sku, token);
    // "success" só depois que o servidor validou no Google; senão o Google devolve o valor ao cliente.
    await resposta.complete(r.ok ? "success" : "fail").catch(() => undefined);
    return r.ok ? { estado: "ok", sku } : { estado: "erro", mensagem: r.erro || MSG_ERRO };
  } catch {
    return { estado: "erro", mensagem: MSG_ERRO };
  }
}

/** Compras já feitas pela conta Google do aparelho: reenvia ao servidor (reinstalou, trocou de celular). */
export async function restaurarCompras(deps: DepsCompra): Promise<{ estado: "ok"; recuperadas: number } | { estado: "indisponivel" | "erro"; mensagem: string }> {
  const janela = deps.janela ?? (typeof window !== "undefined" ? window : null);
  if (!janela || !googlePlayDisponivel(janela)) return { estado: "indisponivel", mensagem: MSG_INDISPONIVEL };
  try {
    const lista = await (await servico(janela)).listPurchases();
    let recuperadas = 0;
    for (const c of lista) {
      if (c.itemId !== SKU_MENSAL && c.itemId !== SKU_VITALICIO) continue;
      if ((await deps.enviar(c.itemId, c.purchaseToken)).ok) recuperadas += 1;
    }
    return { estado: "ok", recuperadas };
  } catch {
    return { estado: "erro", mensagem: "Não consegui consultar suas compras agora. Tente de novo." };
  }
}

export interface PrecosExibidos { mensal: string; vitalicio: string; origem: "google" | "padrao" }
/** "R$ 9,90" a partir do preço do Google (currency + value); null se vier algo estranho. */
export function formatarPrecoPlay(p: { currency?: string; value?: string } | undefined): string | null {
  const n = Number(String(p?.value ?? "").replace(",", "."));
  if (!p?.currency || !Number.isFinite(n) || n <= 0) return null;
  try { return new Intl.NumberFormat("pt-BR", { style: "currency", currency: p.currency }).format(n).replaceAll(String.fromCharCode(160), " "); } catch { return null; }
}

/** Preços para mostrar: os do Google (getDetails) quando houver; senão os fixos (R$ 9,90 / R$ 79,90). */
export async function precosParaMostrar(janela: object | null = typeof window !== "undefined" ? window : null): Promise<PrecosExibidos> {
  const padrao = precosDe("android");
  const fallback: PrecosExibidos = { mensal: padrao.mensal, vitalicio: padrao.vitalicio, origem: "padrao" };
  if (!janela || !googlePlayDisponivel(janela)) return fallback;
  try {
    const itens = await (await servico(janela)).getDetails([SKU_MENSAL, SKU_VITALICIO]);
    const mensal = formatarPrecoPlay(itens.find((i) => i.itemId === SKU_MENSAL)?.price);
    const vitalicio = formatarPrecoPlay(itens.find((i) => i.itemId === SKU_VITALICIO)?.price);
    return mensal || vitalicio ? { mensal: mensal ?? padrao.mensal, vitalicio: vitalicio ?? padrao.vitalicio, origem: "google" } : fallback;
  } catch {
    return fallback;
  }
}
