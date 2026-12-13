// Google Play (servidor): conta de serviço, Google Play Developer API (androidpublisher v3) e gravação em mp_access.
// Sem GOOGLE_PLAY_SERVICE_ACCOUNT_JSON (base64) nada disto roda: as rotas respondem 503.
import { createSign } from "node:crypto";
import { supabaseRest } from "@/lib/panel-server";
import { findProduct, OpError, type Area } from "@/lib/membros";
import { acessoDaAssinatura, acessoDoProduto, PACOTE_PLAY, SKU_MENSAL, SKU_VITALICIO, PROVEDOR_PLAY, type AcessoGoogle, type DepsRtdn, type SkuPlay } from "./google-play";

interface ContaServico { client_email: string; private_key: string }
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACOTE_PLAY}`;
const enc = encodeURIComponent;

export function contaDeServico(env: Record<string, string | undefined> = process.env): ContaServico | null {
  const bruto = (env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON || "").trim();
  if (!bruto) return null;
  try {
    const j = JSON.parse(Buffer.from(bruto, "base64").toString("utf8")) as Partial<ContaServico>;
    return j.client_email && j.private_key ? { client_email: j.client_email, private_key: j.private_key } : null;
  } catch {
    return null;
  }
}
export const playConfigurado = () => Boolean(contaDeServico());

const b64u = (v: Buffer | string) => Buffer.from(v).toString("base64url");
/** JWT RS256 para trocar por um token de acesso (escopo androidpublisher). */
export function assinarJwt(conta: ContaServico, agoraSeg = Math.floor(Date.now() / 1000)): string {
  const corpo = `${b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64u(JSON.stringify({ iss: conta.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud: "https://oauth2.googleapis.com/token", iat: agoraSeg, exp: agoraSeg + 3300 }))}`;
  return `${corpo}.${b64u(createSign("RSA-SHA256").update(corpo).sign(conta.private_key))}`;
}

let cacheToken: { token: string; ate: number } | null = null;
async function tokenGoogle(): Promise<string> {
  if (cacheToken && cacheToken.ate > Date.now() + 60_000) return cacheToken.token;
  const conta = contaDeServico();
  if (!conta) throw new OpError("Cobrança do Google ainda não configurada.");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: assinarJwt(conta) }) });
  if (!r.ok) throw new OpError("Não consegui falar com o Google agora. Tente de novo.");
  const j = (await r.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new OpError("O Google não devolveu o acesso.");
  cacheToken = { token: j.access_token, ate: Date.now() + (j.expires_in ?? 3000) * 1000 };
  return cacheToken.token;
}

async function chamar<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${API}${caminho}`, { ...init, headers: { Authorization: `Bearer ${await tokenGoogle()}`, "Content-Type": "application/json", ...(init.headers || {}) } });
  if (!r.ok) throw new OpError(r.status === 404 || r.status === 410 ? "Compra não encontrada no Google." : "O Google recusou a consulta da compra.");
  const texto = await r.text();
  return (texto ? JSON.parse(texto) : {}) as T;
}

/** Consulta a compra no Google e converte em acesso (função pura faz a decisão). */
export async function consultarCompra(tipo: "assinatura" | "produto", sku: SkuPlay, token: string): Promise<AcessoGoogle> {
  if (tipo === "assinatura") return acessoDaAssinatura(await chamar(`/purchases/subscriptionsv2/tokens/${enc(token)}`), Date.now(), sku);
  return acessoDoProduto(await chamar(`/purchases/products/${enc(sku)}/tokens/${enc(token)}`), sku);
}
export const tipoDoSku = (sku: SkuPlay): "assinatura" | "produto" => (sku === SKU_MENSAL ? "assinatura" : "produto");

/** Confirma (acknowledge) a compra: sem isto o Google reembolsa em 3 dias. */
export async function confirmarCompra(sku: SkuPlay, token: string): Promise<void> {
  const caminho = sku === SKU_MENSAL ? `/purchases/subscriptions/${enc(SKU_MENSAL)}/tokens/${enc(token)}:acknowledge` : `/purchases/products/${enc(SKU_VITALICIO)}/tokens/${enc(token)}:acknowledge`;
  await chamar(caminho, { method: "POST", body: "{}" });
}

/** Grava o acesso em mp_access (igual ao webhook da Eduzz: produto da área, status, vencimento) e o vínculo token -> e-mail. */
export async function gravarAcessoGoogle(args: { email: string; areaId: number; token: string; acesso: AcessoGoogle; area?: Pick<Area, "id"> }): Promise<void> {
  const produto = await findProduct(args.area ?? { id: args.areaId }, args.acesso.slug);
  const agora = new Date().toISOString();
  await supabaseRest("/mp_access?on_conflict=email,product_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ email: args.email, product_id: produto.id, status: args.acesso.valido ? "active" : args.acesso.status, expires_at: args.acesso.expiraEm, provider: PROVEDOR_PLAY, order_id: args.acesso.orderId, updated_at: agora }),
  });
  await supabaseRest("/chama_google_play?on_conflict=purchase_token", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ purchase_token: args.token, email: args.email, area_id: args.areaId, sku: args.acesso.sku, order_id: args.acesso.orderId, status: args.acesso.valido ? "active" : args.acesso.status, expira_em: args.acesso.expiraEm, atualizado: agora }),
  });
}

export async function donoDoToken(token: string): Promise<{ email: string; areaId: number } | null> {
  const r = await supabaseRest<{ email: string; area_id: number }[]>(`/chama_google_play?purchase_token=eq.${enc(token)}&select=email,area_id&limit=1`);
  return r[0] ? { email: r[0].email, areaId: r[0].area_id } : null;
}

export const depsRtdnReais: DepsRtdn = {
  consultar: (ev) => consultarCompra(ev.tipo, ev.sku, ev.token),
  vinculo: donoDoToken,
  gravar: (v) => gravarAcessoGoogle(v),
};
