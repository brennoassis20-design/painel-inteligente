// Regra pura (sem banco): quem usa o Chama Acesa e quem já pagou.
//   CHAMA_AREA_SLUG            área onde o app existe (padrão: chama-acesa)
//   CHAMA_PRODUCT_SLUGS        slugs dos produtos que dão o Premium (compra vitalícia ou assinatura em dia, via webhook Eduzz).
//                              Padrão: chama-acesa-21-dias,chama-acesa-mensal (quem já tinha pago continua Premium).
//   CHAMA_EDUZZ_PREMIUM_MENSAL_URL    checkout Eduzz do Premium mensal R$ 9,90 (só web). Sem ela, cai em CHAMA_CHECKOUT_MENSAL_URL.
//   CHAMA_EDUZZ_PREMIUM_VITALICIO_URL checkout Eduzz do Premium vitalício R$ 79,90 (só web). Sem ela, cai em CHAMA_CHECKOUT_VITALICIO_URL.
//   CHAMA_CHECKOUT_MENSAL_URL / CHAMA_CHECKOUT_VITALICIO_URL  ofertas Eduzz anteriores (valem como reserva até as novas existirem)
//   CHAMA_PARCELA_VITALICIO    texto pronto da parcela, ex.: "3x de R$ 26,63" (não definida = sem parcela: "R$ 79,90 à vista ou parcelado")
//   CHAMA_PRODUCT_MENSAL_SLUG  slug do produto da assinatura mensal (padrão: chama-acesa-mensal); só serve para mostrar o plano na Conta
//   CHAMA_LIGA_REAL_MINIMO     membros ativos na mesma liga na semana para trocar o ranking fictício pelo real (padrão 10)
//   CHAMA_CHECKOUT_URL         checkout antigo (pagamento único): só vale se as duas URLs novas não existirem
//   CHAMA_365_URL              oferta "Chama Acesa 365" mostrada ao fim do dia 21 (vazio = não mostra)
//   CHAMA_ARMAZENAMENTO        "supabase" (padrão) ou "local" (navegador, enquanto a migration não foi aplicada)
//   CHAMA_DEV_LIBERAR          só fora de produção: "pago" libera tudo para qualquer logado
// Duas plataformas (lib/chama-acesa/plataforma.ts), mesmo modelo: núcleo grátis para sempre + Premium R$ 9,90/mês ou R$ 79,90.
//   web     (navegador/PWA/iPhone): o Premium é cobrado pela Eduzz (links acima).
//   android (app da Google Play): o Premium é cobrado só pelo Google Play; aqui nenhum link de pagamento externo (Eduzz) é devolvido.
// `pago` = comprou (Eduzz na web; Eduzz ou Google Play no Android) ou é admin.
import type { PlanoChama } from "./conta.ts";
import { precosDe, type OfertasChama } from "./precos.ts";
import type { Plataforma } from "./plataforma.ts";
import type { GratidaoChama } from "./premium.ts";

export interface ChamaAcesso {
  app: boolean;
  pago: boolean;
  /** Qual acesso a pessoa tem: grátis, assinatura mensal, vitalício (qualquer outro produto pago) ou administrador. */
  plano: PlanoChama;
  /** A Bíblia é grátis para sempre: vale para qualquer logado na área, comprou ou não. */
  biblia: boolean;
  /** Link antigo (pagamento único). Só usado quando `ofertas` não tem nenhum link. */
  checkoutUrl: string | null;
  ofertas: OfertasChama;
  oferta365Url: string | null;
  armazenamento: "supabase" | "local";
  /** Links da oferta de gratidão (R$ 5, 10, 20). Vazios = o item não aparece. */
  gratidao: GratidaoChama;
  plataforma: Plataforma;
}

