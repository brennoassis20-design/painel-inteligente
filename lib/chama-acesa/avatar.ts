// Chama Acesa · Avatar em camadas (SVG puro). Cada peça é desenhada a partir da geometria do rosto,
// então qualquer cabelo, chapéu, óculos e roupa encaixa em qualquer formato de rosto e idade.
// Vem do protótipo do cofre (Projetos/Chama Acesa/Avatares/avatar.js, 19/12/2026). Puro: roda no servidor, no cliente e nos testes.

export const PELES: Record<string, string> = { clara: "#f6d3b3", media_clara: "#e6b18a", media: "#c98e65", morena: "#a86b45", escura: "#7a4a2e", retinta: "#4e2f1e" };
export const CABELOS_COR: Record<string, string> = { preto: "#1d1a19", castanho: "#4a2e1d", castanho_claro: "#7b5230", ruivo: "#a2461f", loiro: "#d6aa5c", grisalho: "#a9a6a1", branco: "#e9e6e0" };

export const ROSTOS: Record<string, { w: number; top: number; chin: number; nome: string }> = {
  oval: { w: 34, top: 53, chin: 137, nome: "Oval" },
  redondo: { w: 38, top: 58, chin: 133, nome: "Redondo" },
  quadrado: { w: 36, top: 55, chin: 135, nome: "Quadrado" },
  alongado: { w: 31, top: 49, chin: 141, nome: "Alongado" },
};
export const IDADES: Record<string, string> = { jovem: "Jovem", adulto: "Adulto", idoso: "Idoso" };
export const CABELOS: Record<string, string> = { curto: "Curto", ondulado: "Ondulado", longo: "Longo", cacheado: "Cacheado", preso: "Preso (coque)", tranca: "Trança", careca: "Careca" };
export const SOBRANCELHAS: Record<string, string> = { finas: "Finas", grossas: "Grossas", arqueadas: "Arqueadas", retas: "Retas" };
export const BARBAS: Record<string, string> = {
  nenhuma: "Sem barba", porFazer: "Por fazer", curta: "Rala", falhada: "Falhada", costeleta: "Costeleta", bigode: "Bigode",
  cavanhaque: "Cavanhaque e bigode", cavanhaqueSo: "Só cavanhaque", fechada: "Fechada", cheia: "Barbão",
};
export const CHAPEUS: Record<string, string> = { nenhum: "Nenhum", bone: "Boné", turbante: "Turbante", veu: "Véu", capuz: "Capuz", louros: "Coroa de louros" };
export const OCULOS: Record<string, string> = { nenhum: "Nenhum", redondo: "Redondo", quadrado: "Quadrado", sol: "De sol" };

/** Roupas do tempo de Jesus. raridade = nível do baú/loja (comum, bronze, prata, ouro). */
export type Raridade = "comum" | "bronze" | "prata" | "ouro";
export interface Roupa { nome: string; raridade: Raridade; /** Só para um sexo (sem = os dois). */ sexo?: Sexo; base: string; detalhe: string; faixa?: string; rede?: boolean; manto?: string; listras?: string; dourado?: string; peitoral?: boolean; brilho?: boolean }
export const ROUPAS: Record<string, Roupa> = {
  linho: { nome: "Túnica de linho", raridade: "comum", base: "#d9c7a5", detalhe: "#b9a47e" },
  pastor: { nome: "Túnica de pastor", raridade: "comum", base: "#8a6a45", detalhe: "#5c4129", faixa: "#c9a46a" },
  tecela: { nome: "Veste de tecelã", raridade: "comum", sexo: "f", base: "#b98a8a", detalhe: "#8e5f5f", faixa: "#e9d3a8" },
  pescador: { nome: "Túnica de pescador", raridade: "comum", sexo: "m", base: "#6f8796", detalhe: "#4d6170", rede: true },
  viajante: { nome: "Manto de viajante", raridade: "bronze", base: "#cbb48c", detalhe: "#a58c63", manto: "#7b4f2c" },
  galileia: { nome: "Veste da Galileia", raridade: "bronze", base: "#e4d6b8", detalhe: "#b98d5a", listras: "#8c5a2e" },
  rute: { nome: "Veste de Rute, a colhedora", raridade: "bronze", sexo: "f", base: "#d8c08a", detalhe: "#a88a4f", manto: "#9a6b3a" },
  profeta: { nome: "Manto de profeta", raridade: "prata", sexo: "m", base: "#bfa983", detalhe: "#8d7650", manto: "#4b3a2a" },
  debora: { nome: "Manto de Débora", raridade: "prata", sexo: "f", base: "#efe6d4", detalhe: "#c8b99a", manto: "#3f7a5a" },
  levita: { nome: "Veste de levita", raridade: "prata", sexo: "m", base: "#f3efe6", detalhe: "#cfc8b8", faixa: "#3d6fb0" },
  maria: { nome: "Manto azul de Maria", raridade: "prata", sexo: "f", base: "#e9c9c0", detalhe: "#c9a59b", manto: "#2f5d9e" },
  purpura: { nome: "Manto púrpura de Lídia", raridade: "ouro", sexo: "f", base: "#efe2c9", detalhe: "#cdb68d", manto: "#6b2a7a", dourado: "#e7b84a" },
  ester: { nome: "Manto real de Ester", raridade: "ouro", sexo: "f", base: "#f3e7d6", detalhe: "#d6c4a5", manto: "#8a1f3d", brilho: true, dourado: "#e7b84a" },
  sacerdote: { nome: "Veste do sumo sacerdote", raridade: "ouro", sexo: "m", base: "#f6f2ea", detalhe: "#d7cdb9", manto: "#2b4f8f", peitoral: true, dourado: "#e7b84a" },
  semCostura: { nome: "Túnica sem costura", raridade: "ouro", sexo: "m", base: "#fbf8f1", detalhe: "#e5dccb", brilho: true, dourado: "#e7b84a" },
};

