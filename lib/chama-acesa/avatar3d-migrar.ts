// Avatar antigo (SVG) → 3D (23/12): converte TODOS os perfis pendentes (não só quem abriu o app), com a foto do personagem.
// Roda quando qualquer pessoa abre o app; depois que não sobra ninguém, para de consultar (flag na memória da função).
import { supabaseRest } from "@/lib/panel-server";
import { normalizarAvatar3, serializarAvatar3 } from "./avatar3d.ts";
import { fotoAvatar3 } from "./avatar3d-foto.ts";
import { ehFotoDoPersonagem } from "./conta.ts";
import { salvarFotoAvatar } from "./persistencia-conta.ts";

let semPendentes = false;

export async function migrarAvataresPendentes(origem: string, limite = 20): Promise<number> {
  if (semPendentes) return 0;
  const linhas = await supabaseRest<{ user_id: string; area_id: number; extras: Record<string, unknown> | null; foto_url: string | null }[]>(
    `/chama_perfil?extras->avatar=not.is.null&extras->avatar->>v=is.null&select=user_id,area_id,extras,foto_url&limit=${limite}`,
  );
  if (!linhas.length) { semPendentes = true; return 0; }
  let feitos = 0;
  for (const l of linhas) {
    try {
      const av = normalizarAvatar3(l.extras?.avatar);
      await supabaseRest(`/chama_perfil?user_id=eq.${l.user_id}&extras->avatar->>v=is.null`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ extras: { ...(l.extras ?? {}), avatar: serializarAvatar3(av) } }),
      });
      if (!l.foto_url || ehFotoDoPersonagem(l.foto_url)) await salvarFotoAvatar(l.user_id, l.area_id, await fotoAvatar3(av, origem));
      feitos++;
    } catch (e) {
      console.error("chama-avatar3-lote", l.user_id.slice(0, 8), e instanceof Error ? e.message.slice(0, 200) : e);
    }
  }
  return feitos;
}
