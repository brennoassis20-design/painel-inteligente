// Versão desta publicação do Chama Acesa: o app compara com a dele e se atualiza ao voltar do fundo.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ versao: process.env.CHAMA_VERSAO || "dev" }, { headers: { "Cache-Control": "no-store" } });
}
