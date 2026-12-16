"use client";

// Caixa-preta do Chama Acesa: todo erro que acontece no celular vai para /api/chama-erro (tabela chama_erros).
// Sem isso o erro morre no aparelho da pessoa e a gente só fica sabendo pela "tela branca".

const VERSAO = process.env.CHAMA_VERSAO || "dev";
let enviados = 0;
const recentes = new Map<string, number>();

/** Tela atual do app (o ChamaApp atualiza): entra no registro para saber em que função quebrou. */
export function telaAtual(): string {
  return (globalThis as { __chamaTela?: string }).__chamaTela || "";
}

function plataforma(): string {
  try {
    return window.localStorage.getItem("chama-plataforma") || "web";
  } catch {
    return "web";
  }
}

function token(): string {
  try {
    const raw = window.localStorage.getItem("gp_session");
    return raw ? (JSON.parse(raw) as { accessToken?: string }).accessToken || "" : "";
  } catch {
    return "";
  }
}

export function reportarErro(erro: unknown, extra: { origem: string; recuperou?: boolean; pilhaExtra?: string } = { origem: "tela" }) {
  if (typeof window === "undefined") return;
  const e = erro instanceof Error ? erro : new Error(typeof erro === "string" ? erro : JSON.stringify(erro ?? "erro"));
  const mensagem = `[${extra.origem}] ${e.name}: ${e.message}`.slice(0, 500);
  // O mesmo erro em sequência conta uma vez a cada 30 s; no máximo 25 envios por abertura do app.
  const agora = Date.now();
  if ((recentes.get(mensagem) || 0) > agora - 30_000 || enviados >= 25) return;
  recentes.set(mensagem, agora);
  enviados += 1;
  const corpo = JSON.stringify({
    mensagem,
    pilha: `${e.stack || ""}${extra.pilhaExtra ? `\n--- componentes ---${extra.pilhaExtra}` : ""}`.slice(0, 4000),
    tela: telaAtual(),
    plataforma: plataforma(),
    url: window.location.pathname + window.location.search,
    aparelho: navigator.userAgent.slice(0, 300),
    versao: VERSAO,
    recuperou: Boolean(extra.recuperou),
  });
  const t = token();
  void fetch("/api/chama-erro", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    body: corpo,
  }).catch(() => undefined);
}

/** Erros soltos (fora da tela: promessas sem tratamento, scripts): só registra, não mexe na tela. */
export function escutarErrosGlobais(): () => void {
  const aoErro = (ev: ErrorEvent) => {
    // Erro de carregar arquivo do site (versão antiga depois de publicar): registra para sabermos.
    reportarErro(ev.error || ev.message, { origem: "janela" });
  };
  const aoRejeitar = (ev: PromiseRejectionEvent) => reportarErro(ev.reason, { origem: "promessa" });
  window.addEventListener("error", aoErro);
  window.addEventListener("unhandledrejection", aoRejeitar);
  return () => {
    window.removeEventListener("error", aoErro);
    window.removeEventListener("unhandledrejection", aoRejeitar);
  };
}

export const VERSAO_DO_APP = VERSAO;
