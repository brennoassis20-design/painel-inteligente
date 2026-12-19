// Devocional juntos (estilo "fazer com um amigo" do Duolingo). Regras PURAS: sem banco e sem tela.
// Um convite por par e por dia. Cada um faz o devocional no seu horário; os dois concluindo o dia na MESMA data (SP)
// = par completo: os dois ganham um baú ("juntos:<id>") e quem terminou antes recebe um aviso.

/** Quantos amigos a pessoa pode chamar por dia (evita virar spam de aviso). */
export const MAX_CONVITES_DIA = 3;
/** "Lembrar" o amigo: no máximo 1 aviso a cada 3 h por convite. */
export const INTERVALO_LEMBRAR_MS = 3 * 60 * 60 * 1000;
/** Baú do par completo ainda é entregue a quem não abriu o app no dia (até 3 dias depois). */
export const DIAS_PARA_ENTREGAR_BAU = 3;

export interface ConviteJuntos {
  id: string;
  de: string;
  para: string;
  /** Data do devocional (AAAA-MM-DD, SP). */
  dia: string;
  lembrado_em: string | null;
  completo_em: string | null;
}

/** Como o cartão mostra um par de hoje. */
export interface ParJuntos {
  id: string;
  com: { codigo: string; nome: string; foto: string | null };
  /** Fui eu quem chamou. */
  euChamei: boolean;
  euFiz: boolean;
  outroFez: boolean;
  /** Os dois concluíram (o baú já foi para os dois). */
  completo: boolean;
  /** Pode tocar em "Lembrar" agora. */
  podeLembrar: boolean;
}

export interface PainelJuntos {
  hoje: string;
  pares: ParJuntos[];
  /** Convites que ainda posso mandar hoje. */
  restantes: number;
}

export type MotivoJuntos = "si-mesmo" | "nao-amigo" | "ja-chamou" | "limite";

/** Pode chamar `outro` hoje? Só amigos (os dois se seguem), sem repetir o par no mesmo dia, até MAX_CONVITES_DIA por dia. */
export function podeChamar(eu: string, outro: string, ehAmigo: boolean, convitesDeHoje: readonly Pick<ConviteJuntos, "de" | "para">[]): { ok: true } | { ok: false; motivo: MotivoJuntos } {
  if (eu === outro) return { ok: false, motivo: "si-mesmo" };
  if (!ehAmigo) return { ok: false, motivo: "nao-amigo" };
  if (convitesDeHoje.some((c) => (c.de === eu && c.para === outro) || (c.de === outro && c.para === eu))) return { ok: false, motivo: "ja-chamou" };
  if (convitesDeHoje.filter((c) => c.de === eu).length >= MAX_CONVITES_DIA) return { ok: false, motivo: "limite" };
  return { ok: true };
}

export const TEXTO_MOTIVO: Record<MotivoJuntos, string> = {
  "si-mesmo": "Escolha um amigo.",
  "nao-amigo": "Só dá para chamar quem já é seu amigo.",
  "ja-chamou": "Vocês já estão juntos no devocional de hoje.",
  limite: `Você já chamou ${MAX_CONVITES_DIA} amigos hoje. Amanhã tem mais.`,
};

/** Pode mandar "Lembrar"? Só se o outro ainda não fez e o último lembrete tem 3 h ou mais. */
export function podeLembrar(outroFez: boolean, lembradoEm: string | null, agora: number): boolean {
  if (outroFez) return false;
  return !lembradoEm || agora - Date.parse(lembradoEm) >= INTERVALO_LEMBRAR_MS;
}

/** Id do baú do par (idempotente: o mesmo par nunca paga duas vezes). */
export const idBauJuntos = (conviteId: string) => `juntos:${conviteId}`;

/** Diferença em dias entre duas datas AAAA-MM-DD. */
function diffDias(a: string, b: string): number {
  const u = (d: string) => { const [x, m, y] = d.split("-").map(Number); return Date.UTC(x, m - 1, y); };
  return Math.round((u(b) - u(a)) / 86_400_000);
}

/** Pares completos cujo baú ainda deve ser entregue (até DIAS_PARA_ENTREGAR_BAU dias depois do dia). */
export function paresParaEntregar(convites: readonly ConviteJuntos[], hoje: string): ConviteJuntos[] {
  return convites.filter((c) => c.completo_em && diffDias(c.dia, hoje) >= 0 && diffDias(c.dia, hoje) <= DIAS_PARA_ENTREGAR_BAU);
}

// ---------------------------------------------------------------- textos dos avisos

export function textoConvite(nome: string): { titulo: string; corpo: string } {
  return { titulo: `${nome} te chamou para o devocional 🔥`, corpo: "Façam o devocional de hoje juntos. Os dois concluindo, cada um ganha um baú." };
}

export function textoLembrar(nome: string): { titulo: string; corpo: string } {
  return { titulo: `${nome} está te esperando 🙏`, corpo: "Falta só você no devocional juntos de hoje." };
}

export function textoCompleto(nome: string): { titulo: string; corpo: string } {
  return { titulo: `Você e ${nome} oraram juntos hoje 🔥🔥`, corpo: "O devocional juntos foi concluído. Um baú está te esperando." };
}

// ---------------------------------------------------------------- armazém (tela)

export interface ArmazemJuntos {
  painel(): Promise<PainelJuntos>;
  chamar(codigo: string): Promise<PainelJuntos>;
  lembrar(id: string): Promise<PainelJuntos>;
}

export type ChamadaJuntos = <T = unknown>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;

export function criarJuntosRemoto(chamar: ChamadaJuntos): ArmazemJuntos {
  return {
    painel: () => chamar<PainelJuntos>("/api/membros/chama-juntos"),
    chamar: (codigo) => chamar<PainelJuntos>("/api/membros/chama-juntos", { body: { acao: "chamar", codigo } }),
    lembrar: (id) => chamar<PainelJuntos>("/api/membros/chama-juntos", { body: { acao: "lembrar", id } }),
  };
}
