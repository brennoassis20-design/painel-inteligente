import { ensureProductPhotos } from "@/lib/photo-bank";
import { AccessError, jsonError, supabaseRest } from "@/lib/panel-server";
import { SessionError, loadOwnProject } from "../../premium/shared";

export const runtime = "nodejs";
export const maxDuration = 60;

// Logo depois de criar o produto: se o assunto não tem foto no banco, usa ou cria as fotos dele (lib/photo-bank.ts).
// O assunto e as cenas vêm do projeto salvo, nunca do navegador.
export async function POST(request: Request) {
  try {
    const { projectId } = (await request.json()) as { projectId?: unknown };
    const { project } = await loadOwnProject(request, projectId);
    if (!project) return jsonError("Projeto não encontrado.", 404);
    if (project.payload.photos?.length) return Response.json({ photos: project.payload.photos });
    const photos = await ensureProductPhotos(project.payload);
    if (photos.length) {
      await supabaseRest(`/projects?id=eq.${encodeURIComponent(project.id)}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ payload: { ...project.payload, photos }, updated_at: new Date().toISOString() }),
      });
    }
    return Response.json({ photos });
  } catch (error) {
    if (error instanceof SessionError) return jsonError("Entre de novo no painel.", 401);
    if (error instanceof AccessError) return jsonError("Acesso indisponível.", 403, { accessStatus: error.status });
    console.error("Fotos do produto falharam.", error instanceof Error ? error.message.slice(0, 300) : error);
    return jsonError("Não foi possível separar as fotos.", 500);
  }
}
