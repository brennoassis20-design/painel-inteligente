import { jsonError, supabaseRest } from "@/lib/panel-server";
import { areaUrl, getArea } from "@/lib/membros";
import { areaDoChama } from "@/lib/chama-acesa/acesso-regra";
import { authAccountsByEmail } from "@/lib/membros-lembrete";
import { avisoDirigido, createNotice, studentEmails } from "@/lib/membros-avisos";
import { CAMPANHA, TEXTO_CAMPANHA, chaveEnvio, ehEnvio, jaEnviado, quemRecebeNoite } from "@/lib/chama-acesa/campanha";
import { dataSP } from "@/lib/chama-acesa/regras";

export const maxDuration = 60;

// Campanha "o app agora é gratuito + tem bate-papo" (14/12/2026). Chamar à mão ou pelo timer da VPS:
//   curl -fsS -H "Authorization: Bearer $CHAMA_CRON_SECRET" "https://<painel>/api/membros/chama-campanha?envio=manha"   (de manhã)
//   curl -fsS -H "Authorization: Bearer $CHAMA_CRON_SECRET" "https://<painel>/api/membros/chama-campanha?envio=noite"   (começo da noite)
// ?dry=1 só conta (não envia, não grava marca). Cada envio sai UMA vez: a marca fica em mp_events (kind "campanha_chama", meta.envio).
// manha = sino + push + e-mail para todos (createNotice). noite = push + e-mail só para quem NÃO acendeu a chama hoje, sem sino.
function authorized(request: Request) {
  const secrets = [process.env.CRON_SECRET, process.env.CHAMA_CRON_SECRET].map((s) => s?.trim()).filter(Boolean);
  if (!secrets.length) return false;
  const bearer = (request.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1];
  return secrets.some((secret) => bearer === secret);
}

const MARCADOR = "campanha@sistema.interno";

export async function GET(request: Request) {
  if (!authorized(request)) return jsonError("Não autorizado.", 401);
  const p = new URL(request.url).searchParams;
  const envio = p.get("envio");
  if (!ehEnvio(envio)) return jsonError("Use ?envio=manha ou ?envio=noite.", 400);
  const dry = p.get("dry") === "1";
  const chave = chaveEnvio(envio);
  let marcaId: string | null = null;
  try {
    const area = await getArea(areaDoChama());
    const marcas = await supabaseRest<{ meta: { envio?: string } | null }[]>(`/mp_events?area_id=eq.${area.id}&kind=eq.campanha_chama&select=meta&limit=50`);
    if (jaEnviado(marcas.map((m) => m.meta?.envio ?? ""), envio)) return Response.json({ ok: true, envio, campanha: CAMPANHA, jaEnviado: true, enviados: 0 });
    const texto = TEXTO_CAMPANHA[envio];
    const url = `${areaUrl(area)}/?app=1`;

    // Quem recebe.
    let alvos: { userIds: string[]; emails: string[] } | null = null;
    if (envio === "noite") {
      const hoje = dataSP();
      const [contas, perfis, subs] = await Promise.all([
        authAccountsByEmail(),
        supabaseRest<{ user_id: string; ultima_data: string | null }[]>(`/chama_perfil?area_id=eq.${area.id}&select=user_id,ultima_data&limit=20000`),
        supabaseRest<{ user_id: string }[]>(`/mp_push_subs?area_id=eq.${area.id}&select=user_id&limit=20000`),
      ]);
      const ultima = new Map(perfis.map((x) => [x.user_id, x.ultima_data]));
      const emailsDaArea = new Set(await studentEmails(area));
      const pessoas = [...contas.entries()].filter(([email]) => emailsDaArea.has(email)).map(([email, u]) => ({ id: (u as { id: string }).id, email }));
      const comPush = new Set(subs.map((s) => s.user_id));
      const falta = quemRecebeNoite(pessoas, ultima, hoje);
      // Quem tem aparelho mas ainda não está na lista de e-mails da área também recebe o push se não acendeu hoje.
      const extraPush = [...comPush].filter((id) => ultima.get(id) !== hoje && !falta.some((f) => f.id === id));
      alvos = { userIds: [...new Set([...falta.map((f) => f.id).filter((id) => comPush.has(id)), ...extraPush])], emails: falta.map((f) => f.email).filter((e): e is string => Boolean(e)) };
      if (dry) return Response.json({ ok: true, envio, dry, campanha: CAMPANHA, hoje, alvosPush: alvos.userIds.length, alvosEmail: alvos.emails.length });
    } else if (dry) {
      const [subs, emails] = await Promise.all([supabaseRest<{ user_id: string }[]>(`/mp_push_subs?area_id=eq.${area.id}&select=user_id&limit=20000`), studentEmails(area)]);
      return Response.json({ ok: true, envio, dry, campanha: CAMPANHA, alvosPush: new Set(subs.map((s) => s.user_id)).size, alvosEmail: emails.length });
    }

    // Marca ANTES de enviar: se a rota for chamada duas vezes seguidas, a segunda não envia de novo.
    const marca = await supabaseRest<{ id: string }[]>("/mp_events", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ area_id: area.id, email: MARCADOR, kind: "campanha_chama", meta: { envio: chave, em: new Date().toISOString() } }) });
    marcaId = marca[0]?.id ?? null;

    if (envio === "manha") {
      const r = await createNotice({ areaId: area.id, title: texto.titulo, body: texto.corpo, kind: "aviso", url, buttonLabel: texto.botao, email: true });
      return Response.json({ ok: true, envio, campanha: CAMPANHA, push: r.push_enviados, emails: r.emails });
    }
    const r = await avisoDirigido(area.id, { title: texto.titulo, body: texto.corpo, buttonLabel: texto.botao, url, tag: `campanha-${chave}`, userIds: alvos?.userIds ?? [], emails: alvos?.emails ?? [], campaign: CAMPANHA });
    return Response.json({ ok: true, envio, campanha: CAMPANHA, alvosPush: alvos?.userIds.length ?? 0, alvosEmail: alvos?.emails.length ?? 0, ...r });
  } catch (e) {
    // Falhou antes de enviar qualquer coisa: solta a marca para poder tentar de novo.
    if (marcaId) await supabaseRest(`/mp_events?id=eq.${marcaId}`, { method: "DELETE" }).catch(() => undefined);
    console.error("chama-campanha", e instanceof Error ? e.message.slice(0, 300) : e);
    return jsonError("Falha na campanha.", 500);
  }
}
