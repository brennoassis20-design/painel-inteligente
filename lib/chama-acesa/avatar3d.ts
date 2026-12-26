// Chama Acesa · Avatar 3D (22/12/2026): personagem estilo Pixar em CAMADAS de imagem (corpo com a roupa, rosto, barba, cabelo).
// As imagens vêm com a pele em verde-chroma e o cabelo em magenta (homem) ou ciano (mulher); `pintar` troca essas cores pelo
// tom escolhido mantendo luz e sombra. Assim qualquer pele, cor de cabelo, rosto, cabelo e barba combina com qualquer roupa.
// Puro (sem DOM nem sharp): roda no navegador (canvas) e no servidor (foto de perfil) e nos testes.
import { ROUPAS, type Escolhas, type Sexo } from "./avatar.ts";

export const PELES3: Record<string, { nome: string; cor: string }> = {
  clara: { nome: "Clara", cor: "#f2c4a0" },
  clara2: { nome: "Clara rosada", cor: "#eab39a" },
  media_clara: { nome: "Média clara", cor: "#d9a074" },
  media: { nome: "Média", cor: "#c68a5e" },
  morena: { nome: "Morena", cor: "#a86b45" },
  morena_escura: { nome: "Morena escura", cor: "#8a5636" },
  escura: { nome: "Escura", cor: "#6b4029" },
  retinta: { nome: "Retinta", cor: "#4a2c1c" },
};
export const CORES_CABELO3: Record<string, { nome: string; cor: string }> = {
  preto: { nome: "Preto", cor: "#1c1412" },
  castanho_escuro: { nome: "Castanho escuro", cor: "#3b2418" },
  castanho: { nome: "Castanho", cor: "#5e3a22" },
  castanho_claro: { nome: "Castanho claro", cor: "#8a5a33" },
  ruivo: { nome: "Ruivo", cor: "#a2461f" },
  loiro_escuro: { nome: "Loiro escuro", cor: "#b08850" },
  loiro: { nome: "Loiro", cor: "#d6b06a" },
  grisalho: { nome: "Grisalho", cor: "#9c9893" },
  branco: { nome: "Branco", cor: "#e6e2dc" },
};
/** Cabelos, barbas e rostos de cada sexo (o arquivo é /chama-acesa/avatar/<sexo>/<tipo>-<id>.webp). */
export const CABELOS3: Record<Sexo, Record<string, string>> = {
  m: { careca: "Careca", ondulado: "Curto ondulado", crespo: "Crespo curto", liso: "Liso repartido", longo: "Longo nos ombros", cacheado: "Cacheado" },
  f: { longo: "Longo ondulado", liso: "Liso com franja", cacheado: "Cacheado", coque: "Coque alto", tranca: "Trança", curto: "Curto (chanel)", afro: "Black power" },
};
export const BARBAS3: Record<string, string> = { nenhuma: "Sem barba", curta: "Curta", cheia: "Cheia", bigode: "Bigode", cavanhaque: "Cavanhaque", longa: "Longa de profeta" };
export const ROSTOS3: Record<Sexo, Record<string, string>> = {
  m: { padrao: "Oval", quadrado: "Quadrado", redondo: "Redondo", idoso: "Senhor" },
  f: { padrao: "Oval", redondo: "Redondo", fino: "Fino", idosa: "Senhora" },
};

export interface Avatar3 { v: 3; sexo: Sexo; pele: string; corCabelo: string; cabelo: string; barba: string; rosto: string; roupa: string }

export const PADRAO3: Record<Sexo, Avatar3> = {
  m: { v: 3, sexo: "m", pele: "media", corCabelo: "castanho_escuro", cabelo: "ondulado", barba: "curta", rosto: "padrao", roupa: "linho" },
  f: { v: 3, sexo: "f", pele: "media_clara", corCabelo: "castanho_escuro", cabelo: "longo", barba: "nenhuma", rosto: "padrao", roupa: "linho" },
};

const tem = (o: Record<string, unknown>, k: unknown): k is string => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);
const roupaServe = (sexo: Sexo, r: string) => tem(ROUPAS, r) && (!ROUPAS[r].sexo || ROUPAS[r].sexo === sexo);

