// Criação das fotos que faltam no banco (só servidor). DESLIGADA por padrão: sem PRODUCT_PHOTO_MONTHLY_LIMIT
// nenhuma foto é criada e nada é cobrado. O valor é o máximo de fotos por mês no painel inteiro, não por aluno.
import sharp from "sharp";
import { generatePackImage } from "@/lib/pack";
import { getServerAiKey } from "@/lib/panel-server";
import { premiumImagePrompt } from "@/lib/premium";
import type { ProductResult } from "@/lib/product-engine";
import { photoSubject } from "@/lib/product-photos";
import { isCreatedPhoto, isReadyTopic, photoTopicOf, topicPhotoIds } from "@/lib/photo-topics";
import { countStored, readCachedImage, saveCachedImage, storeMarker } from "@/lib/storage";

export const photoMonthlyLimit = () => Math.max(0, Math.floor(Number(process.env.PRODUCT_PHOTO_MONTHLY_LIMIT) || 0));

const bankPath = (id: string) => `banco/fotos/${id}`;

export const readBankPhoto = (id: string) => (isCreatedPhoto(id) ? readCachedImage(bankPath(id)) : Promise.resolve(null));

// Peças trocáveis: os testes rodam sem banco e sem IA.
export const photoBankDeps = {
  read: readBankPhoto,
  save: (id: string, bytes: Buffer) => saveCachedImage(bankPath(id), { bytes, type: "image/jpeg" }),
  // Uma marca por tentativa, gravada ANTES de chamar a IA: tentativa que falha também conta no limite.
  reserve: async (count: number, limit: number) => {
    const folder = `banco/uso/${new Date().toISOString().slice(0, 7)}`;
    if ((await countStored(folder, limit + 1)) + count > limit) return false;
    const marks = await Promise.all(Array.from({ length: count }, () => storeMarker(`${folder}/${crypto.randomUUID()}`)));
    if (marks.some((saved) => !saved)) return false;
    // Dois produtos ao mesmo tempo: confere de novo com as marcas dos dois já gravadas.
    return (await countStored(folder, limit + count + 1)) <= limit;
  },
  create: async (scene: string) => {
    const key = getServerAiKey();
    if (!key) throw new Error("Chave de IA não configurada.");
    // Mesmo modelo econômico do pack de artes (PACK_IMAGE_MODEL).
    const image = await generatePackImage(key, `${premiumImagePrompt({ id: "", prompt: scene, aspect: "1:1" })} No recognizable faces, no children.`, "1:1");
    return sharp(image.bytes).resize(1200, 1200, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
  },
};

// Devolve as fotos do assunto que o produto deve usar; lista vazia = o banco pronto já serve (ou não deu para criar).
export async function ensureProductPhotos(product: ProductResult, deps = photoBankDeps, limit = photoMonthlyLimit()) {
  if (photoSubject(product) !== "mesa") return [];
  const topic = photoTopicOf(product);
  if (!topic || isReadyTopic(topic.id)) return [];
  const ids = topicPhotoIds(topic.id);
  const ready = await Promise.all(ids.map(async (id) => Boolean(await deps.read(id).catch(() => null))));
  const missing = ids.flatMap((id, index) => (ready[index] ? [] : [index]));
  if (missing.length && limit > 0 && (await deps.reserve(missing.length, limit).catch(() => false))) {
    await Promise.all(
      missing.map(async (index) => {
        try {
          await deps.save(ids[index], await deps.create(topic.scenes[index]));
          ready[index] = Boolean(await deps.read(ids[index]));
        } catch (error) {
          console.warn("Foto do banco não foi criada.", ids[index], error instanceof Error ? error.message.slice(0, 200) : error);
        }
      }),
    );
  }
  return ids.filter((_, index) => ready[index]);
}
