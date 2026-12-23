// Ofensiva com amigos (22/12): cópia da "Friend Streak" do Duolingo, com tema cristão. Regras PURAS: sem banco e sem tela.
// - Até MAX_OFENSIVAS ofensivas (ativas + convites pendentes) por pessoa; uma por par.
// - Convite → o amigo aceita ou recusa.
// - Conta +1 dia quando OS DOIS fazem o devocional no mesmo dia (data de SP). Passou um dia sem os dois: zera (o recorde fica).
// - Marcos (MARCOS_AMIGOS): ao chegar, os dois ganham talentos (PREMIO_MARCO_AMIGOS), uma vez só por ofensiva.

/** Quantas ofensivas com amigos cada pessoa pode ter ao mesmo tempo (Duolingo: 5). */
export const MAX_OFENSIVAS = 5;
/** "Lembrar" o amigo: no máximo 1 aviso a cada 3 h (o mesmo do Devocional juntos). */
export const INTERVALO_LEMBRAR_MS = 3 * 60 * 60 * 1000;
/** Marcos da ofensiva com amigos (dias seguidos juntos). */
export const MARCOS_AMIGOS = [7, 14, 30, 50, 100, 120, 150, 200, 365] as const;
/** Talentos que CADA UM dos dois ganha ao bater o marco. PROPOSTA (22/12), aguardando o OK do Brenno: mudar só aqui. */
export const PREMIO_MARCO_AMIGOS: Record<number, number> = { 7: 30, 14: 50, 30: 100, 50: 150, 100: 300, 120: 400, 150: 500, 200: 700, 365: 1500 };
/** Quantas chaves de marco já pago a pessoa guarda (idempotência). */
export const TAMANHO_HISTORICO_MARCOS = 200;

export type StatusOfensiva = "pendente" | "ativa" | "recusada" | "encerrada";

/** Linha do banco (chama_ofensiva_amigos). `a` < `b` sempre (um par = uma linha). */
export interface OfensivaAmigos {
  id: string;
  a: string;
  b: string;
  convidou: string;
  status: StatusOfensiva;
  /** Dias seguidos juntos até `ultimo_dia`. */
  dias: number;
  /** Último dia (AAAA-MM-DD, SP) em que os dois fizeram. */
  ultimo_dia: string | null;
  recorde: number;
  /** Marcos já alcançados nesta ofensiva (cada um paga uma vez só). */
  marcos: number[];
  /** Último "Lembrar" de cada um: user_id de quem lembrou → instante ISO. */
  lembretes: Record<string, string>;
}

/** Par ordenado (a < b): a mesma dupla sempre cai na mesma linha. */
export function parOrdenado(x: string, y: string): { a: string; b: string } {
  return x < y ? { a: x, b: y } : { a: y, b: x };
}
export const outroDoPar = (o: Pick<OfensivaAmigos, "a" | "b">, eu: string) => (o.a === eu ? o.b : o.a);

/** Diferença em dias entre duas datas AAAA-MM-DD (b - a). */
export function diffDias(a: string, b: string): number {
  const u = (d: string) => { const [x, m, y] = d.split("-").map(Number); return Date.UTC(x, m - 1, y); };
  return Math.round((u(b) - u(a)) / 86_400_000);
}

/** Dias que a ofensiva vale HOJE: se o último dia juntos foi hoje ou ontem, segue; senão já zerou (cálculo preguiçoso). */
export function diasAtuais(o: Pick<OfensivaAmigos, "dias" | "ultimo_dia">, hoje: string): number {
  if (!o.ultimo_dia) return 0;
  const d = diffDias(o.ultimo_dia, hoje);
  return d === 0 || d === 1 ? o.dias : 0;
}

/** Hoje ainda dá para somar (os dois ainda não completaram hoje)? */
export const contouHoje = (o: Pick<OfensivaAmigos, "ultimo_dia">, hoje: string) => o.ultimo_dia === hoje;

/**
 * Os dois fizeram hoje: soma +1 (ou recomeça em 1 se tinha zerado), atualiza recorde e marca os marcos novos.
 * Devolve null se não muda nada (não está ativa, alguém não fez ou já contou hoje).
 */
export function avancar(o: OfensivaAmigos, hoje: string, aFez: boolean, bFez: boolean): { ofensiva: OfensivaAmigos; marcosNovos: number[] } | null {
  if (o.status !== "ativa" || !aFez || !bFez || contouHoje(o, hoje)) return null;
  const dias = diasAtuais(o, hoje) + 1;
  const marcosNovos = MARCOS_AMIGOS.filter((m) => m <= dias && !o.marcos.includes(m));
  return { ofensiva: { ...o, dias, ultimo_dia: hoje, recorde: Math.max(o.recorde, dias), marcos: [...o.marcos, ...marcosNovos].sort((x, y) => x - y) }, marcosNovos };
}

