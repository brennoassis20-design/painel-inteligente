// E-mails de volta do Chama Acesa: leitura, envio (Brevo) e link de saída. A regra e os textos ficam em volta.ts.
import { createHmac, timingSafeEqual } from "node:crypto";
import { supabaseRest } from "@/lib/panel-server";
import { areaUrl, type Area } from "@/lib/membros";
import { authAccountsByEmail } from "@/lib/membros-lembrete";
import { tagPlainLink } from "@/lib/membros-utm";
import { suspiciousEmail } from "@/lib/membros-lembrete-regra";
import { dataSP } from "./regras.ts";
import { nomeCurto } from "./lembretes.ts";
import { temNomeUtil } from "./conta.ts";
import { EMAILS_VOLTA, HORA_VOLTA, KIND_ENVIO, KIND_LIGADA, KIND_SAIU, LIMITE_POR_DIA, montarEmailVolta, proximoEmailVolta, type EmailVolta, type EnvioVolta, type Trilha } from "./volta.ts";

const KIND_TESTE = "chama_volta_teste";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ------------------------------------------------------------------ link de saída (assinado: ninguém tira outra pessoa da lista)

function assinatura(userId: string): string {
  const segredo = (process.env.CRON_SECRET || process.env.CHAMA_CRON_SECRET || "").trim();
  if (!segredo) throw new Error("Falta o segredo do link de saída.");
  return createHmac("sha256", `chama-volta-sair-v1:${segredo}`).update(userId.toLowerCase()).digest("hex").slice(0, 40);
}

export function linkSair(area: Pick<Area, "id" | "slug">, userId: string): string {
  return `${new URL(areaUrl(area)).origin}/api/membros/chama-sair-emails?u=${userId}&t=${assinatura(userId)}`;
}

export function linkSairValido(userId: string, token: string): boolean {
  if (!UUID.test(userId)) return false;
  const a = Buffer.from(assinatura(userId)), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function sairDosEmails(areaId: number, userId: string): Promise<void> {
  const ja = await supabaseRest<{ id: string }[]>(`/mp_events?area_id=eq.${areaId}&kind=eq.${KIND_SAIU}&meta->>user=eq.${userId}&select=id&limit=1`);
  if (!ja.length) await gravar(areaId, KIND_SAIU, null, { user: userId });
}

// ------------------------------------------------------------------ envio

async function gravar(areaId: number, kind: string, email: string | null, meta: Record<string, unknown>): Promise<string | null> {
  const r = await supabaseRest<{ id: string }[]>("/mp_events", { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ area_id: areaId, email, kind, meta }) });
  return r[0]?.id ?? null;
}

const apagar = (id: string) => supabaseRest(`/mp_events?id=eq.${id}`, { method: "DELETE" });

/** Lê todas as linhas, de 1000 em 1000 (o banco corta a resposta em 1000). */
async function todas<T>(caminho: string): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < 100; i += 1) {
    const l = await supabaseRest<T[]>(`${caminho}&limit=1000&offset=${i * 1000}`);
    out.push(...l);
    if (l.length < 1000) break;
  }
  return out;
}

interface Destino { userId: string; email: string; nome: string | null; diasFeitos: number }