export const RARIDADE: Record<Raridade, { nome: string; cor: string; fundo: string }> = {
  comum: { nome: "Comum", cor: "#8b93a1", fundo: "#232a36" },
  bronze: { nome: "Bronze", cor: "#c27a3e", fundo: "#3a2618" },
  prata: { nome: "Prata", cor: "#c9d3de", fundo: "#2a3240" },
  ouro: { nome: "Ouro", cor: "#f0bf4c", fundo: "#3d2e0f" },
};

/** Sexo do personagem: escolhido uma vez só (decisão do Brenno, 19/12); filtra as peças. */
export type Sexo = "m" | "f";
export const SEXOS: Record<Sexo, string> = { m: "Homem", f: "Mulher" };
export interface Escolhas { sexo: Sexo; rosto: string; pele: string; idade: string; cabelo: string; corCabelo: string; sobrancelha: string; barba: string; chapeu: string; oculos: string; roupa: string; fundo?: boolean }
export const PADRAO: Escolhas = { sexo: "m", rosto: "oval", pele: "media", idade: "adulto", cabelo: "curto", corCabelo: "castanho", sobrancelha: "retas", barba: "nenhuma", chapeu: "nenhum", oculos: "nenhum", roupa: "linho", fundo: true };

/** Peças iniciais de cada sexo. */
export const PADRAO_SEXO: Record<Sexo, Escolhas> = {
  m: PADRAO,
  f: { ...PADRAO, sexo: "f", cabelo: "longo", sobrancelha: "arqueadas" },
};

/** Peças que só um sexo usa (o resto serve para os dois). */
const SO: Record<"cabelo" | "barba" | "chapeu", Record<string, Sexo>> = {
  cabelo: { careca: "m", tranca: "f" },
  barba: Object.fromEntries(Object.keys(BARBAS).filter((k) => k !== "nenhuma").map((k) => [k, "m" as Sexo])),
  chapeu: { veu: "f" },
};
/** A peça `v` da categoria `k` serve para esse sexo? */
export function permitido(sexo: Sexo, k: keyof Escolhas, v: string): boolean {
  if (k === "roupa") { const x = ROUPAS[v]; return Boolean(x) && (!x.sexo || x.sexo === sexo); }
  const so = (SO as Record<string, Record<string, Sexo>>)[k]?.[v];
  return !so || so === sexo;
}

const escurecer = (hex: string, f = 0.75): string => {
  const n = parseInt(hex.slice(1), 16);
  const c = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return `#${((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, "0")}`;
};

type Geo = { w: number; top: number; chin: number; meio: number; olhoY: number; cx: number };
type A = Escolhas;
function geo(a: A): Geo {
  const r = ROSTOS[a.rosto] ?? ROSTOS.oval;
  const top = r.top, chin = r.chin, w = r.w;
  const meio = (top + chin) / 2;
  const olhoY = top + (chin - top) * 0.5;
  return { w, top, chin, meio, olhoY, cx: 100 };
}

