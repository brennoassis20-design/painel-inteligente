// Limite de tentativas do login por senha (09/12/2026).
// O login passa pelo servidor do painel antes da Supabase, então o limite por IP da Supabase vê o IP da Vercel,
// não o de quem tenta. Aqui contamos as senhas erradas por e-mail e por IP (guardadas em mp_events).
import { createHmac } from "node:crypto";

export const LOGIN_MAX_EMAIL = 5; // senhas erradas no mesmo e-mail
export const LOGIN_MAX_IP = 30; // senhas erradas vindas do mesmo IP
export const LOGIN_JANELA_MS = 15 * 60 * 1000; // em 15 minutos
export const LOGIN_FALHA_KIND = "login_falha";
export const LOGIN_MSG_LIMITE = "Muitas tentativas. Tente de novo em 15 minutos.";

// IP de quem chamou (na Vercel o primeiro endereço do x-forwarded-for é o do visitante).
export function ipDoPedido(request: Request) {
  const xff = request.headers.get("x-forwarded-for") || "";
  return (xff.split(",")[0].trim() || request.headers.get("x-real-ip") || "").slice(0, 64);
}

// O IP não fica gravado legível.
export function hashDoIp(ip: string, chave: string) {
  if (!ip || !chave) return "";
  return createHmac("sha256", "login-ip-v1:" + chave).update(ip).digest("hex").slice(0, 32);
}

export type LoginLimiteDeps = {
  falhasPorEmail: (email: string, desde: string) => Promise<number>;
  falhasPorIp: (ipHash: string, desde: string) => Promise<number>;
};

// true = pode tentar. Erro ao contar deixa passar (não trancar todo mundo fora por falha do limite).
export async function podeTentarLogin(deps: LoginLimiteDeps, email: string, ipHash: string, agora = Date.now()) {
  const desde = new Date(agora - LOGIN_JANELA_MS).toISOString();
  try {
    if ((await deps.falhasPorEmail(email, desde)) >= LOGIN_MAX_EMAIL) return false;
    if (ipHash && (await deps.falhasPorIp(ipHash, desde)) >= LOGIN_MAX_IP) return false;
  } catch {
    return true;
  }
  return true;
}
