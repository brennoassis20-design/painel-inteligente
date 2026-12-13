import { OpError } from "@/lib/membros";
import { withUser } from "@/lib/membros-http";
import { jsonError } from "@/lib/panel-server";
import { acessoDoUsuario } from "@/lib/chama-acesa/acesso";
import { ehSkuPlay } from "@/lib/chama-acesa/google-play";
import { confirmarCompra, consultarCompra, donoDoToken, gravarAcessoGoogle, playConfigurado, tipoDoSku } from "@/lib/chama-acesa/google-play-servidor";

// Valida no Google a compra feita no app Android (Digital Goods API), confirma (acknowledge) e libera o Premium.
// Corpo: { sku, purchaseToken }. Sem a conta de serviço configurada responde 503.
export async function POST(request: Request) {
  if (!playConfigurado()) return jsonError("Cobrança do Google ainda não configurada.", 503);
  const body = (await request.json().catch(() => ({}))) as { sku?: unknown; purchaseToken?: unknown };
  return withUser(request, async (user, area) => {
    const base = await acessoDoUsuario(user, area, "android");
    if (!base?.app) throw new OpError("O Chama Acesa não está liberado para este e-mail.");
    const token = typeof body.purchaseToken === "string" ? body.purchaseToken.trim() : "";
    if (!ehSkuPlay(body.sku) || token.length < 20 || token.length > 2000) throw new OpError("Compra inválida.");
    // A mesma compra não vale para duas contas.
    const dono = await donoDoToken(token);
    if (dono && dono.email.toLowerCase() !== user.email.toLowerCase()) throw new OpError("Esta compra já está ligada a outra conta.");
    const acesso = await consultarCompra(tipoDoSku(body.sku), body.sku, token);
    if (!acesso.valido) throw new OpError(acesso.motivo || "Não consegui confirmar esta compra.");
    if (acesso.confirmar) await confirmarCompra(body.sku, token);
    await gravarAcessoGoogle({ email: user.email.toLowerCase(), areaId: area.id, token, acesso, area });
    return { ok: true, sku: acesso.sku, expiraEm: acesso.expiraEm };
  });
}