function rostoPath(a: A, g: Geo): string {
  const { w, top, chin, cx } = g;
  if (a.rosto === "quadrado") return `M${cx - w} ${top + 20} Q${cx - w} ${top} ${cx} ${top} Q${cx + w} ${top} ${cx + w} ${top + 20} L${cx + w} ${chin - 20} Q${cx + w - 2} ${chin} ${cx} ${chin} Q${cx - w + 2} ${chin} ${cx - w} ${chin - 20} Z`;
  const ry = (chin - top) / 2, my = (top + chin) / 2;
  if (a.rosto === "redondo") return `M${cx - w} ${my} A${w} ${ry} 0 0 1 ${cx + w} ${my} A${w} ${ry} 0 0 1 ${cx - w} ${my} Z`;
  // oval e alongado: queixo um pouco mais fino que a testa
  return `M${cx - w} ${my - 4} C${cx - w} ${top - 2} ${cx + w} ${top - 2} ${cx + w} ${my - 4} C${cx + w} ${chin - 14} ${cx + 13} ${chin} ${cx} ${chin} C${cx - 13} ${chin} ${cx - w} ${chin - 14} ${cx - w} ${my - 4} Z`;
}

function corDoCabelo(a: A): string {
  if (a.idade === "idoso" && (a.corCabelo === "preto" || a.corCabelo === "castanho" || a.corCabelo === "castanho_claro")) return CABELOS_COR.grisalho;
  return CABELOS_COR[a.corCabelo] ?? CABELOS_COR.castanho;
}

function cabeloTras(a: A, g: Geo, cor: string): string {
  const { w, top, chin, cx } = g;
  if (a.chapeu === "veu" || a.chapeu === "capuz") return "";
  if (a.cabelo === "longo") return `<path d="M${cx - w - 6} ${top + 14} Q${cx - w - 14} ${chin + 10} ${cx - w - 10} ${chin + 34} L${cx + w + 10} ${chin + 34} Q${cx + w + 14} ${chin + 10} ${cx + w + 6} ${top + 14} Z" fill="${escurecer(cor, 0.85)}"/>`;
  if (a.cabelo === "cacheado") return [-1, 1].map((s) => [0, 1, 2].map((i) => `<circle cx="${cx + s * (w + 4)}" cy="${top + 22 + i * 16}" r="11" fill="${escurecer(cor, 0.9)}"/>`).join("")).join("");
  if (a.cabelo === "preso") return `<circle cx="${cx}" cy="${top - 10}" r="13" fill="${cor}"/><circle cx="${cx}" cy="${top - 10}" r="13" fill="none" stroke="${escurecer(cor, 0.7)}" stroke-width="1.5"/>`;
  return "";
}

function cabeloFrente(a: A, g: Geo, cor: string): string {
  const { w, top, cx } = g;
  if (a.chapeu === "veu" || a.chapeu === "capuz" || a.chapeu === "turbante") return "";
  const sombra = escurecer(cor, 0.78);
  const capa = (alt = 8, lateral = 22): string => `M${cx - w - 3} ${top + lateral} Q${cx - w - 6} ${top - 12} ${cx} ${top - 13} Q${cx + w + 6} ${top - 12} ${cx + w + 3} ${top + lateral} Q${cx + w - 4} ${top + alt} ${cx + 10} ${top + alt - 1} Q${cx - 6} ${top + alt + 6} ${cx - w + 4} ${top + alt + 2} Q${cx - w - 1} ${top + lateral - 6} ${cx - w - 3} ${top + lateral} Z`;
  switch (a.cabelo) {
    case "careca":
      return a.idade === "idoso" ? `<path d="M${cx - w - 1} ${top + 30} Q${cx - w - 4} ${top + 16} ${cx - w + 4} ${top + 10}" stroke="${cor}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M${cx + w + 1} ${top + 30} Q${cx + w + 4} ${top + 16} ${cx + w - 4} ${top + 10}" stroke="${cor}" stroke-width="6" fill="none" stroke-linecap="round"/>` : "";
    case "curto":
      return `<path d="${capa(8, 20)}" fill="${cor}"/><path d="M${cx - 8} ${top - 6} Q${cx + 4} ${top} ${cx + 18} ${top - 4}" stroke="${sombra}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    case "ondulado":
      return `<path d="${capa(12, 34)}" fill="${cor}"/><path d="M${cx - w - 3} ${top + 34} q-3 8 2 14 q-4 6 0 12" stroke="${cor}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M${cx + w + 3} ${top + 34} q3 8 -2 14 q4 6 0 12" stroke="${cor}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    case "longo":
      return `<path d="M${cx - w - 4} ${top + 40} Q${cx - w - 8} ${top - 14} ${cx} ${top - 14} Q${cx + w + 8} ${top - 14} ${cx + w + 4} ${top + 40} L${cx + w - 2} ${top + 40} Q${cx + w - 2} ${top + 6} ${cx + 2} ${top + 2} Q${cx - w + 2} ${top + 6} ${cx - w + 2} ${top + 40} Z" fill="${cor}"/><path d="M${cx + 2} ${top - 12} L${cx + 2} ${top + 4}" stroke="${sombra}" stroke-width="2"/>`;
    case "cacheado":
      return Array.from({ length: 9 }, (_, i) => { const ang = Math.PI * (0.05 + (i / 8) * 0.9); return `<circle cx="${(cx - Math.cos(ang) * (w + 2)).toFixed(1)}" cy="${(top + 12 - Math.sin(ang) * 22).toFixed(1)}" r="10.5" fill="${i % 2 ? cor : escurecer(cor, 0.9)}"/>`; }).join("");
    case "preso":
      return `<path d="${capa(6, 18)}" fill="${cor}"/><path d="M${cx} ${top - 12} L${cx} ${top + 4}" stroke="${sombra}" stroke-width="1.5"/>`;
    case "tranca":
      // Trança caindo sobre o ombro direito.
      return `<path d="${capa(6, 22)}" fill="${cor}"/><path d="M${cx} ${top - 12} L${cx} ${top + 4}" stroke="${sombra}" stroke-width="1.5"/>` +
        Array.from({ length: 6 }, (_, i) => `<ellipse cx="${cx + w + 3 + (i % 2 ? 2 : -1)}" cy="${top + 32 + i * 13}" rx="6.5" ry="8" fill="${i % 2 ? cor : sombra}"/>`).join("") +
        `<path d="M${cx + w + 3} ${top + 108} l-3 9 l6 0 Z" fill="${cor}"/>`;
    default: return "";
  }
}

