// Camada única de compra: `comprar(plano)`. Hoje abre o checkout web (Eduzz). No futuro, dentro do app Android
// (TWA/Play Store), usará a cobrança do Google Play (Digital Goods API + Payment Request). Ainda NÃO ativado.
export type PlanoCompra = "mensal" | "vitalicio" | "gratidao-5" | "gratidao-10" | "gratidao-20";

export interface ContextoCompra {
  /** Links de checkout web (já com UTM) por plano. */
  urls: Partial<Record<PlanoCompra, string | null>>;
  /** Como abrir o link (padrão: window.open). Injetável para teste. */
  abrir?: (url: string) => void;
  /** Janela onde procurar a Digital Goods API (injetável para teste). */
  janela?: object | null;
}
export type ResultadoCompra = { via: "web"; url: string } | { via: "play"; sku: string } | { via: "indisponivel" };

/** Dentro do app Android da Play Store o navegador expõe `getDigitalGoodsService`. */
export function googlePlayDisponivel(janela: object | null | undefined = typeof window !== "undefined" ? window : null): boolean {
  return Boolean(janela && "getDigitalGoodsService" in janela);
}

/** SKUs a cadastrar no Google Play Console quando o app Android existir. */
export const SKU_PLAY: Record<PlanoCompra, string> = {
  mensal: "chama_premium_mensal",
  vitalicio: "chama_premium_vitalicio",
  "gratidao-5": "chama_gratidao_5",
  "gratidao-10": "chama_gratidao_10",
  "gratidao-20": "chama_gratidao_20",
};

/** Liga a cobrança do Google Play. Mantenha false até o app Android existir e os SKUs estarem criados no Play Console. */
export const USAR_GOOGLE_PLAY = false;

export async function comprar(plano: PlanoCompra, ctx: ContextoCompra): Promise<ResultadoCompra> {
  if (USAR_GOOGLE_PLAY && googlePlayDisponivel(ctx.janela)) {
    // TODO(google-play): const servico = await window.getDigitalGoodsService("https://play.google.com/billing");
    //   const [item] = await servico.getDetails([SKU_PLAY[plano]]);
    //   const pedido = new PaymentRequest([{ supportedMethods: "https://play.google.com/billing", data: { sku: SKU_PLAY[plano] } }]);
    //   const resposta = await pedido.show(); -> validar o purchaseToken NO SERVIDOR antes de liberar o Premium; depois servico.consume/acknowledge.
    return { via: "play", sku: SKU_PLAY[plano] };
  }
  const url = ctx.urls[plano];
  if (!url) return { via: "indisponivel" };
  (ctx.abrir ?? ((u: string) => void window.open(u, "_blank", "noopener,noreferrer")))(url);
  return { via: "web", url };
}
