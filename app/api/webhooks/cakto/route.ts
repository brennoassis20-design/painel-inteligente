import { getPublicAppUrl, inviteBuyer, jsonError, supabaseRest } from "@/lib/panel-server";
import { getAreaById, inviteToArea } from "@/lib/membros";
import { createHash, timingSafeEqual } from "node:crypto";

const hash = (v: string) => createHash("sha256").update(v).digest();
const segredoIgual = (a: string | null | undefined, b: string) => timingSafeEqual(hash(a || ""), hash(b));

type CaktoPayload = {
  id?: string;
  secret?: string;
  event?: string;
  event_type?: string;
  type?: string;
  status?: string;
  customer?: {
    id?: string;
    email?: string;
    name?: string;
  };
  buyer?: {
    email?: string;
    name?: string;
  };
  client?: {
    email?: string;
    name?: string;
  };
  purchase?: {
    id?: string;
    status?: string;
  };
  transaction?: {
    id?: string;
    status?: string;
  };
  data?: Record<string, unknown>;
  access_expires_at?: string;
  expires_at?: string;
};

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const secret = process.env.CAKTO_WEBHOOK_SECRET?.trim();

    if (!secret) {
      return jsonError("Webhook sem segredo configurado no servidor.", 503);
    }

    const payload = JSON.parse(rawBody) as CaktoPayload;

    const url = new URL(request.url);
    const providedSecret =
      payload.secret ||
      url.searchParams.get("secret") ||
      request.headers.get("x-webhook-secret") ||
      request.headers.get("x-cakto-webhook-secret") ||
      request.headers.get("x-cakto-secret") ||
      request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

    // Comparação em tempo constante (não revela o segredo pelo tempo de resposta).
    if (!segredoIgual(providedSecret, secret)) {
      return jsonError("Webhook nao autorizado.", 401);
    }

    delete payload.secret;
    const eventType = normalizeEventType(payload);
    const eventId = `${eventType}:${String(
      payload.id || payload.purchase?.id || payload.transaction?.id || payload.data?.id || Date.now(),
    )}`;
    const email = findEmail(payload);

    if (!email) {
      return jsonError("Webhook sem email do comprador.", 400);
    }

    await supabaseRest("/webhook_events", {
      method: "POST",
      headers: {
        Prefer: "resolution=ignore-duplicates",
      },
      body: JSON.stringify({
        provider: "cakto",
        event_id: eventId,
        event_type: eventType,
        payload,
      }),
    });

    let accessStatus = mapEventToAccessStatus(eventType);

    // PIX/boleto gerado, abandono de carrinho etc. nao mexem no acesso de quem ja comprou.
    if (!accessStatus) {
      return Response.json({ ok: true, email, ignored: eventType });
    }

    const plan = planFromPayload(payload);
    const dataCustomer = objectFromData(payload.data, "customer");
    const purchaseId = String(payload.purchase?.id || payload.transaction?.id || payload.data?.id || payload.data?.purchase_id || "");
    const customerId = String(payload.customer?.id || dataCustomer?.id || payload.data?.customer_id || "");
    let expiresAt = accessStatus === "active" ? await accessExpiry(email, plan) : null;

    // Reembolso so do order bump vitalicio: o aluno continua com o Metodo Genio (1 ano a partir da compra).
    if (plan === "vitalicio" && accessStatus === "refunded") {
      accessStatus = "active";
      expiresAt = annualFrom(stringFromData(payload.data, "createdAt"));
    }

    await supabaseRest("/entitlements?on_conflict=email", {
      method: "POST",
      headers: {
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        email,
        access_status: accessStatus,
        access_expires_at: expiresAt,
        cakto_customer_id: customerId || null,
        cakto_purchase_id: purchaseId || null,
        last_event_type: eventType,
        updated_at: new Date().toISOString(),
      }),
    });

    await supabaseRest(`/profiles?email=eq.${encodeURIComponent(email)}`, {
      method: "PATCH",
      body: JSON.stringify({
        access_status: accessStatus,
        access_expires_at: expiresAt,
        cakto_customer_id: customerId || null,
        cakto_purchase_id: purchaseId || null,
        updated_at: new Date().toISOString(),
      }),
    });

    let account = "unchanged";

    if (accessStatus === "active") {
      const name = payload.customer?.name || payload.buyer?.name || payload.client?.name || stringFrom(dataCustomer, "name");
      // Produto de uma área de membros (ex.: Academia do Dollar): conta e convite saem pela área, nunca pelo Painel.
      const areaIds = await caktoAreaIds(payload).catch(() => [] as number[]);
      if (areaIds.length) {
        const results: string[] = [];
        for (const id of areaIds) {
          const area = await getAreaById(id);
          results.push(
            await inviteToArea(area, email, name || undefined).catch((error) => {
              console.error("cakto-invite-area-failed", email, id, error instanceof Error ? error.message : error);
              return "invite_failed";
            }),
          );
        }
        account = results.includes("invited") ? "invited" : results[0];
      } else {
        // O acesso ja foi gravado; se o email falhar, o comprador recupera por "Esqueci minha senha".
        account = await inviteBuyer(email, name || undefined, getPublicAppUrl(request)).catch((error) => {
          console.error("cakto-invite-failed", email, error instanceof Error ? error.message : error);
          return "invite_failed";
        });
      }
    }

    return Response.json({ ok: true, email, accessStatus, account });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Erro no webhook.", 500);
  }
}