function olhos(a: A, g: Geo): string {
  const { cx, olhoY } = g;
  const r = a.idade === "jovem" ? 3.6 : 3.1;
  let s = [-1, 1].map((d) => `<ellipse cx="${cx + d * 14}" cy="${olhoY}" rx="${r}" ry="${r + 0.6}" fill="#1b1512"/><circle cx="${cx + d * 14 + 1.1}" cy="${olhoY - 1.2}" r="1" fill="#fff"/>`).join("");
  if (a.sexo === "f") s += [-1, 1].map((d) => `<path d="M${cx + d * (14 + r)} ${olhoY - 2} l${d * 3} -3 M${cx + d * (13 + r * 0.6)} ${olhoY - r - 0.4} l${d * 2} -3.4" stroke="#1b1512" stroke-width="1.4" stroke-linecap="round"/>`).join("");
  if (a.idade === "idoso") s += [-1, 1].map((d) => `<path d="M${cx + d * 21} ${olhoY - 2} l${d * 4} -2 M${cx + d * 21} ${olhoY + 1} l${d * 4} 1" stroke="${escurecer(PELES[a.pele], 0.72)}" stroke-width="1.2" stroke-linecap="round"/>`).join("");
  return s;
}

function sobrancelhas(a: A, g: Geo, cor: string): string {
  const { cx, olhoY } = g;
  const y = olhoY - 10;
  const c = a.idade === "idoso" ? CABELOS_COR.grisalho : escurecer(cor, 0.9);
  const larg = ({ finas: 1.8, grossas: 4.6, arqueadas: 2.8, retas: 3.2 } as Record<string, number>)[a.sobrancelha] ?? 3;
  return [-1, 1].map((d) => {
    const x1 = cx + d * 8, x2 = cx + d * 21;
    const p = a.sobrancelha === "arqueadas" ? `M${x1} ${y + 1} Q${(x1 + x2) / 2} ${y - 6} ${x2} ${y + 2}` : a.sobrancelha === "retas" ? `M${x1} ${y} L${x2} ${y}` : `M${x1} ${y + 1} Q${(x1 + x2) / 2} ${y - 2.5} ${x2} ${y + 1}`;
    return `<path d="${p}" stroke="${c}" stroke-width="${larg}" fill="none" stroke-linecap="round"/>`;
  }).join("");
}

