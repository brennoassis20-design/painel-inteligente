import { jsonError } from "@/lib/panel-server";
import { processarRtdn } from "@/lib/chama-acesa/google-play";
import { depsRtdnReais, playConfigurado } from "@/lib/chama-acesa/google-play-servidor";

// Notificações em tempo real do Google Play (RTDN) via Pub/Sub push: renovação, cancelamento, vencimento, reembolso.
// URL: /api/webhooks/google-play?secret=<GOOGLE_PLAY_RTDN_SECRET>. O Pub/Sub reenvia se a resposta não for 2xx.
export async function POST(request: Request) {
  const segredo = (process.env.GOOGLE_PLAY_RTDN_SECRET || "").trim();
  if (!segredo || !playConfigurado()) return jsonError("Cobrança do Google ainda não configurada.", 503);
  if (new URL(request.url).searchParams.get("secret") !== segredo) return jsonError("Não autorizado.", 401);
  const corpo = await request.json().catch(() => null);
  try {
    return Response.json(await processarRtdn(corpo, depsRtdnReais));
  } catch (error) {
    console.error("google-play-rtdn", error instanceof Error ? error.message : error);
    return jsonError("Falha ao processar; o Google vai reenviar.", 500);
  }
}
