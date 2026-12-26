import { readBankPhoto } from "@/lib/photo-bank";

export const runtime = "nodejs";

// Foto criada do banco, para a prévia, a capa e o editável. São fotos genéricas do assunto, sem dado de aluno.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const image = await readBankPhoto((await params).id).catch(() => null);
  // Nunca espaço vazio: se a foto sumir, entra a mesa de trabalho.
  if (!image) return Response.redirect(new URL("/produto/fotos/trabalho-mesa.jpg", request.url), 307);
  return new Response(new Uint8Array(image.bytes), { headers: { "Content-Type": image.type, "Cache-Control": "public, max-age=31536000, immutable" } });
}