function narizBoca(a: A, g: Geo): string {
  const { cx, olhoY } = g;
  const pele = escurecer(PELES[a.pele], 0.72);
  let s = `<path d="M${cx - 1} ${olhoY + 6} Q${cx - 5} ${olhoY + 15} ${cx} ${olhoY + 16} Q${cx + 3} ${olhoY + 16} ${cx + 4} ${olhoY + 14}" stroke="${pele}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  s += a.sexo === "f"
    ? `<path d="M${cx - 9} ${olhoY + 25} Q${cx} ${olhoY + 33} ${cx + 9} ${olhoY + 25} Q${cx} ${olhoY + 27.5} ${cx - 9} ${olhoY + 25} Z" fill="#b04a52"/><path d="M${cx - 9} ${olhoY + 25} Q${cx} ${olhoY + 32} ${cx + 9} ${olhoY + 25}" stroke="#8a3038" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
    : `<path d="M${cx - 9} ${olhoY + 25} Q${cx} ${olhoY + 32} ${cx + 9} ${olhoY + 25}" stroke="#6b2d22" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  if (a.idade === "idoso") s += `<path d="M${cx - 14} ${olhoY + 16} q-3 7 0 13 M${cx + 14} ${olhoY + 16} q3 7 0 13 M${cx - 10} ${g.top + 18} q10 -3 20 0" stroke="${pele}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
  if (a.idade === "jovem") s += `<circle cx="${cx - 20}" cy="${olhoY + 14}" r="5" fill="#e8806a" opacity=".22"/><circle cx="${cx + 20}" cy="${olhoY + 14}" r="5" fill="#e8806a" opacity=".22"/>`;
  return s;
}

function barba(a: A, g: Geo, cor: string): string {
  if (a.barba === "nenhuma" || a.idade === "jovem" || a.sexo === "f") return "";
  const { w, chin, cx, olhoY } = g;
  const c = a.idade === "idoso" ? CABELOS_COR.branco : cor;
  const boca = `<path d="M${cx - 8} ${olhoY + 27} Q${cx} ${olhoY + 31} ${cx + 8} ${olhoY + 27}" stroke="#6b2d22" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
  const sombra = (op: number) => `<path d="M${cx - w + 2} ${olhoY + 8} Q${cx - w + 4} ${chin - 2} ${cx} ${chin + 1} Q${cx + w - 4} ${chin - 2} ${cx + w - 2} ${olhoY + 8} Q${cx + w - 8} ${olhoY + 30} ${cx} ${olhoY + 34} Q${cx - w + 8} ${olhoY + 30} ${cx - w + 2} ${olhoY + 8} Z" fill="${c}" opacity="${op}"/>`;
  const bigode = (larg: number, op = 1) => `<path d="M${cx - 11} ${olhoY + 22.5} Q${cx - 5} ${olhoY + 18} ${cx} ${olhoY + 20} Q${cx + 5} ${olhoY + 18} ${cx + 11} ${olhoY + 22.5}" stroke="${c}" stroke-width="${larg}" fill="none" stroke-linecap="round" opacity="${op}"/>`;
  const cavanhaque = `<path d="M${cx - 10} ${olhoY + 31} Q${cx} ${chin + 8} ${cx + 10} ${olhoY + 31} Q${cx} ${olhoY + 36} ${cx - 10} ${olhoY + 31} Z" fill="${c}"/>`;
  const costeleta = (op: number) => [-1, 1].map((d) => `<path d="M${cx + d * w} ${olhoY - 10} L${cx + d * (w - 6)} ${olhoY - 10} L${cx + d * (w - 7)} ${olhoY + 14} Q${cx + d * (w - 4)} ${olhoY + 20} ${cx + d * (w - 1)} ${olhoY + 16} Z" fill="${c}" opacity="${op}"/>`).join("");
  switch (a.barba) {
    case "porFazer": return sombra(0.16);
    case "curta": return sombra(0.35);
    case "costeleta": return costeleta(0.95);
    case "bigode": return bigode(4.5);
    case "cavanhaque": return cavanhaque + bigode(3.5);
    case "cavanhaqueSo": return cavanhaque;
    case "falhada":
      // Barba falhada: laterais e bigode, queixo com falhas.
      return costeleta(0.7) + [-1, 1].map((d) => `<path d="M${cx + d * w} ${olhoY + 4} Q${cx + d * (w - 1)} ${chin - 12} ${cx + d * 14} ${chin - 3} L${cx + d * 12} ${chin - 9} Q${cx + d * (w - 7)} ${chin - 16} ${cx + d * (w - 5)} ${olhoY + 6} Z" fill="${c}" opacity=".6"/>`).join("") +
        bigode(3, 0.85) + `<ellipse cx="${cx - 3}" cy="${chin - 3}" rx="4" ry="2.6" fill="${c}" opacity=".45"/><ellipse cx="${cx + 4}" cy="${chin - 1}" rx="2.6" ry="2" fill="${c}" opacity=".4"/>`;
    case "fechada":
      return `<path d="M${cx - w} ${olhoY + 2} Q${cx - w} ${chin + 2} ${cx} ${chin + 5} Q${cx + w} ${chin + 2} ${cx + w} ${olhoY + 2} Q${cx + w - 6} ${olhoY + 24} ${cx + 12} ${olhoY + 22} Q${cx} ${olhoY + 18} ${cx - 12} ${olhoY + 22} Q${cx - w + 6} ${olhoY + 24} ${cx - w} ${olhoY + 2} Z" fill="${c}"/>${boca}`;
  }
  // Barbão: comprido, passa do queixo.
  return `<path d="M${cx - w - 1} ${olhoY + 2} Q${cx - w - 2} ${chin + 18} ${cx} ${chin + 30} Q${cx + w + 2} ${chin + 18} ${cx + w + 1} ${olhoY + 2} Q${cx + w - 6} ${olhoY + 24} ${cx + 12} ${olhoY + 22} Q${cx} ${olhoY + 18} ${cx - 12} ${olhoY + 22} Q${cx - w + 6} ${olhoY + 24} ${cx - w} ${olhoY + 2} Z" fill="${c}"/><path d="M${cx - 8} ${olhoY + 27} Q${cx} ${olhoY + 31} ${cx + 8} ${olhoY + 27}" stroke="#6b2d22" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
}

