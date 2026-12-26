import { OpError, areaUrl, isAdmin } from "@/lib/membros";
import { withUser } from "@/lib/membros-http";
import { acessoDoUsuario } from "@/lib/chama-acesa/acesso";
import { interpretarBusca, normalizarCodigo, TIPOS_REACAO, type TipoReacao } from "@/lib/chama-acesa/amigos";
import type { DecisaoDenuncia } from "@/lib/chama-acesa/comentario-livre";
import { plataformaDoRequest } from "@/lib/chama-acesa/plataforma";
import { ehPremium } from "@/lib/chama-acesa/premium";
import { apagarComentario, bloquear, buscar, comentar, denunciarComentario, denunciarPessoa, deixarDeSeguir, desfazerAmizade, feed, feedGlobal, filaDenuncias, listar, perfilDe, reagir, registrarMarcoVersos, removerSeguidor, revisarDenuncia, seguir } from "@/lib/chama-acesa/amigos-servidor";

// Amigos e feed do Chama Acesa. Tudo pelo servidor (chave de serviço), sempre com o usuário logado; nunca devolve e-mail.
// GET ?o=lista | ?o=feed&cursor=... (quem eu sigo) | ?o=feedGlobal&cursor=... (todos) | ?o=perfil&codigo=... | ?o=denuncias (administrador)   POST { acao: buscar | seguir | deixarDeSeguir | removerSeguidor | bloquear | reagir | comentar | comentarLivre (Premium) | denunciarComentario | denunciarPessoa | revisar (administrador) | apagarComentario | marcoVersos }
// SQL: supabase/migrations/20261212_chama_amigos.sql, 20261226_chama_comentarios.sql e 20261226b_chama_comentario_livre.sql.
type Area = Parameters<typeof acessoDoUsuario>[1];

async function exigir(user: { email: string }, area: Area, request: Request) {
  const acesso = await acessoDoUsuario(user, area, plataformaDoRequest(request));
  if (!acesso?.app) throw new OpError("O Chama Acesa não está liberado para este e-mail.");
  return { premium: acesso.pago || ehPremium(acesso.plano) }; // mesma conta do Bate-papo
}
async function exigirAdmin(user: { email: string }, area: Area) {
  if (!(await isAdmin(user.email, area))) throw new OpError("Só a equipe do app pode revisar denúncias.");
}

/** Erro de regra (mensagem já em português) vira erro amigável para a tela; erro de banco não vaza detalhe. */
async function seguro<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    if (e instanceof OpError) throw e;
    if (/relation|does not exist|chama_(seguindo|feed|bloqueios|reacoes|buscas|comentarios|comentaristas|denuncias)/i.test(m)) throw new OpError("Amigos ainda não está disponível. Tente mais tarde.");
    if (m.length < 120 && !/[{}"]/.test(m)) throw new OpError(m);
    console.error("chama-amigos", m.slice(0, 300));
    throw new OpError("Não deu certo agora. Tente de novo.");
  }
}

export async function GET(request: Request) {
  return withUser(request, async (user, area) => {
    await exigir(user, area, request);
    const p = new URL(request.url).searchParams;
    const o = p.get("o");
    return seguro(async () => {
      if (o === "lista") return listar(user.id, area.id);
      if (o === "feed") return feed(user.id, area.id, p.get("cursor"));
      if (o === "feedGlobal") return feedGlobal(user.id, area.id, p.get("cursor"));
      if (o === "denuncias") {
        await exigirAdmin(user, area);
        return filaDenuncias(area.id);
      }
      if (o === "perfil") {
        const codigo = normalizarCodigo(p.get("codigo"));
        const perfil = codigo ? await perfilDe(user.id, area.id, codigo) : null;
        if (!perfil) throw new OpError("Não encontramos essa pessoa.");
        return perfil;
      }
      throw new OpError("Pedido desconhecido.");
    });
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { acao?: string; texto?: string; codigo?: string; feed?: string; reacao?: string; frase?: string; aceito?: boolean; motivo?: string; id?: string; decisao?: string; n?: number };
  return withUser(request, async (user, area) => {
    const { premium } = await exigir(user, area, request);
    return seguro(async () => {
      if (body.acao === "buscar") {
        const b = interpretarBusca(body.texto);
        if (b.tipo === "invalida") throw new OpError(b.erro);
        return buscar(user.id, area.id, b);
      }
      if (body.acao === "marcoVersos") {
        await registrarMarcoVersos(user.id, body.n);
        return { ok: true };
      }
      if (body.acao === "reagir") {
        if (!(TIPOS_REACAO as readonly string[]).includes(String(body.reacao))) throw new OpError("Reação inválida.");
        return { ok: true, ...(await reagir(user.id, area, areaUrl(area), String(body.feed ?? ""), body.reacao as TipoReacao)) };
      }
      if (body.acao === "comentar") return { ok: true, comentarios: await comentar(user.id, area, areaUrl(area), String(body.feed ?? ""), { frase: String(body.frase ?? "") }) };
      if (body.acao === "comentarLivre") return { ok: true, comentarios: await comentar(user.id, area, areaUrl(area), String(body.feed ?? ""), { texto: body.texto, premium, aceito: body.aceito === true }) };
      if (body.acao === "revisar") {
        await exigirAdmin(user, area);
        return revisarDenuncia(area.id, String(body.id ?? ""), body.decisao as DecisaoDenuncia);
      }
      const codigo = normalizarCodigo(body.codigo);
      if (body.acao === "apagarComentario") {
        if (body.codigo && !codigo) throw new OpError("Código inválido."); // nunca cair no "apagar o meu" por engano
        return { ok: true, comentarios: await apagarComentario(user.id, area.id, String(body.feed ?? ""), codigo) };
      }
      if (!codigo) throw new OpError("Código inválido.");
      if (body.acao === "denunciarComentario") return { ok: true, comentarios: await denunciarComentario(user.id, area, areaUrl(area), String(body.feed ?? ""), codigo, body.motivo) };
      if (body.acao === "denunciarPessoa") {
        await denunciarPessoa(user.id, area, areaUrl(area), codigo, body.motivo);
        return { ok: true };
      }
      if (body.acao === "seguir") return { ok: true, relacao: await seguir(user.id, area, areaUrl(area), codigo) };
      if (body.acao === "desfazerAmizade") return { ok: true, relacao: await desfazerAmizade(user.id, area.id, codigo) };
      if (body.acao === "deixarDeSeguir") return { ok: true, relacao: await deixarDeSeguir(user.id, area.id, codigo) };
      if (body.acao === "removerSeguidor") return { ok: true, relacao: await removerSeguidor(user.id, area.id, codigo) };
      if (body.acao === "bloquear") return { ok: true, relacao: await bloquear(user.id, area.id, codigo) };
      throw new OpError("Ação desconhecida.");
    });
  });
}
