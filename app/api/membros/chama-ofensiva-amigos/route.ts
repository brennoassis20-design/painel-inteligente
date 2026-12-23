import { OpError, areaUrl } from "@/lib/membros";
import { withUser } from "@/lib/membros-http";
import { acessoDoUsuario } from "@/lib/chama-acesa/acesso";
import { normalizarCodigo } from "@/lib/chama-acesa/amigos";
import { dataSP } from "@/lib/chama-acesa/regras";
import { ErroOfensiva, convidarAmigo, encerrarOfensiva, lembrarNaOfensiva, painelOfensivas, responderConvite } from "@/lib/chama-acesa/ofensiva-amigos-servidor";

// Ofensiva com amigos (Friend Streak do Duolingo). GET = ofensivas e convites; POST { acao: convidar, codigo } |
// { acao: responder, id, aceitar } | { acao: lembrar, id } | { acao: encerrar, id }.
// SQL: supabase/migrations/20261222_chama_ofensiva_amigos.sql. Regras em lib/chama-acesa/ofensiva-amigos.ts.
type Area = Parameters<typeof acessoDoUsuario>[1];

async function exigir(user: { email: string }, area: Area) {
  const acesso = await acessoDoUsuario(user, area);
  if (!acesso?.app) throw new OpError("O Chama Acesa não está liberado para este e-mail.");
}

async function seguro<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof OpError) throw e;
    if (e instanceof ErroOfensiva) throw new OpError(e.message);
    const m = e instanceof Error ? e.message : "";
    if (/relation|does not exist|chama_ofensiva_amigos/i.test(m)) throw new OpError("A ofensiva com amigos ainda não está disponível. Tente mais tarde.");
    console.error("chama-ofensiva", m.slice(0, 300));
    throw new OpError("Não deu certo agora. Tente de novo.");
  }
}

export async function GET(request: Request) {
  return withUser(request, async (user, area) => {
    await exigir(user, area);
    return seguro(() => painelOfensivas(user.id, area, areaUrl(area), dataSP()));
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { acao?: string; codigo?: string; id?: string; aceitar?: boolean };
  return withUser(request, async (user, area) => {
    await exigir(user, area);
    return seguro(async () => {
      const hoje = dataSP();
      const url = areaUrl(area);
      const id = String(body.id ?? "").slice(0, 40);
      if (body.acao === "convidar") {
        const codigo = normalizarCodigo(body.codigo);
        if (!codigo) throw new OpError("Código inválido.");
        return convidarAmigo(user.id, area, url, codigo, hoje);
      }
      if (body.acao === "responder") return responderConvite(user.id, area, url, id, body.aceitar === true, hoje);
      if (body.acao === "lembrar") return lembrarNaOfensiva(user.id, area, url, id, hoje);
      if (body.acao === "encerrar") return encerrarOfensiva(user.id, area, url, id, hoje);
      throw new OpError("Ação desconhecida.");
    });
  });
}