function oculos(a: A, g: Geo): string {
  if (a.oculos === "nenhum") return "";
  const { cx, olhoY } = g;
  const lente = a.oculos === "sol" ? "#1a1a22" : "rgba(255,255,255,.12)";
  const aro = a.oculos === "sol" ? "#111" : "#3a2a1f";
  const um = (x: number) => a.oculos === "redondo" ? `<circle cx="${x}" cy="${olhoY}" r="8" fill="${lente}" stroke="${aro}" stroke-width="2"/>` : `<rect x="${x - 9}" y="${olhoY - 6.5}" width="18" height="13" rx="3" fill="${lente}" stroke="${aro}" stroke-width="2"/>`;
  return `${um(cx - 14)}${um(cx + 14)}<path d="M${cx - 6} ${olhoY - 1} Q${cx} ${olhoY - 4} ${cx + 6} ${olhoY - 1}" stroke="${aro}" stroke-width="2" fill="none"/>`;
}

function chapeu(a: A, g: Geo, roupa: Roupa): string {
  const { w, top, cx, chin } = g;
  switch (a.chapeu) {
    case "bone":
      return `<path d="M${cx - w - 3} ${top + 14} Q${cx - w - 2} ${top - 16} ${cx} ${top - 16} Q${cx + w + 2} ${top - 16} ${cx + w + 3} ${top + 14} Z" fill="#b3412e"/><path d="M${cx - w - 4} ${top + 13} Q${cx} ${top + 4} ${cx + w + 26} ${top + 15} Q${cx + w + 20} ${top + 21} ${cx + w + 2} ${top + 18} Q${cx} ${top + 12} ${cx - w - 4} ${top + 17} Z" fill="#8e3022"/><circle cx="${cx}" cy="${top - 15}" r="2.5" fill="#8e3022"/>`;
    case "turbante":
      return `<path d="M${cx - w - 6} ${top + 16} Q${cx - w - 8} ${top - 20} ${cx} ${top - 22} Q${cx + w + 8} ${top - 20} ${cx + w + 6} ${top + 16} Q${cx} ${top + 6} ${cx - w - 6} ${top + 16} Z" fill="#e8dcc0"/><path d="M${cx - w - 4} ${top + 4} Q${cx} ${top - 12} ${cx + w + 4} ${top + 2} M${cx - w} ${top - 8} Q${cx + 4} ${top - 2} ${cx + w + 2} ${top - 12}" stroke="#c9b893" stroke-width="2.5" fill="none"/>`;
    case "veu": {
      const c = roupa.manto && a.roupa === "maria" ? roupa.manto : "#ece3d0";
      return `<path d="M${cx - w - 8} ${chin + 30} Q${cx - w - 14} ${top - 22} ${cx} ${top - 20} Q${cx + w + 14} ${top - 22} ${cx + w + 8} ${chin + 30} L${cx + w - 1} ${chin + 30} Q${cx + w + 2} ${top + 4} ${cx} ${top + 2} Q${cx - w - 2} ${top + 4} ${cx - w + 1} ${chin + 30} Z" fill="${c}"/><path d="M${cx - w - 2} ${top + 10} Q${cx} ${top - 4} ${cx + w + 2} ${top + 10}" stroke="${escurecer(c, 0.85)}" stroke-width="2" fill="none"/>`;
    }
    case "capuz":
      return `<path d="M${cx - w - 10} ${chin + 30} Q${cx - w - 16} ${top - 26} ${cx} ${top - 24} Q${cx + w + 16} ${top - 26} ${cx + w + 10} ${chin + 30} L${cx + w + 1} ${chin + 30} Q${cx + w + 4} ${top + 2} ${cx} ${top} Q${cx - w - 4} ${top + 2} ${cx - w - 1} ${chin + 30} Z" fill="#6e4b2e"/><path d="M${cx - w - 3} ${top + 20} Q${cx} ${top - 6} ${cx + w + 3} ${top + 20}" stroke="#4f341f" stroke-width="2.5" fill="none"/>`;
    case "louros":
      return Array.from({ length: 11 }, (_, i) => { const t = i / 10; const x = cx - w - 2 + t * (2 * w + 4); const y = top + 2 - Math.sin(Math.PI * t) * 10; const rot = -60 + t * 120; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3.2" ry="7" fill="${i % 2 ? "#5f8f3a" : "#7aa84d"}" transform="rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }).join("");
    default: return "";
  }
}