/** Avatar antigo (SVG, 19/12) → novo, sem perder nada: mesma roupa (as compras valem igual), pele e cabelo parecidos. */
export function migrarAvatar(a: Partial<Escolhas> & Record<string, unknown>): Avatar3 {
  const sexo: Sexo = a.sexo === "f" ? "f" : "m";
  const p = PADRAO3[sexo];
  const pele = ({ clara: "clara", media_clara: "media_clara", media: "media", morena: "morena", escura: "escura", retinta: "retinta" } as Record<string, string>)[String(a.pele)] ?? p.pele;
  const corCabelo = ({ preto: "preto", castanho: "castanho", castanho_claro: "castanho_claro", ruivo: "ruivo", loiro: "loiro", grisalho: "grisalho", branco: "branco" } as Record<string, string>)[String(a.corCabelo)] ?? p.corCabelo;
  const cab = String(a.cabelo);
  const cabelo = sexo === "m"
    ? (({ curto: "ondulado", ondulado: "ondulado", longo: "longo", cacheado: "cacheado", preso: "longo", tranca: "longo", careca: "careca" } as Record<string, string>)[cab] ?? p.cabelo)
    : (({ curto: "curto", ondulado: "longo", longo: "longo", cacheado: "cacheado", preso: "coque", tranca: "tranca", careca: "coque" } as Record<string, string>)[cab] ?? p.cabelo);
  const barba = sexo === "f" ? "nenhuma" : (({ nenhuma: "nenhuma", porFazer: "curta", curta: "curta", falhada: "curta", costeleta: "curta", bigode: "bigode", cavanhaque: "cavanhaque", cavanhaqueSo: "cavanhaque", fechada: "cheia", cheia: "longa" } as Record<string, string>)[String(a.barba)] ?? "nenhuma");
  const idoso = a.idade === "idoso";
  const rosto = sexo === "m"
    ? (idoso ? "idoso" : (({ oval: "padrao", redondo: "redondo", quadrado: "quadrado", alongado: "padrao" } as Record<string, string>)[String(a.rosto)] ?? "padrao"))
    : (idoso ? "idosa" : (({ oval: "padrao", redondo: "redondo", quadrado: "padrao", alongado: "fino" } as Record<string, string>)[String(a.rosto)] ?? "padrao"));
  const roupa = roupaServe(sexo, String(a.roupa)) ? String(a.roupa) : "linho";
  return { v: 3, sexo, pele, corCabelo, cabelo, barba, rosto, roupa };
}

/** Avatar válido (versão 3); avatar antigo é migrado; peça desconhecida volta ao padrão. */
export function normalizarAvatar3(x: unknown): Avatar3 {
  const a = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  if (a.v !== 3 && a.v !== "3") return migrarAvatar(a as Partial<Escolhas> & Record<string, unknown>);
  const sexo: Sexo = a.sexo === "f" ? "f" : "m";
  const p = PADRAO3[sexo];
  return {
    v: 3, sexo,
    pele: tem(PELES3, a.pele) ? a.pele : p.pele,
    corCabelo: tem(CORES_CABELO3, a.corCabelo) ? a.corCabelo : p.corCabelo,
    cabelo: tem(CABELOS3[sexo], a.cabelo) ? a.cabelo : p.cabelo,
    barba: sexo === "m" && tem(BARBAS3, a.barba) ? a.barba : "nenhuma",
    rosto: tem(ROSTOS3[sexo], a.rosto) ? a.rosto : p.rosto,
    roupa: typeof a.roupa === "string" && roupaServe(sexo, a.roupa) ? a.roupa : "linho",
  };
}

/** Para gravar em extras.avatar (só texto). */
export const serializarAvatar3 = (a: Avatar3): Record<string, string> => ({ v: "3", sexo: a.sexo, pele: a.pele, corCabelo: a.corCabelo, cabelo: a.cabelo, barba: a.barba, rosto: a.rosto, roupa: a.roupa });
/** Avatar já gravado no formato novo? (os antigos são migrados na próxima abertura). */
export const ehAvatar3 = (x: unknown): boolean => Boolean(x && typeof x === "object" && String((x as Record<string, unknown>).v) === "3");