// Áreas de membros (que não são a 1) dona do produto/oferta desta compra: ids gravados em mp_products.external_ids como "cakto:<id>".
async function caktoAreaIds(payload: CaktoPayload) {
  const product = stringFrom(objectFromData(payload.data, "product"), "id");
  const offer = stringFrom(objectFromData(payload.data, "offer"), "id");
  const ids = [product ? `cakto:${product}` : "", offer ? `cakto:oferta:${offer}` : ""].filter(Boolean);
  if (!ids.length) return [];
  const filter = `{${ids.map((id) => `"${id.replaceAll('"', "")}"`).join(",")}}`;
  const rows = await supabaseRest<{ area_id: number }[]>(`/mp_products?area_id=neq.1&external_ids=ov.${encodeURIComponent(filter)}&select=area_id`);
  return [...new Set(rows.map((row) => row.area_id))];
}

function normalizeEventType(payload: CaktoPayload) {
  return String(payload.event || payload.event_type || payload.type || payload.status || payload.purchase?.status || payload.transaction?.status || "unknown")
    .toLowerCase()
    .replaceAll(" ", "_");
}

function mapEventToAccessStatus(eventType: string) {
  if (matches(eventType, ["approved", "paid", "completed", "purchase_approved", "payment_approved", "subscription_renewed"])) {
    return "active";
  }

  // Cancelar a assinatura so impede a renovacao: o acesso segue ate access_expires_at.
  if (matches(eventType, ["subscription_canceled", "subscription_cancelled"])) {
    return null;
  }

  if (matches(eventType, ["refund", "refunded", "chargeback", "estorno"])) {
    return "refunded";
  }

  if (matches(eventType, ["expired", "subscription_expired", "access_expired"])) {
    return "expired";
  }

  return null;
}

function matches(value: string, candidates: string[]) {
  return candidates.some((candidate) => value.includes(candidate));
}

function findEmail(payload: CaktoPayload) {
  const email =
    payload.customer?.email ||
    payload.buyer?.email ||
    payload.client?.email ||
    stringFrom(objectFromData(payload.data, "customer"), "email") ||
    stringFromData(payload.data, "email") ||
    stringFromData(payload.data, "customer_email") ||
    stringFromData(payload.data, "buyer_email");

  return email ? email.toLowerCase().trim() : "";
}

function stringFromData(data: Record<string, unknown> | undefined, key: string) {
  const value = data?.[key];
  return typeof value === "string" ? value : "";
}

function objectFromData(data: Record<string, unknown> | undefined, key: string) {
  const value = data?.[key];
  return value && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
}

function stringFrom(data: Record<string, unknown> | undefined, key: string) {
  const value = data?.[key];
  return typeof value === "string" ? value : "";
}

const ACCESS_DAYS = 365;
const GRACE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

// Ids da Cakto (11/11/2026).
// Order bump "Acesso Vitalicio ao Painel Inteligente" (R$ 97): acesso sem vencimento.
const VITALICIO_PRODUCT_ID = "efc079eb-aa85-456d-b222-fa5303f9d6e8";
// Oferta "Downsell 197 - 6 meses" do produto Metodo Genio: 6 meses de painel.
const DOWNSELL_6M_OFFER_ID = "3d7v3st";
const SEMESTRAL_DAYS = 180;
// "Sem vencimento" gravado como data distante: o Math.max abaixo e o upsert do perfil
// tratam vazio como "sem dado" e poderiam trocar por 1 ano.
const VITALICIO_EXPIRES_AT = "2099-12-31T23:59:59.000Z";

type Plan = "anual" | "semestral" | "vitalicio";

function planFromPayload(payload: CaktoPayload): Plan {
  const product = objectFromData(payload.data, "product");
  const offer = objectFromData(payload.data, "offer");
  if (stringFrom(product, "id") === VITALICIO_PRODUCT_ID) return "vitalicio";
  if (stringFrom(offer, "id") === DOWNSELL_6M_OFFER_ID) return "semestral";
  return "anual";
}

// Compra e renovacao garantem o prazo do plano (+ folga para a cobranca da renovacao).
// Usa o maior prazo entre o atual e o novo: evento repetido nao soma tempo extra,
// e a compra do Genio que chega depois do vitalicio nao encurta o acesso.
async function accessExpiry(email: string, plan: Plan) {
  const rows = await supabaseRest<{ access_expires_at: string | null }[]>(
    `/entitlements?email=eq.${encodeURIComponent(email)}&select=access_expires_at`,
  );
  const current = rows[0]?.access_expires_at ? new Date(rows[0].access_expires_at).getTime() : 0;
  const next =
    plan === "vitalicio"
      ? new Date(VITALICIO_EXPIRES_AT).getTime()
      : Date.now() + ((plan === "semestral" ? SEMESTRAL_DAYS : ACCESS_DAYS) + GRACE_DAYS) * DAY_MS;
  return new Date(Math.max(current, next)).toISOString();
}

function annualFrom(createdAt: string) {
  const start = createdAt ? new Date(createdAt).getTime() : Date.now();
  return new Date((Number.isNaN(start) ? Date.now() : start) + (ACCESS_DAYS + GRACE_DAYS) * DAY_MS).toISOString();
}
