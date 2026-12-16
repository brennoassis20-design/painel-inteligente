import { supabaseRest } from "@/lib/panel-server";

// Caixa-preta do Chama Acesa: recebe os erros que acontecem no celular e grava em chama_erros.
// Sem login obrigatório (o erro pode acontecer antes de entrar). O id da pessoa vem do token só como referência (não autentica nada).
export const dynamic = "force-dynamic";

const corta = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.slice(0, n) : null);

function idDoToken(request: Request): string | null {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  try {
    const sub = JSON.parse(Buffer.from(token.split(".")[1] || "", "base64url").toString("utf8")).sub;
    return typeof sub === "string" && /^[0-9a-f-]{36}$/i.test(sub) ? sub : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const texto = await request.text().catch(() => "");
  if (!texto || texto.length > 12_000) return new Response(null, { status: 204 });
  let d: Record<string, unknown>;
  try {
    d = JSON.parse(texto);
  } catch {
    return new Response(null, { status: 204 });
  }
  const linha = {
    user_id: idDoToken(request),
    plataforma: corta(d.plataforma, 20),
    tela: corta(d.tela, 120),
    mensagem: corta(d.mensagem, 500) || "erro sem mensagem",
    pilha: corta(d.pilha, 4000),
    url: corta(d.url, 300),
    aparelho: corta(d.aparelho, 300),
    versao: corta(d.versao, 40),
    recuperou: d.recuperou === true,
  };
  // Também nos logs da Vercel, caso o banco esteja fora.
  console.error("[chama-erro]", linha.plataforma, linha.tela, linha.mensagem);
  await supabaseRest("/chama_erros", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(linha) }).catch(() => undefined);
  return new Response(null, { status: 204 });
}
