import { findAuthAccount, jsonError, supabaseAuthRequest, supabaseRest } from "@/lib/panel-server";
import { type Area, areaHasFree, areaUrl, inviteToArea, isAdmin, isMainArea, MAIN_AREA_ID, otherAreaFor, tagAccountWithArea } from "@/lib/membros";
import { areaFrom } from "@/lib/membros-http";

const MESSAGE = "Se este e-mail tiver acesso, você vai receber um link para criar ou trocar a senha.";
const enc = encodeURIComponent;
const RECENT_INVITE_MIN = 10;

// A pessoa tem ligação com esta área? (compra ativa, cadastro grátis nela ou administra)
async function belongsTo(email: string, area: Area) {
  const [access, leads] = await Promise.all([
    supabaseRest<{ status: string }[]>(`/mp_access?email=eq.${enc(email)}&status=eq.active&select=status,mp_products!inner(area_id)&mp_products.area_id=eq.${area.id}&limit=1`),
    supabaseRest<{ area_id: number }[]>(`/mp_leads?email=eq.${enc(email)}&area_id=eq.${area.id}&select=area_id&limit=1`),
  ]);
  return access.length > 0 || leads.length > 0 || (await isAdmin(email, area));
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { email?: string };
    const email = String(body.email || "").trim().toLowerCase();
    if (!email) return jsonError("Informe seu e-mail.", 400);
    const area = await areaFrom(request);

    // Comprador que ainda não criou a conta recebe o convite agora (já volta para a área da compra).
    const access = await supabaseRest<{ status: string }[]>(
      `/mp_access?email=eq.${enc(email)}&status=eq.active&select=status,mp_products!inner(area_id)&mp_products.area_id=eq.${area.id}&limit=1`,
    );
    if (access.length) {
      // 02/12: cada convite novo mata o link anterior. Quem toca várias vezes em "primeiro acesso" abre um e-mail antigo e
      // dá "link vencido". Convite mandado há menos de 10 min e ainda não usado: não gera outro, manda abrir o mais recente.
      const pending = await findAuthAccount(email).catch(() => null);
      if (pending && !pending.email_confirmed_at && !pending.last_sign_in_at && pending.invited_at) {
        const min = (Date.now() - new Date(pending.invited_at).getTime()) / 60000;
        if (min >= 0 && min < RECENT_INVITE_MIN) {
          const ago = min < 1 ? "agora há pouco" : `há ${Math.floor(min)} min`;
          return Response.json({ ok: true, recente: true, message: `Já mandamos o seu link ${ago}. Abra o e-mail MAIS RECENTE (confira também Spam e Promoções) e toque no botão uma vez só. Não peça outro agora: cada pedido novo cancela o anterior. Se não chegar em 10 minutos, peça de novo aqui.` });
        }
      }
      const result = await inviteToArea(area, email).catch(() => "invite_failed");
      if (result === "invited") return Response.json({ ok: true, message: MESSAGE });
    }

    // Sem conta e sem compra: não finge que mandou. Só sugere cadastro grátis se a área tiver conteúdo grátis.
    const hasFree = await areaHasFree(area);
    const notFound = () =>
      Response.json({
        ok: false,
        sem_conta: true,
        message: hasFree
          ? "Não encontramos uma conta com este e-mail. Confira se digitou certo ou crie seu acesso grátis."
          : "Não encontramos compra com este e-mail nesta área. Use o mesmo e-mail da compra ou fale com o suporte.",
      });
    const account = await findAuthAccount(email).catch(() => undefined);
    if (account === null) return notFound();

    // Para onde o link volta: sempre a área do aluno, nunca a Gênio Play nem o Painel por engano.
    let target: Area;
    if (await belongsTo(email, area)) target = area;
    else if (isMainArea(area)) target = (await otherAreaFor({ id: account?.id, email }, { meta: account?.user_metadata || null })) || area;
    else if (!hasFree) return notFound();
    else target = area;

    // Painel→painel só para quem é do Painel (tem acesso lá e não tem área própria); o resto usa o endereço da área.
    let redirectTo = areaUrl(target);
    if (target.id === MAIN_AREA_ID) {
      const panel = await supabaseRest<{ access_status: string }[]>(`/entitlements?email=eq.${enc(email)}&select=access_status&limit=1`);
      if (panel.length) redirectTo = new URL(request.url).origin;
    }

    // O modelo de e-mail do Supabase lê area_nome/area_url do usuário: atualiza antes de mandar.
    if (account?.id) await tagAccountWithArea(account.id, target);

    // Se o envio falhar, o aluno precisa saber (antes a tela dizia "enviado" mesmo com erro).
    const sent = await supabaseAuthRequest(`/recover?redirect_to=${enc(redirectTo)}`, {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    if (!sent.ok) {
      const detail = (await sent.text()).slice(0, 200);
      console.error("recover-falhou", sent.status, detail);
      if (sent.status === 429) {
        return Response.json({ ok: true, message: "Acabamos de enviar um link para este e-mail. Confira a caixa de entrada, Promoções e Spam. Se precisar de outro, aguarde 1 minuto e peça de novo." });
      }
      return jsonError("Não foi possível enviar o link agora. Tente de novo em 1 minuto.", 502);
    }
    return Response.json({ ok: true, message: MESSAGE });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Erro ao enviar o link.", 500);
  }
}
