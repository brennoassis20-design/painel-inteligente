import { OpError, areaUrl } from "@/lib/membros";
import { withUser } from "@/lib/membros-http";
import { acessoDoUsuario } from "@/lib/chama-acesa/acesso";
import { normalizarCodigo } from "@/lib/chama-acesa/amigos";
import { ErroDuelo } from "@/lib/chama-acesa/duelo-servico";
import { duelosDaArea } from "@/lib/chama-acesa/duelo-servidor";

// Duelo da Palavra (quiz entre dois amigos, ao mesmo tempo). GET = convites e últimos duelos; POST { acao: convidar, codigo } |
// { acao: responder, id, aceitar } | { acao: cancelar, id } | { acao: sincronizar, id, escolhas }.
type Area = Parameters<typeof acessoDoUsuario>[1];

async function servico(user: { email: string }, area: Area) {
  const acesso = await acessoDoUsuario(user, area);
  if (!acesso?.app) throw new OpError("O Chama Acesa não está liberado para este e-mail.");
  return duelosDaArea(area, areaUrl(area));
}

async function seguro<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof OpError) throw e;
    if (e instanceof ErroDuelo) throw new OpError(e.message);
    const m = e instanceof Error ? e.message : "";
    console.error("chama-duelo", m.slice(0, 300));
    if (/relation|does not exist|PGRST205/i.test(m)) throw new OpError("O duelo ainda não está disponível. Tente mais tarde.");
    throw new OpError("Não deu certo agora. Tente de novo.");
  }
}

export async function GET(request: Request) {
  return withUser(request, async (user, area) => {
    const s = await servico(user, area);
    return seguro(() => s.painel(user.id));
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { acao?: string; codigo?: string; id?: string; aceitar?: boolean; escolhas?: unknown };
  return withUser(request, async (user, area) => {
    const s = await servico(user, area);
    return seguro(async () => {
      const id = String(body.id ?? "").slice(0, 40);
      if (body.acao === "convidar") {
        const codigo = normalizarCodigo(body.codigo);
        if (!codigo) throw new OpError("Código inválido.");
        return s.convidar(user.id, codigo);
      }
      if (body.acao === "responder") return s.responder(user.id, id, body.aceitar === true);
      if (body.acao === "cancelar") return s.cancelar(user.id, id);
      if (body.acao === "sincronizar") return s.sincronizar(user.id, id, body.escolhas);
      throw new OpError("Ação desconhecida.");
    });
  });
}
