import { getArea } from "@/lib/membros";
import { areaDoChama } from "@/lib/chama-acesa/acesso-regra";
import { linkSairValido, sairDosEmails } from "@/lib/chama-acesa/volta-servidor";

export const dynamic = "force-dynamic";

// Saída dos e-mails de volta do Chama Acesa. GET só mostra a confirmação (antivírus de e-mail abre links sozinho);
// POST tira da lista: pelo botão da página ou pelo "cancelar inscrição" do Gmail (List-Unsubscribe-Post).
function pagina(titulo: string, texto: string, botao: boolean, status = 200) {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${titulo}</title></head>
<body style="margin:0;background:#fff6ec;font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:#3a1d0c;"><main style="max-width:420px;margin:12vh auto 0;padding:32px 24px;text-align:center;">
<h1 style="font-size:24px;line-height:1.3;margin:0 0 12px;">${titulo}</h1><p style="font-size:16px;line-height:1.6;color:#5a4030;margin:0 0 24px;">${texto}</p>
${botao ? `<form method="post"><button type="submit" style="font:inherit;font-weight:700;color:#fff;background:#c2410c;border:0;border-radius:14px;padding:15px 26px;cursor:pointer;">Não quero mais receber</button></form>` : ""}</main></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

const INVALIDO = () => pagina("Este link não vale mais", "Abra o link pelo e-mail mais recente que você recebeu.", false, 400);

function pessoa(request: Request): string | null {
  const p = new URL(request.url).searchParams;
  const u = p.get("u") ?? "";
  return linkSairValido(u, p.get("t") ?? "") ? u : null;
}

export async function GET(request: Request) {
  if (!pessoa(request)) return INVALIDO();
  return pagina("Parar de receber estes e-mails?", "Você deixa de receber os convites para voltar ao Chama Acesa. A sua conta e os seus dias continuam guardados.", true);
}

export async function POST(request: Request) {
  const u = pessoa(request);
  if (!u) return INVALIDO();
  try {
    await sairDosEmails((await getArea(areaDoChama())).id, u);
    return pagina("Pronto, você saiu da lista", "Não vamos mais mandar estes e-mails. Quando quiser voltar, o Chama Acesa continua aqui.", false);
  } catch (e) {
    console.error("chama-sair-emails", e instanceof Error ? e.message.slice(0, 200) : e);
    return pagina("Não deu certo agora", "Tente de novo em alguns minutos.", true, 500);
  }
}
