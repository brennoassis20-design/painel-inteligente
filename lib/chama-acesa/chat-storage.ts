// Storage PRIVADO do chat (bucket chama-chat): só o servidor, com a chave de serviço. Nunca há URL pública.
// Padrão do projeto: lib/membros-arquivo-privado.ts (bucket privado + URL assinada).
import { getSupabaseConfig } from "@/lib/panel-server";
import { BUCKET_CHAT, URL_MIDIA_SEGUNDOS } from "./chat-midia";

const caminho = (p: string) => p.split("/").map(encodeURIComponent).join("/");
const cab = (c: { serviceKey: string }) => ({ apikey: c.serviceKey, Authorization: `Bearer ${c.serviceKey}` });

export async function enviarArquivo(path: string, mime: string, bytes: Uint8Array): Promise<void> {
  const c = getSupabaseConfig();
  const r = await fetch(`${c.url}/storage/v1/object/${BUCKET_CHAT}/${caminho(path)}`, { method: "POST", headers: { ...cab(c), "Content-Type": mime, "x-upsert": "false", "cache-control": "private, max-age=3600" }, body: bytes as unknown as BodyInit });
  if (!r.ok) throw new Error(`Falha ao guardar o arquivo (${r.status}).`);
}

/** Apaga arquivos (em lote). Arquivo que já não existe não é erro. */
export async function apagarArquivos(paths: string[]): Promise<void> {
  if (!paths.length) return;
  const c = getSupabaseConfig();
  const r = await fetch(`${c.url}/storage/v1/object/${BUCKET_CHAT}`, { method: "DELETE", headers: { ...cab(c), "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: paths }) });
  if (!r.ok) throw new Error(`Falha ao apagar arquivos (${r.status}).`);
}

/** URLs assinadas curtas (1 h) para vários caminhos de uma vez. Caminho que falhar fica de fora. */
export async function assinar(paths: string[]): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  if (!paths.length) return mapa;
  const c = getSupabaseConfig();
  const r = await fetch(`${c.url}/storage/v1/object/sign/${BUCKET_CHAT}`, { method: "POST", headers: { ...cab(c), "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: URL_MIDIA_SEGUNDOS, paths }) });
  if (!r.ok) return mapa;
  const l = (await r.json()) as { path?: string; signedURL?: string | null; error?: string | null }[];
  for (const x of l) {
    if (!x?.path || !x.signedURL || x.error) continue;
    const rel = x.signedURL.startsWith("/") ? x.signedURL : `/${x.signedURL}`;
    mapa.set(x.path, `${c.url}/storage/v1${rel}`);
  }
  return mapa;
}

/** Copia um arquivo dentro do bucket (a cópia de uma mídia denunciada). */
export async function copiarArquivo(de: string, para: string): Promise<void> {
  const c = getSupabaseConfig();
  const r = await fetch(`${c.url}/storage/v1/object/copy`, { method: "POST", headers: { ...cab(c), "Content-Type": "application/json" }, body: JSON.stringify({ bucketId: BUCKET_CHAT, sourceKey: de, destinationKey: para }) });
  if (!r.ok) throw new Error(`Falha ao copiar o arquivo (${r.status}).`);
}

/** Lista nomes dentro de uma pasta do bucket ("" = raiz: as pastas são os ids das conversas). */
export async function listar(prefixo: string, limite = 200, deslocamento = 0): Promise<{ name: string; id: string | null; created_at?: string | null }[]> {
  const c = getSupabaseConfig();
  const r = await fetch(`${c.url}/storage/v1/object/list/${BUCKET_CHAT}`, { method: "POST", headers: { ...cab(c), "Content-Type": "application/json" }, body: JSON.stringify({ prefix: prefixo, limit: limite, offset: deslocamento }) });
  if (!r.ok) throw new Error(`Falha ao listar arquivos (${r.status}).`);
  return (await r.json()) as { name: string; id: string | null; created_at?: string | null }[];
}