function corpo(a: A, g: Geo, r: Roupa): string {
  // A roupa se adapta: ombros mais estreitos no jovem, um pouco caídos no idoso; gola segue a largura do rosto.
  const esc = (a.idade === "jovem" ? 0.9 : 1) * (a.sexo === "f" ? 0.93 : 1);
  const caida = a.idade === "idoso" ? 4 : 0;
  const cx = 100, y0 = 158 + caida;
  const L = (x: number) => (cx + (x - cx) * esc).toFixed(1);
  const pescoco = g.w * 0.5;
  const pele = PELES[a.pele];
  let s = `<rect x="${cx - pescoco}" y="${g.chin - 12}" width="${pescoco * 2}" height="${y0 - g.chin + 16}" rx="8" fill="${escurecer(pele, 0.88)}"/>`;
  const tronco = `M${L(22)} 200 Q${L(26)} ${y0 + 4} ${L(70)} ${y0 - 4} L${L(130)} ${y0 - 4} Q${L(174)} ${y0 + 4} ${L(178)} 200 Z`;
  s += `<path d="${tronco}" fill="${r.base}"/>`;
  // gola em V
  s += `<path d="M${cx - pescoco - 4} ${y0 - 4} L${cx} ${y0 + 16} L${cx + pescoco + 4} ${y0 - 4}" fill="${escurecer(pele, 0.88)}" stroke="${r.detalhe}" stroke-width="3" stroke-linejoin="round"/>`;
  if (r.listras) s += [-1, 1].map((d) => `<path d="M${cx + d * 26} ${y0 - 2} L${cx + d * 30} 200" stroke="${r.listras}" stroke-width="5"/><path d="M${cx + d * 36} ${y0 - 1} L${cx + d * 42} 200" stroke="${r.listras}" stroke-width="2.5"/>`).join("");
  if (r.rede) s += `<path d="M${L(120)} ${y0 + 8} l22 30 M${L(132)} ${y0 + 6} l18 26 M${L(118)} ${y0 + 22} l34 -6 M${L(122)} ${y0 + 34} l30 -6" stroke="${r.detalhe}" stroke-width="1.4" opacity=".8"/>`;
  if (r.faixa && !r.peitoral) s += `<path d="M${L(60)} ${y0 + 2} L${L(146)} 200 L${L(160)} 200 L${L(72)} ${y0 - 2} Z" fill="${r.faixa}"/>`;
  if (r.manto) {
    s += `<path d="M${L(22)} 200 Q${L(24)} ${y0 + 2} ${L(68)} ${y0 - 6} Q${L(84)} ${y0 + 10} ${L(92)} 200 Z" fill="${r.manto}"/>`;
    s += `<path d="M${L(178)} 200 Q${L(176)} ${y0 + 2} ${L(132)} ${y0 - 6} Q${L(122)} ${y0 + 6} ${L(140)} 200 Z" fill="${escurecer(r.manto, 0.9)}"/>`;
    if (r.dourado) s += `<path d="M${L(68)} ${y0 - 6} Q${L(84)} ${y0 + 10} ${L(92)} 200 M${L(132)} ${y0 - 6} Q${L(122)} ${y0 + 6} ${L(140)} 200" stroke="${r.dourado}" stroke-width="2.5" fill="none"/>`;
  }
  if (r.peitoral) {
    s += `<rect x="${cx - 17}" y="${y0 + 14}" width="34" height="26" rx="3" fill="${r.dourado}"/>`;
    const pedras = ["#c0392b", "#27ae60", "#2980b9", "#8e44ad", "#d35400", "#16a085", "#f1c40f", "#2c3e50", "#e84393", "#00b894", "#0984e3", "#6c5ce7"];
    pedras.forEach((p, i) => { s += `<rect x="${cx - 14 + (i % 3) * 10}" y="${y0 + 16 + Math.floor(i / 3) * 6}" width="7" height="4.5" rx="1" fill="${p}"/>`; });
  }
  if (r.brilho) s += `<path d="M${cx - 30} ${y0 + 24} l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 Z" fill="${r.dourado}" opacity=".9"/><path d="M${cx + 34} ${y0 + 34} l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 Z" fill="${r.dourado}" opacity=".8"/>`;
  return s;
}

