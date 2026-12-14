// Imagem vertical (1080x1920) do versículo para Stories/WhatsApp, desenhada num canvas (só no navegador).
import { CHAMADA_COMPARTILHAR, fonteDoCartao, linkCurto, quebrarLinhas } from "@/lib/chama-acesa/biblia-compartilhar";

export const LARGURA_CARTAO = 1080;
export const ALTURA_CARTAO = 1920;
const CHAMA = "M12 3c.6 3 4 4.8 4 9.2a4 4 0 0 1-8 0c0-1.8.8-3 1.7-3.9.3 1.4 1 2.2 2.1 2.6-.4-2.6 0-5.4.2-7.9z";

function familia(nome: string, padrao: string): string {
  try {
    const el = document.querySelector(".ch") ?? document.body;
    const v = getComputedStyle(el).getPropertyValue(nome).trim();
    return v ? `${v}, ${padrao}` : padrao;
  } catch {
    return padrao;
  }
}

export interface DadosCartao { corpo: string; referencia: string }

export async function desenharCartao({ corpo, referencia }: DadosCartao): Promise<Blob> {
  const serif = familia("--ch-f-serif", "Newsreader, Georgia, serif");
  const titulo = familia("--ch-f-bric", "'Bricolage Grotesque', system-ui, sans-serif");
  const texto = familia("--ch-f-inter", "Inter, system-ui, sans-serif");
  try {
    await Promise.all([`500 40px ${serif}`, `800 40px ${titulo}`, `600 40px ${texto}`].map((f) => document.fonts.load(f)));
  } catch {
    /* usa a fonte reserva */
  }
  const c = document.createElement("canvas");
  c.width = LARGURA_CARTAO;
  c.height = ALTURA_CARTAO;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Seu navegador não conseguiu montar a imagem.");

  // fundo quente (mesmas cores do app)
  const fundo = ctx.createLinearGradient(0, 0, 0, ALTURA_CARTAO);
  fundo.addColorStop(0, "#FBF7F2");
  fundo.addColorStop(1, "#FDE3D2");
  ctx.fillStyle = fundo;
  ctx.fillRect(0, 0, LARGURA_CARTAO, ALTURA_CARTAO);
  const brilho = ctx.createRadialGradient(LARGURA_CARTAO / 2, 0, 0, LARGURA_CARTAO / 2, 0, 900);
  brilho.addColorStop(0, "rgba(240,106,29,0.18)");
  brilho.addColorStop(1, "rgba(240,106,29,0)");
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, LARGURA_CARTAO, 900);

  const margem = 120;
  const largura = LARGURA_CARTAO - margem * 2;
  const topo = 330;
  const altura = 1060;

  // aspas decorativas
  ctx.fillStyle = "rgba(240,106,29,0.22)";
  ctx.font = `500 300px ${serif}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("“", margem - 10, topo + 40);

  const medirCom = (px: number) => (t: string) => { ctx.font = `500 ${px}px ${serif}`; return ctx.measureText(t).width; };
  const px = fonteDoCartao(corpo, largura, altura, medirCom);
  ctx.font = `500 ${px}px ${serif}`;
  let linhas = quebrarLinhas(corpo, largura, (t) => ctx.measureText(t).width);
  const alturaLinha = px * 1.45;
  const maxLinhas = Math.max(1, Math.floor(altura / alturaLinha));
  if (linhas.length > maxLinhas) {
    linhas = linhas.slice(0, maxLinhas);
    linhas[maxLinhas - 1] = `${linhas[maxLinhas - 1].replace(/[\s.,;:]+$/, "")}…`;
  }
  const blocoAltura = linhas.length * alturaLinha;
  let y = topo + 120 + Math.max(0, (altura - 120 - blocoAltura) / 2) + px;
  ctx.fillStyle = "#1B1712";
  ctx.textAlign = "left";
  for (const l of linhas) {
    ctx.fillText(l, margem, y);
    y += alturaLinha;
  }

  // referência
  y += 30;
  ctx.fillStyle = "#F06A1D";
  ctx.fillRect(margem, y - 10, 90, 6);
  ctx.fillStyle = "#8A3208";
  ctx.font = `800 54px ${titulo}`;
  ctx.fillText(referencia, margem, y + 70);

  // rodapé
  const base = ALTURA_CARTAO - 190;
  ctx.fillStyle = "rgba(27,23,18,0.12)";
  ctx.fillRect(margem, base - 70, largura, 2);
  ctx.save();
  ctx.translate(margem, base - 28);
  ctx.scale(3.4, 3.4);
  ctx.fillStyle = "#F06A1D";
  ctx.fill(new Path2D(CHAMA));
  ctx.restore();
  ctx.fillStyle = "#4A3F35";
  ctx.font = `600 34px ${texto}`;
  ctx.fillText(`${CHAMADA_COMPARTILHAR.replace(" Chama Acesa", "")}`, margem + 100, base - 10);
  ctx.fillStyle = "#1B1712";
  ctx.font = `800 52px ${titulo}`;
  ctx.fillText("Chama Acesa", margem + 100, base + 46);
  ctx.fillStyle = "#6B6258";
  ctx.font = `500 30px ${texto}`;
  ctx.fillText(linkCurto(null), margem + 100, base + 96);

  return await new Promise<Blob>((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Error("Não deu para gerar a imagem."))), "image/png"));
}
