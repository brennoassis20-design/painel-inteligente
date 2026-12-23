import { jsonError, supabaseRest } from "@/lib/panel-server";
import { areaUrl, getArea } from "@/lib/membros";
import { areaDoChama } from "@/lib/chama-acesa/acesso-regra";
import { pushParaUsuarios } from "@/lib/membros-avisos";
import { NOVIDADES } from "@/lib/chama-acesa/novidades";

export const maxDuration = 60;

// Novidade do sininho também como aviso no celular de TODOS que têm o app com avisos ligados (23/12/2026).
//   curl -fsS -H "Authorization: Bearer $CHAMA_CRON_SECRET" "https://<painel>/api/membros/chama-novidade-push?id=<id da novidade>&titulo=...&corpo=..."
// ?dry=1 só conta. Cada novidade sai UMA vez (marca em mp_events, kind "novidade_push_chama", meta.id).
function authorized(request: Request) {
  const secrets = [process.env.CRON_SECRET, process.env.CHAMA_CRON_SECRET].map((s) => s?.trim()).filter(Boolean);
  const bearer = (request.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1];
  return secrets.length > 0 && secrets.some((s) => bearer === s);
}

export async function GET(request: Request) {
  if (!authorized(request)) return jsonError("Não autorizado.", 401);
  const p = new URL(request.url).searchParams;
  const nov = NOVIDADES.find((n) => n.id === p.get("id"));
  if (!nov) return jsonError("Novidade não encontrada.", 404);
  const titulo = (p.get("titulo") || nov.titulo).slice(0, 80);
  const corpo = (p.get("corpo") || nov.texto).slice(0, 240);
  let marcaId: string | null = null;
  try {
    const area = await getArea(areaDoChama());
    const subs = await supabaseRest<{ user_id: string }[]>(`/mp_push_subs?area_id=eq.${area.id}&select=user_id&limit=20000`);
    const ids = [...new Set(subs.map((s) => s.user_id).filter(Boolean))];
    const marcas = await supabaseRest<{ id: string }[]>(`/mp_events?area_id=eq.${area.id}&kind=eq.novidade_push_chama&meta->>id=eq.${encodeURIComponent(nov.id)}&select=id&limit=1`);
    if (p.get("dry") === "1") return Response.json({ ok: true, dry: true, id: nov.id, titulo, corpo, pessoas: ids.length, aparelhos: subs.length, jaEnviado: marcas.length > 0 });
    if (marcas.length) return Response.json({ ok: true, id: nov.id, jaEnviado: true, enviados: 0 });
    const marca = await supabaseRest<{ id: string }[]>("/mp_events", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ area_id: area.id, email: "novidade@sistema.interno", kind: "novidade_push_chama", meta: { id: nov.id, em: new Date().toISOString() } }) });
    marcaId = marca[0]?.id ?? null;
    const enviados = await pushParaUsuarios(area.id, ids, { title: titulo, body: corpo, url: `${areaUrl(area)}/?app=1`, tag: `novidade-${nov.id}` });
    return Response.json({ ok: true, id: nov.id, pessoas: ids.length, enviados });
  } catch (e) {
    if (marcaId) await supabaseRest(`/mp_events?id=eq.${marcaId}`, { method: "DELETE" }).catch(() => undefined);
    console.error("chama-novidade-push", e instanceof Error ? e.message.slice(0, 300) : e);
    return jsonError("Falha no envio.", 500);
  }
}
