import { jsonError } from "@/lib/panel-server";
import { limparMidias } from "@/lib/chama-acesa/chat-limpeza";

export const maxDuration = 60;

// Limpeza das fotos e áudios do chat com mais de 15 dias (e arquivos sem mensagem). Chamar 1x por dia pelo timer da VPS:
//   curl -fsS -H "Authorization: Bearer $CHAMA_CRON_SECRET" https://<endereço do painel>/api/membros/chama-chat-limpeza
// ?dry=1 só conta, sem apagar. Mesmo segredo do chama-lembrete (CRON_SECRET ou CHAMA_CRON_SECRET).
function authorized(request: Request) {
  const secrets = [process.env.CRON_SECRET, process.env.CHAMA_CRON_SECRET].map((s) => s?.trim()).filter(Boolean);
  if (!secrets.length) return false;
  const bearer = (request.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1];
  return secrets.some((secret) => bearer === secret);
}

export async function GET(request: Request) {
  if (!authorized(request)) return jsonError("Não autorizado.", 401);
  try {
    const dry = new URL(request.url).searchParams.get("dry") === "1";
    return Response.json({ ok: true, ...(await limparMidias(Date.now(), { dry })) });
  } catch (e) {
    console.error("chama-chat-limpeza", e instanceof Error ? e.message.slice(0, 300) : e);
    return jsonError("Falha na limpeza.", 500);
  }
}