/** Próximo marco e o progresso até ele (0 a 1). Depois do último marco: null. */
export function proximoMarco(dias: number): { marco: number; anterior: number; progresso: number; premio: number } | null {
  const marco = MARCOS_AMIGOS.find((m) => m > dias);
  if (!marco) return null;
  const anterior = [...MARCOS_AMIGOS].reverse().find((m) => m <= dias) ?? 0;
  return { marco, anterior, progresso: Math.max(0, Math.min(1, (dias - anterior) / (marco - anterior))), premio: PREMIO_MARCO_AMIGOS[marco] ?? 0 };
}

/** Chave do prêmio de um marco para a pessoa (idempotente: o mesmo marco da mesma ofensiva nunca paga duas vezes). */
export const chaveMarco = (ofensivaId: string, marco: number) => `${ofensivaId}:${marco}`;

/** Talentos dos marcos alcançados que a pessoa ainda não recebeu. Devolve as chaves novas e o total. */
export function marcosAPagar(ofensivas: readonly Pick<OfensivaAmigos, "id" | "marcos">[], pagos: readonly string[]): { chaves: string[]; talentos: number } {
  const ja = new Set(pagos);
  const chaves: string[] = [];
  let talentos = 0;
  for (const o of ofensivas) for (const m of o.marcos) {
    const k = chaveMarco(o.id, m);
    if (ja.has(k)) continue;
    ja.add(k);
    chaves.push(k);
    talentos += PREMIO_MARCO_AMIGOS[m] ?? 0;
  }
  return { chaves, talentos };
}

/** Paga no estado da pessoa os marcos ainda não recebidos (talentos + chaves em extras.marcosAmigos). Mesmo objeto se não há nada. */
export function pagarMarcos<E extends { talentos: number; extras: { marcosAmigos?: string[] } }>(estado: E, ofensivas: readonly Pick<OfensivaAmigos, "id" | "marcos">[]): { estado: E; talentos: number } {
  const pagos = estado.extras?.marcosAmigos ?? [];
  const r = marcosAPagar(ofensivas, pagos);
  if (!r.chaves.length) return { estado, talentos: 0 };
  return {
    estado: { ...estado, talentos: (estado.talentos ?? 0) + r.talentos, extras: { ...(estado.extras ?? {}), marcosAmigos: [...pagos, ...r.chaves].slice(-TAMANHO_HISTORICO_MARCOS) } },
    talentos: r.talentos,
  };
}

export type MotivoConvite = "si-mesmo" | "nao-amigo" | "ja-existe" | "limite" | "limite-amigo";

/** Ofensivas que ocupam vaga (ativas + convites pendentes). */
export const ocupaVaga = (o: Pick<OfensivaAmigos, "status">) => o.status === "ativa" || o.status === "pendente";

/** Pode convidar `outro`? Só amigos, um por par, até MAX_OFENSIVAS para cada um dos dois. */
export function podeConvidar(eu: string, outro: string, ehAmigo: boolean, minhas: readonly OfensivaAmigos[], vagasDoOutro: number): { ok: true } | { ok: false; motivo: MotivoConvite } {
  if (eu === outro) return { ok: false, motivo: "si-mesmo" };
  if (!ehAmigo) return { ok: false, motivo: "nao-amigo" };
  const ativas = minhas.filter(ocupaVaga);
  if (ativas.some((o) => outroDoPar(o, eu) === outro)) return { ok: false, motivo: "ja-existe" };
  if (ativas.length >= MAX_OFENSIVAS) return { ok: false, motivo: "limite" };
  if (vagasDoOutro >= MAX_OFENSIVAS) return { ok: false, motivo: "limite-amigo" };
  return { ok: true };
}

export const TEXTO_MOTIVO: Record<MotivoConvite, string> = {
  "si-mesmo": "Escolha um amigo.",
  "nao-amigo": "Só dá para chamar quem já é seu amigo.",
  "ja-existe": "Vocês já têm uma ofensiva juntos (ou um convite esperando).",
  limite: `Você já tem ${MAX_OFENSIVAS} ofensivas com amigos. Encerre uma para chamar outro amigo.`,
  "limite-amigo": `Esse amigo já tem ${MAX_OFENSIVAS} ofensivas com amigos.`,
};

/** Pode mandar "Lembrar"? Só se o outro ainda não fez hoje e o meu último lembrete tem 3 h ou mais. */
export function podeLembrar(outroFez: boolean, lembradoEm: string | null | undefined, agora: number): boolean {
  if (outroFez) return false;
  return !lembradoEm || agora - Date.parse(lembradoEm) >= INTERVALO_LEMBRAR_MS;
}

