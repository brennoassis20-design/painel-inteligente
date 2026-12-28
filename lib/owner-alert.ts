// Aviso para o DONO do painel (nunca para o aluno) quando a IA não consegue criar um produto.
// Sai por e-mail (Brevo), no máximo 1 a cada 6 horas por tipo de falha. Destino em OWNER_ALERT_EMAIL (só no servidor).
import { storeMarker } from "@/lib/storage";

export const aiFailureKind = (error: unknown) => {
  const text = error instanceof Error ? error.message : String(error);
  if (/more credits|insufficient credits|"code":\s*402/i.test(text)) return "sem-credito" as const;
  if (/chave de ia|"code":\s*401|no auth credentials|user not found/i.test(text)) return "chave" as const;
  return "falha" as const;
};

const messages = {
  "sem-credito": ["Método Gênio: a IA está sem crédito", "A OpenRouter recusou um pedido por falta de crédito. Nenhum aluno consegue criar produto até você recarregar em https://openrouter.ai/settings/credits"],
  chave: ["Método Gênio: a chave da IA não funciona", "A OpenRouter recusou a chave do painel. Nenhum aluno consegue criar produto até a chave ser trocada na Vercel (OPENROUTER_API_KEY)."],
  falha: ["Método Gênio: um produto não foi criado", "A IA falhou em um pedido. Pode ter sido algo passageiro; se este aviso se repetir, veja os registros da Vercel."],
} as const;

export async function alertOwnerAiFailure(error: unknown, now = new Date()) {
  try {
    const to = process.env.OWNER_ALERT_EMAIL?.trim();
    const key = process.env.BREVO_API_KEY;
    if (!to || !key) return false;
    const kind = aiFailureKind(error);
    // O Storage recusa marca repetida: a primeira falha do período avisa, as seguintes não.
    const period = `${now.toISOString().slice(0, 10)}-${Math.floor(now.getUTCHours() / 6)}`;
    if (!(await storeMarker(`banco/avisos/${kind}-${period}`))) return false;
    const [subject, text] = messages[kind];
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "Método Gênio", email: process.env.MEMBROS_EMAIL_DE || "material@brennolimaoficial.com" },
        to: [{ email: to }],
        subject,
        textContent: `${text}\n\nO aluno viu só "não foi possível criar agora" e não perdeu o pedido do mês. Este aviso sai no máximo a cada 6 horas.`,
        tags: ["painel", "aviso-dono"],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.warn("Aviso ao dono não foi enviado.", response.status);
    return response.ok;
  } catch (failure) {
    console.warn("Aviso ao dono não foi enviado.", failure instanceof Error ? failure.message.slice(0, 200) : failure);
    return false;
  }
}
