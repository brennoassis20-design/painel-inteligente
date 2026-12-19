import { OpError, areaUrl } from "@/lib/membros";
import { withUser } from "@/lib/membros-http";
import { acessoDoUsuario } from "@/lib/chama-acesa/acesso";
import { normalizarCodigo } from "@/lib/chama-acesa/amigos";
import { dataSP } from "@/lib/chama-acesa/regras";
import { ErroJuntos, chamarAmigo, lembrarAmigo, painelJuntos } from "@/lib/chama-acesa/juntos-servidor";

// Devocional juntos. GET = pares de hoje; POST { acao: chamar, codigo } | { acao: lembrar, id }.
// SQL: supabase/migrations/20261219_chama_juntos.sql. Regras em lib/chama-acesa/juntos.ts.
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
    if (e instanceof ErroJuntos) throw new OpError(e.message);
    const m = e instanceof Error ? e.message : "";
    if (/relation|does not exist|chama_juntos/i.test(m)) throw new OpError("O devocional juntos ainda não está disponível. Tente mais tarde.");
    console.error("chama-juntos", m.slice(0, 300));
    throw new OpError("Não deu certo agora. Tente de novo.");
  }
}

export async function GET(request: Request) {
  return withUser(request, async (user, area) => {
    await exigir(user, area);
    return seguro(() => painelJuntos(user.id, area, dataSP()));
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { acao?: string; codigo?: string; id?: string };
  return withUser(request, async (user, area) => {
    await exigir(user, area);
    return seguro(async () => {
      const hoje = dataSP();
      if (body.acao === "chamar") {
        const codigo = normalizarCodigo(body.codigo);
        if (!codigo) throw new OpError("Código inválido.");
        return chamarAmigo(user.id, area, areaUrl(area), codigo, hoje);
      }
      if (body.acao === "lembrar") return lembrarAmigo(user.id, area, areaUrl(area), String(body.id ?? "").slice(0, 40), hoje);
      throw new OpError("Ação desconhecida.");
    });
  });
}
