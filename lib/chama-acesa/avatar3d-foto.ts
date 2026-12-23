// Foto de perfil do avatar 3D (22/12): o servidor busca as camadas públicas, pinta e empilha (avatar3d.ts) e recorta a cabeça.
import { camadas, compor, corCabelo, corPele, RECORTE_ROSTO, type Avatar3 } from "./avatar3d.ts";

const L = 512, A = 768;

/** WebP 256x256 com a cabeça e os ombros do personagem. `origem` = https://dominio (as camadas ficam em /public). */
export async function fotoAvatar3(a: Avatar3, origem: string): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const ls = await Promise.all(camadas(a).map(async (p) => {
    const r = await fetch(origem + p, { cache: "force-cache" });
    if (!r.ok) throw new Error(`camada ${p}: ${r.status}`);
    const { data } = await sharp(Buffer.from(await r.arrayBuffer())).resize(L, A).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return new Uint8Array(data);
  }));
  const px = compor(ls, corPele(a), corCabelo(a));
  const lado = Math.round(L * RECORTE_ROSTO.lado);
  return sharp(Buffer.from(px.buffer, px.byteOffset, px.byteLength), { raw: { width: L, height: A, channels: 4 } })
    .extract({ left: Math.round(L * RECORTE_ROSTO.x), top: Math.round(A * RECORTE_ROSTO.y), width: lado, height: lado })
    .resize(256, 256).flatten({ background: "#15131c" }).webp({ quality: 90 }).toBuffer();
}
