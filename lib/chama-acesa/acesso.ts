// Lado do servidor: lê os produtos e as compras da pessoa e aplica lib/chama-acesa/acesso-regra.ts.
import { accessMap, isAdmin, listProducts, type Area } from "@/lib/membros";
import { calcularAcesso, type ChamaAcesso } from "./acesso-regra";
import type { Plataforma } from "./plataforma";

export async function acessoDoUsuario(user: { email: string }, area: Area, plataforma: Plataforma = "web"): Promise<ChamaAcesso | null> {
  const produtos = await listProducts(area, true);
  const [mapa, admin] = await Promise.all([accessMap(user.email, produtos), isAdmin(user.email, area)]);
  return calcularAcesso({ areaSlug: area.slug, produtos: produtos.map((p) => ({ slug: p.slug, owned: mapa.has(p.id) })), admin, plataforma });
}