/** Escolhas completas e válidas (peça desconhecida volta ao padrão). */
export function normalizarAvatar(escolhas: Partial<Record<string, unknown>> | null | undefined): Escolhas {
  const e = escolhas ?? {};
  const sexo: Sexo = e.sexo === "f" ? "f" : "m";
  const base = PADRAO_SEXO[sexo];
  const pega = (k: keyof Escolhas, lista: Record<string, unknown>) => {
    const v = e[k];
    return typeof v === "string" && Object.prototype.hasOwnProperty.call(lista, v) && permitido(sexo, k, v) ? v : (base[k] as string);
  };
  return {
    sexo, rosto: pega("rosto", ROSTOS), pele: pega("pele", PELES), idade: pega("idade", IDADES), cabelo: pega("cabelo", CABELOS),
    corCabelo: pega("corCabelo", CABELOS_COR), sobrancelha: pega("sobrancelha", SOBRANCELHAS), barba: pega("barba", BARBAS),
    chapeu: pega("chapeu", CHAPEUS), oculos: pega("oculos", OCULOS), roupa: pega("roupa", ROUPAS), fundo: e.fundo === false ? false : true,
  };
}

/** SVG completo do avatar. `escolhas` = peças (ver PADRAO); `t` = tamanho em px. */
export function avatarSVG(escolhas: Partial<Escolhas> = {}, t = 160): string {
  const a = normalizarAvatar(escolhas);
  const g = geo(a);
  const r = ROUPAS[a.roupa] ?? ROUPAS.linho;
  const rar = RARIDADE[r.raridade];
  const pele = PELES[a.pele] ?? PELES.media;
  const cor = corDoCabelo(a);
  // id estável (o mesmo avatar gera o mesmo SVG no servidor e no cliente).
  const id = Array.from(JSON.stringify(a)).reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7).toString(36);
  const fundo = a.fundo ? `<defs><radialGradient id="f${id}" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="${escurecer(rar.cor, 0.55)}"/><stop offset="1" stop-color="${rar.fundo}"/></radialGradient><clipPath id="c${id}"><circle cx="100" cy="100" r="98"/></clipPath></defs><circle cx="100" cy="100" r="98" fill="url(#f${id})"/>` : `<defs><clipPath id="c${id}"><rect width="200" height="200"/></clipPath></defs>`;
  const borda = a.fundo ? `<circle cx="100" cy="100" r="96.5" fill="none" stroke="${rar.cor}" stroke-width="3"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${t}" height="${t}">${fundo}<g clip-path="url(#c${id})">` +
    cabeloTras(a, g, cor) +
    corpo(a, g, r) +
    (a.chapeu === "veu" || a.chapeu === "capuz" ? chapeu(a, g, r).split("<path").slice(0, 2).join("<path") : "") +
    `<ellipse cx="${100 - g.w + 1}" cy="${g.olhoY + 3}" rx="5" ry="8" fill="${escurecer(pele, 0.92)}"/><ellipse cx="${100 + g.w - 1}" cy="${g.olhoY + 3}" rx="5" ry="8" fill="${escurecer(pele, 0.92)}"/>` +
    `<path d="${rostoPath(a, g)}" fill="${pele}"/>` +
    olhos(a, g) + sobrancelhas(a, g, cor) + narizBoca(a, g) + barba(a, g, cor) + cabeloFrente(a, g, cor) + oculos(a, g) +
    (a.chapeu === "veu" || a.chapeu === "capuz" ? "" : chapeu(a, g, r)) +
    `</g>${borda}</svg>`;
}