function lista(valor: string | undefined): string[] {
  return String(valor || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function areaDoChama(env: Record<string, string | undefined> = process.env): string {
  return (env.CHAMA_AREA_SLUG || "chama-acesa").trim().toLowerCase();
}

function urlSegura(valor: string | undefined): string | null {
  const v = (valor || "").trim();
  return /^https:\/\//i.test(v) ? v : null;
}

/** Links Eduzz do Premium na web: as ofertas novas (CHAMA_EDUZZ_PREMIUM_*) e, se faltarem, as ofertas anteriores (CHAMA_CHECKOUT_*). */
export function linksPremiumWeb(env: Record<string, string | undefined>): { vitalicioUrl: string | null; mensalUrl: string | null } {
  return {
    vitalicioUrl: urlSegura(env.CHAMA_EDUZZ_PREMIUM_VITALICIO_URL) ?? urlSegura(env.CHAMA_CHECKOUT_VITALICIO_URL),
    mensalUrl: urlSegura(env.CHAMA_EDUZZ_PREMIUM_MENSAL_URL) ?? urlSegura(env.CHAMA_CHECKOUT_MENSAL_URL),
  };
}

/** Bíblia dentro do app: sempre liberada para quem está logado na área, sem compra, sem dia 4 trancado, sem prazo. */
export function bibliaLiberada(): boolean {
  return true;
}

export function calcularAcesso(args: {
  areaSlug: string;
  produtos: { slug: string; owned: boolean }[];
  admin: boolean;
  env?: Record<string, string | undefined>;
  /** "web" (padrão: teste de 3 dias + checkout Eduzz) ou "android" (núcleo grátis; nenhum link de pagamento fora do Google Play). */
  plataforma?: Plataforma;
}): ChamaAcesso | null {
  const env = args.env ?? process.env;
  if (args.areaSlug.toLowerCase() !== areaDoChama(env)) return null;
  const slugs = lista(env.CHAMA_PRODUCT_SLUGS ?? "chama-acesa-21-dias,chama-acesa-mensal");
  const mensal = (env.CHAMA_PRODUCT_MENSAL_SLUG || "chama-acesa-mensal").trim().toLowerCase();
  let pago = args.admin || args.produtos.some((p) => p.owned && slugs.includes(p.slug.toLowerCase()));
  if (env.NODE_ENV !== "production" && (env.CHAMA_DEV_LIBERAR || "").toLowerCase() === "pago") pago = true;
  const donoMensal = args.produtos.some((p) => p.owned && p.slug.toLowerCase() === mensal);
  const plano: PlanoChama = args.admin ? "admin" : !pago ? "gratis" : donoMensal && !args.produtos.some((p) => p.owned && slugs.includes(p.slug.toLowerCase()) && p.slug.toLowerCase() !== mensal) ? "mensal" : "vitalicio";
  const plataforma: Plataforma = args.plataforma === "android" ? "android" : "web";
  const android = plataforma === "android";
  const parcelaPadrao = precosDe(plataforma).parcelaPadrao;
  return {
    app: true,
    pago,
    plano,
    biblia: bibliaLiberada(),
    // No Android (política do Google Play) nenhum link de pagamento externo sai do servidor.
    checkoutUrl: android ? null : urlSegura(env.CHAMA_CHECKOUT_URL),
    ofertas: android
      ? { vitalicioUrl: null, mensalUrl: null, parcelaVitalicio: null }
      : { ...linksPremiumWeb(env), parcelaVitalicio: env.CHAMA_PARCELA_VITALICIO === undefined ? parcelaPadrao : env.CHAMA_PARCELA_VITALICIO.trim().slice(0, 40) || null },
    oferta365Url: android ? null : urlSegura(env.CHAMA_365_URL),
    // TODO(play-billing): gratidão/doação no Android também teria de ser Play Billing; na web o modelo antigo não tem gratidão.
    gratidao: { v5: null, v10: null, v20: null },
    plataforma,
    armazenamento: (env.CHAMA_ARMAZENAMENTO || "supabase").trim().toLowerCase() === "local" ? "local" : "supabase",
  };
}

/** Ícones oficiais do app (public/chama-acesa/): valem mesmo que a área no banco não tenha ícone. */
export const CHAMA_ICONES = { i180: "/chama-acesa/icone-180.png", i192: "/chama-acesa/icone-192.png", i512: "/chama-acesa/icone-512.png" };
export const CHAMA_COR = "#0B0D14"; // fundo do tema escuro (padrão): abertura do app instalado sem piscar
export const CHAMA_NOME = "Chama Acesa";
