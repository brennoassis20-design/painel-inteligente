// Contagem e registro das senhas erradas em mp_events (valem entre instâncias do servidor). Ver login-limite.ts.
import { getSupabaseConfig, supabaseRest } from "@/lib/panel-server";
import { LOGIN_FALHA_KIND, LOGIN_MAX_IP, type LoginLimiteDeps, hashDoIp, ipDoPedido } from "@/lib/login-limite";

const enc = encodeURIComponent;

export function ipHashDoPedido(request: Request) {
  return hashDoIp(ipDoPedido(request), getSupabaseConfig().serviceKey);
}

async function contar(filtro: string, desde: string) {
  const rows = await supabaseRest<{ id: string }[]>(
    `/mp_events?kind=eq.${LOGIN_FALHA_KIND}&${filtro}&created_at=gte.${enc(desde)}&select=id&limit=${LOGIN_MAX_IP + 1}`,
  );
  return rows.length;
}

export const loginLimiteDeps: LoginLimiteDeps = {
  falhasPorEmail: (email, desde) => contar(`email=eq.${enc(email)}`, desde),
  falhasPorIp: (ipHash, desde) => contar(`meta->>ip=eq.${enc(ipHash)}`, desde),
};

export async function registrarFalhaLogin(email: string, ipHash: string) {
  await supabaseRest("/mp_events", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ email, kind: LOGIN_FALHA_KIND, meta: ipHash ? { ip: ipHash } : {} }),
  }).catch(() => undefined);
}
