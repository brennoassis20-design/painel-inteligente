import { OpError } from "@/lib/membros";
import { withUser } from "@/lib/membros-http";
import { getPublicAppUrl, getServerAiKey } from "@/lib/panel-server";
import { requestAiJson } from "@/lib/product-engine";
import { acessoDoUsuario } from "@/lib/chama-acesa/acesso";
import { bibliaLiberada } from "@/lib/chama-acesa/acesso-regra";
import { checarLimite, LIMITE_IA_DIA, MSG_IA_INDISPONIVEL } from "@/lib/chama-acesa/biblia-ia";
import { montarPromptEstudo, normalizarEstudo, validarIdsEstudo } from "@/lib/chama-acesa/biblia-notas-ia";
import type { Nota } from "@/lib/chama-acesa/biblia-estudo";
import { carregarEstadoBiblia, gravarUsoIa, lerUsoIa } from "@/lib/chama-acesa/persistencia-biblia";
import { dataSP } from "@/lib/chama-acesa/regras";
import type { RespostaEstudo } from "@/lib/chama-acesa/armazem-biblia";

export const maxDuration = 60;

// "Criar estudo com N notas": a IA (mesmo motor/modelo da explicação) junta as notas da pessoa num estudo curto.
// As notas vêm do BANCO pelo id (nunca do texto que o cliente mandar) e só as do próprio usuário. Gasta 1 do limite diário de IA.
// Quem salva o estudo é a tela (ação "nota" de sempre, tema "Estudo").
async function textosDosLivros(request: Request, notas: Nota[]): Promise<(n: Nota) => string> {
  const livros = new Map<string, string[][]>();
  for (const sigla of new Set(notas.map((n) => n.sigla))) {
    try {
      const r = await fetch(`${getPublicAppUrl(request)}/chama-acesa/biblia/${sigla}.json`, { signal: AbortSignal.timeout(6000) });
      if (r.ok) livros.set(sigla, ((await r.json()) as { capitulos?: string[][] }).capitulos ?? []);
    } catch {
      /* sem o texto bíblico a IA usa só as anotações */
    }
  }
  return (n) => {
    const vs = livros.get(n.sigla)?.[n.cap - 1] ?? [];
    const out: string[] = [];
    for (let v = n.vIni; v <= Math.min(n.vFim, n.vIni + 7); v++) if (vs[v - 1]) out.push(`${v} ${vs[v - 1]}`);
    return out.join(" ");
  };
}

function mensagemDoErro(erro: unknown): string {
  const t = erro instanceof Error ? erro.message : String(erro);
  if (/401|invalid|no auth|user not found/i.test(t)) return "A chave da IA do app não foi aceita. Avise o suporte.";
  if (/402|credit|insufficient|afford/i.test(t)) return "A IA do app está sem crédito no momento. Tente de novo mais tarde.";
  if (/429|rate/i.test(t)) return "A IA pediu para esperar um pouco. Tente de novo em 1 minuto.";
  return "Não deu para criar o estudo agora. Tente de novo em instantes.";
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
  return withUser(request, async (user, area): Promise<RespostaEstudo> => {
    const acesso = await acessoDoUsuario(user, area);
    if (!acesso?.app || !bibliaLiberada()) throw new OpError("O Chama Acesa não está liberado para este e-mail.");
    const v = validarIdsEstudo(body.ids);
    if (!v.ok) throw new OpError(v.erro);
    const estado = await carregarEstadoBiblia(user.id);
    const notas = estado.notas.filter((n) => v.ids.includes(n.id));
    if (!notas.length) throw new OpError("Notas não encontradas.");

    const apiKey = getServerAiKey();
    if (!apiKey) return { ok: false, motivo: "indisponivel", mensagem: MSG_IA_INDISPONIVEL };
    const hoje = dataSP();
    const lim = checarLimite(await lerUsoIa(user.id, hoje), hoje);
    if (!lim.permitido) return { ok: false, motivo: "limite", restantes: 0, mensagem: `Você usou as ${LIMITE_IA_DIA} gerações de IA de hoje. As explicações já geradas continuam abertas. Volte amanhã.` };

    await gravarUsoIa(user.id, hoje, lim.usadas + 1);
    try {
      const { system, user: pergunta } = montarPromptEstudo(notas, await textosDosLivros(request, notas));
      const estudo = normalizarEstudo(await requestAiJson(apiKey, system, pergunta, 1800));
      if (!estudo) throw new Error("A IA devolveu uma resposta vazia.");
      return { ok: true, estudo, restantes: lim.restantes - 1 };
    } catch (erro) {
      console.error("chama-biblia-estudo", notas.length, erro instanceof Error ? erro.message.slice(0, 300) : erro);
      await gravarUsoIa(user.id, hoje, lim.usadas).catch(() => undefined);
      return { ok: false, motivo: "erro", mensagem: mensagemDoErro(erro), restantes: lim.restantes };
    }
  });
}
