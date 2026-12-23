// Loja do avatar (19/12): peças pagas com talentos e o guarda-roupa de cada pessoa. Regras puras (servidor, cliente e testes).
// Rosto, pele, idade, cabelo, sobrancelha e barba são grátis; roupas, chapéus e óculos têm raridade e preço.
import { normalizarAvatar3, serializarAvatar3 } from "./avatar3d.ts";
import { permitido, ROUPAS, CHAPEUS, OCULOS, RARIDADE, type Raridade, type Sexo } from "./avatar.ts";
import type { Estado } from "./regras.ts";

/** Preço em talentos por raridade (aprovado pelo Brenno em 19/12: ~4 dias, ~2 semanas, ~5 semanas, ~3,5 meses). */
export const PRECO_RARIDADE: Record<Raridade, number> = { comum: 60, bronze: 250, prata: 600, ouro: 1800 };

export type TipoItem = "roupa" | "chapeu" | "oculos";
export interface ItemLoja { id: string; tipo: TipoItem; peca: string; nome: string; raridade: Raridade; preco: number }

/** Peças pagas que não são roupa. O resto (nenhum, etc.) é grátis. */
const RARIDADE_CHAPEU: Record<string, Raridade> = { bone: "comum", turbante: "comum", veu: "comum", capuz: "bronze", louros: "ouro" };
const RARIDADE_OCULOS: Record<string, Raridade> = { redondo: "comum", quadrado: "comum", sol: "bronze" };
/** Roupa que todo mundo já tem. */
export const ROUPA_GRATIS = "linho";

export const idItem = (tipo: TipoItem, peca: string) => `${tipo}:${peca}`;

/** Todas as peças à venda, da mais barata para a mais cara. */
export const ITENS_LOJA: ItemLoja[] = [
  ...Object.entries(ROUPAS).filter(([k]) => k !== ROUPA_GRATIS).map(([k, r]) => ({ id: idItem("roupa", k), tipo: "roupa" as const, peca: k, nome: r.nome, raridade: r.raridade, preco: PRECO_RARIDADE[r.raridade] })),
  ...Object.entries(RARIDADE_CHAPEU).map(([k, r]) => ({ id: idItem("chapeu", k), tipo: "chapeu" as const, peca: k, nome: CHAPEUS[k], raridade: r, preco: PRECO_RARIDADE[r] })),
  ...Object.entries(RARIDADE_OCULOS).map(([k, r]) => ({ id: idItem("oculos", k), tipo: "oculos" as const, peca: k, nome: `Óculos ${OCULOS[k].toLowerCase()}`, raridade: r, preco: PRECO_RARIDADE[r] })),
].sort((a, b) => a.preco - b.preco);

/** Peças à venda para um sexo (o outro sexo não vê nem compra as dele). Desde o avatar 3D (22/12) só roupas;
 * chapéus e óculos já comprados continuam no guarda-roupa e voltam como acessórios. */
export const itensDoSexo = (sexo: Sexo): ItemLoja[] => ITENS_LOJA.filter((i) => i.tipo === "roupa" && permitido(sexo, i.tipo, i.peca));
/** Sexo travado do personagem salvo (null = ainda não escolheu). */
export const sexoTravado = (e: Estado): Sexo | null => (e.extras?.avatar?.sexo === "f" ? "f" : e.extras?.avatar?.sexo === "m" ? "m" : null);

export const itemDaLoja = (id: string): ItemLoja | undefined => ITENS_LOJA.find((i) => i.id === id);
/** Item da peça escolhida (undefined = peça grátis). */
export const itemDaPeca = (tipo: TipoItem, peca: string): ItemLoja | undefined => itemDaLoja(idItem(tipo, peca));
export const nomeRaridade = (r: Raridade) => RARIDADE[r].nome;

export const guardaRoupa = (e: Estado): string[] => e.extras?.guardaRoupa ?? [];
export const temItem = (e: Estado, id: string): boolean => !itemDaLoja(id) || guardaRoupa(e).includes(id);

/** Peças pagas usadas no avatar que a pessoa ainda não comprou. */
export function itensFaltando(e: Estado, a: { roupa: string; chapeu?: string; oculos?: string }): ItemLoja[] {
  const usados = [itemDaPeca("roupa", a.roupa), a.chapeu ? itemDaPeca("chapeu", a.chapeu) : undefined, a.oculos ? itemDaPeca("oculos", a.oculos) : undefined].filter((x): x is ItemLoja => Boolean(x));
  return usados.filter((i) => !guardaRoupa(e).includes(i.id));
}

type Res = { estado: Estado; erro?: string };

export function comprarItemAvatar(e: Estado, id: string): Res {
  const item = itemDaLoja(id);
  if (!item) return { estado: e, erro: "Essa peça não está à venda." };
  const sx = sexoTravado(e);
  if (sx && !permitido(sx, item.tipo, item.peca)) return { estado: e, erro: "Essa peça não é para o seu personagem." };
  if (guardaRoupa(e).includes(id)) return { estado: e, erro: "Você já tem essa peça." };
  const t = e.talentos ?? 0;
  if (t < item.preco) return { estado: e, erro: `Faltam ${item.preco - t} talentos para ${item.nome}.` };
  return { estado: { ...e, talentos: t - item.preco, extras: { ...(e.extras ?? {}), guardaRoupa: [...guardaRoupa(e), id] } } };
}

/** Grava o avatar. Só aceita peças grátis ou já compradas. */
export function salvarAvatar(e: Estado, escolhas: unknown): Res {
  if (!escolhas || typeof escolhas !== "object") return { estado: e, erro: "Avatar inválido." };
  const a = normalizarAvatar3(escolhas); // avatar 3D (22/12); o antigo é migrado sem perder a roupa
  // Homem ou mulher: escolhido uma vez só (decisão do Brenno, 19/12).
  const sx = sexoTravado(e);
  if (sx && a.sexo !== sx) return { estado: e, erro: "Homem ou mulher se escolhe uma vez só." };
  const falta = itensFaltando(e, a);
  if (falta.length) return { estado: e, erro: `Compre antes: ${falta.map((i) => i.nome).join(", ")}.` };
  return { estado: { ...e, extras: { ...(e.extras ?? {}), avatar: serializarAvatar3(a) } } };
}

/** Item mais barato que ainda não tem (para "faltam X talentos" e "você já pode comprar"). */
export function proximoItem(e: Estado): ItemLoja | null {
  return itensDoSexo(sexoTravado(e) ?? "m").find((i) => !guardaRoupa(e).includes(i.id)) ?? null;
}
