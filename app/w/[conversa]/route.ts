import { OFERTA, rastreado } from "@/app/metodo-genio/oferta";

// Link do checkout que a IA do Gênio manda no WhatsApp (GDM Chat, caixa "WhatsApp Gênio e Kit"):
//   genio.brennolimaoficial.com/w/{{anuncio}}
// O GDM Chat troca {{anuncio}} pelo id do anúncio de onde a conversa veio (clique para WhatsApp) ou por "organico".
// Com id de anúncio, busca na Meta os nomes da campanha, do conjunto e do anúncio e manda para o checkout
// com as UTMs no mesmo padrão dos anúncios (utm_term = conjunto).
// 09/12/2026: antes recebia o número da conversa do Chatwoot (desativado); número curto (até 10 dígitos) cai no "orgânico".
// Qualquer falha cai no checkout com a origem "whatsapp": a venda nunca trava.

type Origem = {
  campanha: string;
  campanhaId: string;
  conjunto: string;
  anuncio: string;
};

const TEMPO_LIMITE = 2500;
const ID_ANUNCIO = /^\d{11,25}$/; // ids de anúncio da Meta têm 15 a 20 dígitos; o Chatwoot usava até 10

async function buscarJson(url: string) {
  const resposta = await fetch(url, { signal: AbortSignal.timeout(TEMPO_LIMITE), cache: "no-store" });
  if (!resposta.ok) throw new Error(`${resposta.status} em ${new URL(url).pathname}`);
  return resposta.json();
}

async function origemDoAnuncio(anuncioId: string): Promise<Origem | null> {
  const token = process.env.META_ADS_TOKEN;
  if (!token || !ID_ANUNCIO.test(anuncioId)) return null;

  const campos = "name,adset{name},campaign{id,name}";
  const dados = await buscarJson(
    `https://graph.facebook.com/v23.0/${anuncioId}?fields=${encodeURIComponent(campos)}&access_token=${token}`,
  );
  if (!dados?.campaign?.name) return null;
  return {
    campanha: dados.campaign.name,
    campanhaId: dados.campaign.id,
    conjunto: dados.adset?.name || "",
    anuncio: dados.name || anuncioId,
  };
}

function destinoOrganico() {
  return rastreado(OFERTA.checkout, "whatsapp", "direto", "metodo-genio", "checkout-whatsapp", { src: "whatsapp", sck: "wa" });
}

export async function GET(_request: Request, { params }: { params: Promise<{ conversa: string }> }) {
  const { conversa } = await params;
  const anuncioId = ID_ANUNCIO.test(conversa) ? conversa : "";
  let destino = destinoOrganico();

  if (anuncioId) {
    const sck = `wa-ad-${anuncioId}`;
    const origem = await origemDoAnuncio(anuncioId).catch((erro) => {
      console.error("[w] anúncio", anuncioId, erro instanceof Error ? erro.message : erro);
      return null;
    });
    destino = origem
      ? rastreado(OFERTA.checkout, "facebook", "whatsapp", origem.campanha, origem.anuncio, {
          utm_term: origem.conjunto,
          utm_id: origem.campanhaId,
          src: "whatsapp",
          sck,
        })
      : // Veio de anúncio, mas a Meta não respondeu: guarda o id do anúncio para cruzar depois.
        rastreado(OFERTA.checkout, "facebook", "whatsapp", "metodo-genio", anuncioId, { src: "whatsapp", sck });
  }

  return new Response(null, {
    status: 302,
    headers: { Location: destino, "Cache-Control": "no-store" },
  });
}
