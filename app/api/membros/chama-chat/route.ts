import { OpError, areaUrl } from "@/lib/membros";
import { withUser } from "@/lib/membros-http";
import { acessoDoUsuario } from "@/lib/chama-acesa/acesso";
import { plataformaDoRequest } from "@/lib/chama-acesa/plataforma";
import { ehPremium } from "@/lib/chama-acesa/premium";
import { normalizarCodigo } from "@/lib/chama-acesa/amigos";
import { apagarMinha, conversas, denunciar, excluirConversa, enviar, enviarMidia, urlMidia, marcarLida, mensagens, naoLidas } from "@/lib/chama-acesa/chat-servidor";

// Chat 1 a 1 entre irmãos do Chama Acesa (texto, foto e áudio; foto e áudio só o Premium envia). Tudo pelo servidor (chave de serviço), sempre com o usuário logado.
// Só amigos mútuos sem bloqueio; limites e regra do Premium (REGRA_CHAT) valem AQUI, não só na tela.
// GET ?o=conversas | ?o=midia&mensagem= (nova URL assinada) | ?o=mensagens&codigo=...(ou conversa=)&depois=<cursor>|antes=<cursor> | ?o=naoLidas
// POST { acao: enviar (codigo, texto, cid) | marcarLida (codigo) | denunciar (codigo, mensagem?, motivo) | enviarMidia (codigo, cid, tipo, mime, dados base64, legenda?, duracao?) | apagarMinha (mensagem) | excluirConversa (codigo, ate?) }
// SQL: supabase/migrations/20261214_chama_chat.sql e 20261226c_chama_excluir_conversa.sql.
type Area = Parameters<typeof acessoDoUsuario>[1];

async function exigir(user: { email: string; id: string }, area: Area, request: Request) {
  const acesso = await acessoDoUsuario(user, area, plataformaDoRequest(request));
  if (!acesso?.app) throw new OpError("O Chama Acesa não está liberado para este e-mail.");
  // Premium: web = Eduzz, Android = Google Play (a regra de acesso já separa); administrador conta como Premium.
  return { id: user.id, premium: acesso.pago || ehPremium(acesso.plano) };
}

async function seguro<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (e instanceof OpError) throw e;
    if (/relation|does not exist|chama_(conversas|mensagens|chat_lidas|denuncias)/i.test(m)) throw new OpError("As mensagens ainda não estão disponíveis. Tente mais tarde.");
    if (m.length < 140 && !/[{}"]/.test(m)) throw new OpError(m);
    console.error("chama-chat", m.slice(0, 300));
    throw new OpError("Não deu certo agora. Tente de novo.");
  }
}

export async function GET(request: Request) {
  return withUser(request, async (user, area) => {
    const q = await exigir(user, area, request);
    const p = new URL(request.url).searchParams;
    const o = p.get("o");
    return seguro(async () => {
      if (o === "conversas") return conversas(q, area.id);
      if (o === "naoLidas") return { total: await naoLidas(q.id, area.id) };
      if (o === "midia") return urlMidia(q.id, String(p.get("mensagem") ?? ""));
      if (o === "mensagens") {
        const codigo = normalizarCodigo(p.get("codigo"));
        if (!codigo) throw new OpError("Código inválido.");
        return mensagens(q, area.id, { codigo, depois: p.get("depois"), antes: p.get("antes") });
      }
      throw new OpError("Pedido desconhecido.");
    });
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { acao?: string; codigo?: string; texto?: unknown; cid?: unknown; mensagem?: string; motivo?: unknown; tipo?: unknown; mime?: unknown; dados?: unknown; legenda?: unknown; duracao?: unknown; ate?: unknown };
  return withUser(request, async (user, area) => {
    const q = await exigir(user, area, request);
    return seguro(async () => {
      if (body.acao === "apagarMinha") {
        await apagarMinha(q.id, String(body.mensagem ?? ""));
        return { ok: true };
      }
      const codigo = normalizarCodigo(body.codigo);
      if (!codigo) throw new OpError("Código inválido.");
      if (body.acao === "enviar") return { ok: true, ...(await enviar(q, area, areaUrl(area), { codigo, texto: body.texto, cid: body.cid })) };
      // Foto/áudio (só Premium): corpo JSON com o arquivo em base64 (leve: foto até 600 KB, áudio até 500 KB).
      if (body.acao === "enviarMidia") return { ok: true, ...(await enviarMidia(q, area, areaUrl(area), { codigo, cid: body.cid, tipo: body.tipo, mime: body.mime, dados: body.dados, legenda: body.legenda, duracao: body.duracao })) };
      if (body.acao === "marcarLida") {
        await marcarLida(q.id, area.id, codigo);
        return { ok: true };
      }
      if (body.acao === "excluirConversa") {
        await excluirConversa(q.id, area.id, codigo, body.ate);
        return { ok: true };
      }
      if (body.acao === "denunciar") {
        await denunciar(q.id, area.id, { codigo, mensagem: body.mensagem, motivo: body.motivo });
        return { ok: true };
      }
      throw new OpError("Ação desconhecida.");
    });
  });
}