// ---------------------------------------------------------------- como a tela vê

export interface PessoaOfensiva { codigo: string; nome: string; foto: string | null }

export interface CartaoOfensiva {
  id: string;
  com: PessoaOfensiva;
  /** Dias seguidos juntos (já zerado se passou um dia). */
  dias: number;
  recorde: number;
  euFiz: boolean;
  outroFez: boolean;
  /** Os dois já fizeram hoje (o dia de hoje já contou). */
  contouHoje: boolean;
  podeLembrar: boolean;
  proximo: { marco: number; anterior: number; progresso: number; premio: number } | null;
  /** Maior marco já alcançado (a tela celebra quando ele muda). */
  ultimoMarco: number;
}

export interface ConviteOfensiva { id: string; com: PessoaOfensiva }

export interface PainelOfensivas {
  hoje: string;
  ofensivas: CartaoOfensiva[];
  /** Convites que recebi e ainda não respondi. */
  recebidos: ConviteOfensiva[];
  /** Convites que mandei e o amigo ainda não respondeu. */
  enviados: ConviteOfensiva[];
  /** Vagas livres (MAX_OFENSIVAS menos ativas e pendentes). */
  vagas: number;
}

export function cartao(o: OfensivaAmigos, eu: string, com: PessoaOfensiva, hoje: string, fezHoje: ReadonlySet<string>, agora: number): CartaoOfensiva {
  const outro = outroDoPar(o, eu);
  const dias = diasAtuais(o, hoje);
  const outroFez = fezHoje.has(outro);
  return {
    id: o.id, com, dias, recorde: o.recorde, euFiz: fezHoje.has(eu), outroFez, contouHoje: contouHoje(o, hoje),
    podeLembrar: podeLembrar(outroFez, o.lembretes?.[eu], agora), proximo: proximoMarco(dias), ultimoMarco: o.marcos.length ? Math.max(...o.marcos) : 0,
  };
}

// ---------------------------------------------------------------- textos dos avisos

export function textoConvite(nome: string) {
  return { titulo: `${nome} quer começar uma ofensiva com você 🔥`, corpo: "Façam o devocional todo dia juntos e cheguem a 7, 30, 100 dias. Toque para aceitar." };
}
export function textoAceito(nome: string) {
  return { titulo: `${nome} aceitou a ofensiva 🤝`, corpo: "Agora é todo dia: os dois fazendo o devocional, a chama de vocês cresce." };
}
export function textoLembrar(nome: string, dias: number) {
  return { titulo: `${nome} está te esperando 🙏`, corpo: dias > 0 ? `Falta só você para manter os ${dias} ${dias === 1 ? "dia" : "dias"} de ofensiva juntos.` : "Falta só você no devocional de hoje para a ofensiva de vocês contar." };
}
export function textoDiaJuntos(nome: string, dias: number) {
  return { titulo: `Você e ${nome}: ${dias} ${dias === 1 ? "dia" : "dias"} juntos 🔥`, corpo: "Os dois fizeram o devocional hoje. A ofensiva de vocês continua." };
}
export function textoMarco(nome: string, marco: number) {
  return { titulo: `${marco} dias de ofensiva com ${nome}! 🎉`, corpo: `Vocês chegaram a ${marco} dias seguidos juntos. Cada um ganhou ${PREMIO_MARCO_AMIGOS[marco] ?? 0} talentos.` };
}

// ---------------------------------------------------------------- armazém (tela)

export interface ArmazemOfensivas {
  painel(): Promise<PainelOfensivas>;
  convidar(codigo: string): Promise<PainelOfensivas>;
  responder(id: string, aceitar: boolean): Promise<PainelOfensivas>;
  lembrar(id: string): Promise<PainelOfensivas>;
  encerrar(id: string): Promise<PainelOfensivas>;
}

export type ChamadaOfensivas = <T = unknown>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;

export function criarOfensivasRemoto(chamar: ChamadaOfensivas): ArmazemOfensivas {
  const r = "/api/membros/chama-ofensiva-amigos";
  return {
    painel: () => chamar<PainelOfensivas>(r),
    convidar: (codigo) => chamar<PainelOfensivas>(r, { body: { acao: "convidar", codigo } }),
    responder: (id, aceitar) => chamar<PainelOfensivas>(r, { body: { acao: "responder", id, aceitar } }),
    lembrar: (id) => chamar<PainelOfensivas>(r, { body: { acao: "lembrar", id } }),
    encerrar: (id) => chamar<PainelOfensivas>(r, { body: { acao: "encerrar", id } }),
  };
}