export const PASTA_AVATAR = "/chama-acesa/avatar";
/** Subir ao trocar qualquer imagem: o servidor e o aparelho guardam as camadas antigas pelo endereço. */
export const VERSAO_CAMADAS = 3;
/** Cabelos com uma parte atrás do pescoço (camada embaixo do corpo). */
const CABELO_ATRAS: Record<Sexo, readonly string[]> = { m: ["cacheado"], f: [] };
const temAtras = (a: Avatar3) => CABELO_ATRAS[a.sexo].includes(a.cabelo);
/** Arquivos das camadas, de baixo para cima. */
export function camadas(a: Avatar3): string[] {
  const l = temAtras(a) ? [`cabelo-${a.cabelo}-atras`] : [];
  l.push(`roupa-${a.roupa}`, `rosto-${a.rosto}`);
  if (a.sexo === "m" && a.barba !== "nenhuma") l.push(`barba-${a.barba}`);
  if (!(a.sexo === "m" && a.cabelo === "careca")) l.push(`cabelo-${a.cabelo}`);
  return l.map((n) => `${PASTA_AVATAR}/${a.sexo}/${n}.webp?v=${VERSAO_CAMADAS}`);
}

type Px = Uint8ClampedArray | Uint8Array;
/** Empilha camadas RGBA do mesmo tamanho (a primeira é a de baixo). Resultado em `base`. */
export function empilhar(base: Px, ...cima: Px[]): Px {
  for (const c of cima) for (let i = 0; i < base.length; i += 4) {
    const a = c[i + 3] / 255; if (!a) continue;
    // O que está embaixo pesa pela própria opacidade: borda sobre o vazio não puxa para o preto.
    const b = (base[i + 3] / 255) * (1 - a), t = a + b;
    for (let k = 0; k < 3; k++) base[i + k] = Math.round((base[i + k] * b + c[i + k] * a) / t);
    base[i + 3] = Math.round(t * 255);
  }
  return base;
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const tom = (base: number[], l: number) => base.map((c) => (l < 0.5 ? c * (0.35 + 1.3 * l) : c + (255 - c) * (l - 0.5) * 0.7));
/** Troca o verde-chroma pela pele e o magenta/ciano pelo cabelo, mantendo a luz e a sombra. Altera `px`. */
export function pintar(px: Px, pele: string, cabelo: string, comCabelo = true): Px {
  const P = rgb(pele), C = rgb(cabelo);
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const verde = g - Math.max(r, b);
    const cab = Math.max(Math.min(r, b) - g, Math.abs(g - b) < 45 ? Math.min(g, b) - r : 0);
    let alvo: number[] | null = null, w = 0, l = 0;
    if (verde > 12 && !(comCabelo && cab > verde)) { w = Math.min(1, (verde - 12) / 40); l = Math.min(1, (g / 230) * 0.62); alvo = P; }
    else if (comCabelo && cab > 12) { w = Math.min(1, (cab - 12) / 35); l = Math.min(1, (Math.max(r, g, b) / 255) * 0.62); alvo = C; }
    if (!alvo) { if (verde > 3) px[i + 1] = Math.max(r, b); continue; }
    const t = tom(alvo, l);
    for (let k = 0; k < 3; k++) px[i + k] = Math.round(px[i + k] * (1 - w) + t[k] * w);
    if (w < 1) { const m = (px[i] + px[i + 2]) / 2; if (px[i + 1] > m) px[i + 1] = Math.round(m + (px[i + 1] - m) * 0.3); }
  }
  return px;
}

/** Pinta cada camada (a roupa só na pele, para não tingir pedras roxas/azuis) e empilha. Resultado na 1ª camada. */
export function compor(ls: Px[], a: Avatar3): Px {
  const roupa = temAtras(a) ? 1 : 0;
  ls.forEach((l, i) => pintar(l, corPele(a), corCabelo(a), i !== roupa));
  return empilhar(ls[0], ...ls.slice(1));
}

/** Como `compor`, mas em duas imagens que se encaixam: corpo (com a roupa) e cabeça (rosto, barba e cabelo). */
export function comporPartes(ls: Px[], a: Avatar3): { corpo: Px; cabeca: Px } {
  const roupa = temAtras(a) ? 1 : 0;
  ls.forEach((l, i) => pintar(l, corPele(a), corCabelo(a), i !== roupa));
  return { corpo: empilhar(ls[0], ...ls.slice(1, roupa + 1)), cabeca: empilhar(ls[roupa + 1], ...ls.slice(roupa + 2)) };
}

export const corPele = (a: Avatar3) => (PELES3[a.pele] ?? PELES3.media).cor;
export const corCabelo = (a: Avatar3) => (CORES_CABELO3[a.corCabelo] ?? CORES_CABELO3.castanho).cor;
/** Recorte da cabeça (foto de perfil), em fração da imagem 2:3 (x, y, lado). */
export const RECORTE_ROSTO = { x: 0.3, y: 0.0, lado: 0.4 };
