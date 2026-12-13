// Plataforma do Chama Acesa: "web" (navegador/PWA, inclusive iPhone) ou "android" (app da Google Play, um TWA).
// Web = modelo antigo (3 dias grátis + paywall Eduzz). Android = núcleo grátis para sempre + Premium pelo Google Play.
// O TWA abre em /chama-acesa/?app=android (start_url) e o referrer vem como android-app://<pacote>; gravamos a plataforma
// (localStorage + cookie) porque o TWA nem sempre repassa o parâmetro nas aberturas seguintes.
// RISCO ACEITO: quem forjar o cookie `chama_plataforma=android` na web ganha o núcleo grátis (sem paywall do dia 4).
export type Plataforma = "web" | "android";
export const PACOTE_ANDROID = "com.prumadigital.chamaacesa";
export const COOKIE_PLATAFORMA = "chama_plataforma";
export const CHAVE_PLATAFORMA = "chama-plataforma";
const UM_ANO_E_MEIO = 60 * 60 * 24 * 545;

export const ehPlataforma = (v: unknown): v is Plataforma => v === "web" || v === "android";
export const normalizarPlataforma = (v: unknown): Plataforma => (v === "android" ? "android" : "web");

/** Regra pura: android se a URL traz app=android, se o referrer é o pacote do app, ou se já ficou gravado. */
export function detectarPlataforma(o: { search?: string | null; referrer?: string | null; gravada?: string | null }): Plataforma {
  const busca = new URLSearchParams(String(o.search ?? "").replace(/^\?/, ""));
  if ((busca.get("app") || "").toLowerCase() === "android") return "android";
  if (String(o.referrer ?? "").toLowerCase().startsWith(`android-app://${PACOTE_ANDROID}`)) return "android";
  if (o.gravada === "android") return "android";
  return "web";
}

/** Lê `chama_plataforma` de um cabeçalho Cookie. */
export function plataformaDoCookie(cabecalho: string | null | undefined): Plataforma {
  for (const parte of String(cabecalho ?? "").split(";")) {
    const [nome, ...resto] = parte.trim().split("=");
    if (nome === COOKIE_PLATAFORMA) return normalizarPlataforma(decodeURIComponent(resto.join("=")));
  }
  return "web";
}
export const plataformaDoRequest = (request: { headers: { get(nome: string): string | null } }): Plataforma => plataformaDoCookie(request.headers.get("cookie"));

/** Texto do cookie a gravar (longa duração, SameSite=Lax). */
export const cookieDePlataforma = (p: Plataforma, seguro = true): string => `${COOKIE_PLATAFORMA}=${p}; Max-Age=${UM_ANO_E_MEIO}; Path=/; SameSite=Lax${seguro ? "; Secure" : ""}`;

/** No navegador: detecta e, sendo android, grava localStorage + cookie. Sem janela devolve "web". */
export function detectarNoNavegador(): Plataforma {
  if (typeof window === "undefined") return "web";
  let gravada: string | null = null;
  try { gravada = window.localStorage.getItem(CHAVE_PLATAFORMA); } catch { /* segue */ }
  const p = detectarPlataforma({ search: window.location.search, referrer: document.referrer, gravada });
  if (p === "android") {
    try { window.localStorage.setItem(CHAVE_PLATAFORMA, "android"); } catch { /* segue */ }
    try { document.cookie = cookieDePlataforma("android", window.location.protocol === "https:"); } catch { /* segue */ }
  }
  return p;
}