async function enviar(area: Area, d: Destino, e: EmailVolta, trilha: Trilha, n: number): Promise<void> {
  const key = process.env.BREVO_API_KEY;
  if (!key) throw new Error("Falta BREVO_API_KEY.");
  const sair = linkSair(area, d.userId);
  const link = tagPlainLink(`${areaUrl(area)}/?app=1`, { medium: "aviso-email", campaign: `volta-${trilha}`, content: `email-${n + 1}` });
  const m = montarEmailVolta(e, { nome: d.nome, diasFeitos: d.diasFeitos, link, sair, logo: area.logo_url || `${areaUrl(area)}/icone-512.png` });
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      sender: { name: area.brand_name.slice(0, 60), email: area.email_from || process.env.MEMBROS_EMAIL_DE || "material@brennolimaoficial.com" },
      replyTo: { email: area.email_reply_to || area.email_from || process.env.MEMBROS_EMAIL_RESPOSTA || "contato@brennolimaoficial.com" },
      to: [{ email: d.email }],
      subject: m.titulo,
      htmlContent: m.html,
      textContent: m.texto,
      headers: { "List-Unsubscribe": `<${sair}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      tags: ["chama-volta", `volta-${trilha}-${n + 1}`],
    }),
  });
  if (!r.ok) throw new Error(`Brevo ${r.status}: ${(await r.text()).slice(0, 160)}`);
}

export interface ResumoVolta { ligada: boolean; alvos: number; enviados: number; falhas: number; teste?: number; porEmail?: Record<string, number>; erro?: string }

/** Chamada de hora em hora. Só envia às 9h e com a chave geral ligada (evento KIND_LIGADA). `dry` só conta. */
export async function rodarVolta(area: Area, hora: string, dry: boolean): Promise<ResumoVolta> {
  const out: ResumoVolta = { ligada: false, alvos: 0, enviados: 0, falhas: 0 };
  const chaves = await supabaseRest<{ id: string; kind: string }[]>(`/mp_events?area_id=eq.${area.id}&kind=in.(${KIND_LIGADA},${KIND_TESTE})&select=id,kind`);
  out.ligada = chaves.some((c) => c.kind === KIND_LIGADA);
  const testes = chaves.filter((c) => c.kind === KIND_TESTE);
  if (!dry && testes.length) out.teste = await enviarTeste(area, testes.map((t) => t.id));
  if (hora !== HORA_VOLTA && !dry) return out;
  if (!out.ligada && !dry) return out;

  const hoje = dataSP();
  const [perfis, eventos, contas] = await Promise.all([
    todas<{ user_id: string; nome: string | null; nome_exibicao: string | null; ultimo_acesso: string | null; dias_feitos: number | null }>(`/chama_perfil?area_id=eq.${area.id}&select=user_id,nome,nome_exibicao,ultimo_acesso,dias_feitos&order=user_id`),
    todas<{ kind: string; meta: { user?: string; trilha?: Trilha; dia?: string; acesso?: string } }>(`/mp_events?area_id=eq.${area.id}&kind=in.(${KIND_ENVIO},${KIND_SAIU})&select=kind,meta&order=id`),
    authAccountsByEmail(),
  ]);
  const emailDe = new Map([...contas.entries()].map(([email, u]) => [(u as { id: string }).id, email]));
  const envios = new Map<string, EnvioVolta[]>();
  const sairam = new Set<string>();
  for (const { kind, meta: m } of eventos) {
    if (!m?.user) continue;
    if (kind === KIND_SAIU) sairam.add(m.user);
    else if (m.trilha && m.dia && m.acesso) envios.set(m.user, [...(envios.get(m.user) ?? []), { trilha: m.trilha, dia: m.dia, acesso: m.acesso }]);
  }
  const fila = perfis.flatMap((p) => {
    const email = emailDe.get(p.user_id);
    const x = proximoEmailVolta({ ultimoAcesso: p.ultimo_acesso, envios: envios.get(p.user_id) ?? [], saiu: sairam.has(p.user_id) }, hoje);
    if (!x || !email || suspiciousEmail(email)) return [];
    const nome = [p.nome_exibicao, p.nome].find((v) => temNomeUtil(v)) ?? null;
    return [{ ...x, acesso: p.ultimo_acesso as string, d: { userId: p.user_id, email, nome: nome ? nomeCurto(nome) : null, diasFeitos: p.dias_feitos ?? 0 } }];
  }).slice(0, LIMITE_POR_DIA);
  out.alvos = fila.length;
  if (dry) {
    out.porEmail = {};
    for (const f of fila) out.porEmail[`${f.trilha}-${f.n + 1}`] = (out.porEmail[`${f.trilha}-${f.n + 1}`] ?? 0) + 1;
    return out;
  }
  for (let i = 0; i < fila.length; i += 5) {
    await Promise.all(fila.slice(i, i + 5).map(async (f) => {
      let marca: string | null = null;
      try {
        // Marca antes de enviar: se a rota repetir, ninguém recebe duas vezes.
        marca = await gravar(area.id, KIND_ENVIO, f.d.email, { user: f.d.userId, trilha: f.trilha, n: f.n + 1, dia: hoje, acesso: f.acesso });
        await enviar(area, f.d, EMAILS_VOLTA[f.trilha][f.n], f.trilha, f.n);
        out.enviados += 1;
      } catch (e) {
        out.falhas += 1;
        out.erro = e instanceof Error ? e.message.slice(0, 200) : "erro";
        // Brevo recusou: solta a marca para tentar no próximo dia. Tempo esgotado pode ter saído: a marca fica.
        if (marca && out.erro.startsWith("Brevo ")) await apagar(marca).catch(() => undefined);
      }
    }));
  }
  if (out.falhas) console.error("chama-volta", out.falhas, out.erro);
  return out;
}

/** Teste: um evento KIND_TESTE no banco faz a próxima rodada mandar a série inteira só para o dono da área, uma vez. */
async function enviarTeste(area: Area, ids: string[]): Promise<number> {
  for (const id of ids) await apagar(id);
  if (!area.owner_email) return 0;
  const conta = (await authAccountsByEmail()).get(area.owner_email.toLowerCase()) as { id: string } | undefined;
  if (!conta) return 0;
  const d: Destino = { userId: conta.id, email: area.owner_email, nome: null, diasFeitos: 26 };
  let n = 0;
  for (const trilha of ["recente", "frio"] as const) for (const [i, e] of EMAILS_VOLTA[trilha].entries()) {
    await enviar(area, d, { ...e, titulo: `[Teste ${trilha} ${i + 1}] ${e.titulo}` }, trilha, i);
    n += 1;
  }
  return n;
}
