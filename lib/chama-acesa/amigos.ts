// Amigos e feed do Chama Acesa (modelo Duolingo): regras PURAS, sem banco e sem tela. O servidor e a bancada usam este código.
// Seguir não precisa de aceite; seguir de volta = amigos (mútuo). Bloqueio desfaz as duas direções e impede seguir, ver e reagir.
import { primeiroNome } from "./conta.ts";
import type { Estado } from "./regras.ts";
import type { Avatar3 } from "./avatar3d.ts";
import type { MotivoDenuncia } from "./chat-regra.ts";
import type { DecisaoDenuncia, DenunciaFila } from "./comentario-livre.ts";

// ---------------------------------------------------------------- busca (código ou e-mail)

export const LIMITE_BUSCAS_HORA = 30;
export const MAX_SEGUINDO = 1000;
export const TAMANHO_FEED = 20;
/** Intervalo mínimo entre dois push de reação para o mesmo evento. */
export const INTERVALO_PUSH_MS = 30 * 60 * 1000;

export type Busca = { tipo: "codigo"; valor: string } | { tipo: "email"; valor: string } | { tipo: "invalida"; erro: string };

const EMAIL = /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;

/** Código da conta: 8 caracteres 0-9a-f. Ignora maiúsculas, espaços, "#" e traços. */
export function normalizarCodigo(cru: unknown): string | null {
  const t = String(cru ?? "").toLowerCase().replace(/[\s#-]/g, "");
  return /^[0-9a-f]{8}$/.test(t) ? t : null;
}

/** E-mail exato (completo). Devolve minúsculo ou null. */
export function normalizarEmail(cru: unknown): string | null {
  const t = String(cru ?? "").trim().toLowerCase();
  return t.length <= 120 && EMAIL.test(t) ? t : null;
}

/** Decide o que o campo único quer: e-mail completo ou código de 8 caracteres. Qualquer outra coisa é recusada (sem busca parcial). */
export function interpretarBusca(cru: unknown): Busca {
  const texto = String(cru ?? "").trim();
  if (!texto) return { tipo: "invalida", erro: "Digite o código da conta ou o e-mail completo." };
  if (texto.includes("@")) {
    const e = normalizarEmail(texto);
    return e ? { tipo: "email", valor: e } : { tipo: "invalida", erro: "Digite o e-mail completo, como nome@exemplo.com." };
  }
  const c = normalizarCodigo(texto);
  return c ? { tipo: "codigo", valor: c } : { tipo: "invalida", erro: "O código tem 8 letras e números (ex.: 2fc45b7b)." };
}

/** Quantas buscas ainda cabem na última hora. `momentos` = instantes (ms) das buscas já feitas. */
export function buscasRestantes(momentos: readonly number[], agora: number, limite = LIMITE_BUSCAS_HORA): number {
  const dentro = momentos.filter((m) => agora - m < 60 * 60 * 1000).length;
  return Math.max(0, limite - dentro);
}

// ---------------------------------------------------------------- relações

export interface Relacoes {
  /** Quem eu sigo. */
  seguindo: ReadonlySet<string>;
  /** Quem me segue. */
  seguidores: ReadonlySet<string>;
  /** Quem eu bloqueei. */
  bloqueei: ReadonlySet<string>;
  /** Quem me bloqueou. */
  bloqueadoPor: ReadonlySet<string>;
}

export type Relacao = "voce" | "bloqueado" | "amigos" | "seguindo" | "seguidor" | "nenhuma";

/** Relação de `eu` com `outro`. Bloqueio (em qualquer direção) vence tudo. */
export function relacaoCom(eu: string, outro: string, r: Relacoes): Relacao {
  if (eu === outro) return "voce";
  if (r.bloqueei.has(outro) || r.bloqueadoPor.has(outro)) return "bloqueado";
  const sigo = r.seguindo.has(outro);
  const segue = r.seguidores.has(outro);
  if (sigo && segue) return "amigos";
  if (sigo) return "seguindo";
  if (segue) return "seguidor";
  return "nenhuma";
}

export type MotivoNegado = "si-mesmo" | "bloqueado" | "limite";

/** Pode seguir? (não a si mesmo, nem com bloqueio, nem passando do limite). */
export function podeSeguir(eu: string, outro: string, r: Relacoes): { ok: true } | { ok: false; motivo: MotivoNegado } {
  if (eu === outro) return { ok: false, motivo: "si-mesmo" };
  if (relacaoCom(eu, outro, r) === "bloqueado") return { ok: false, motivo: "bloqueado" };
  if (!r.seguindo.has(outro) && r.seguindo.size >= MAX_SEGUINDO) return { ok: false, motivo: "limite" };
  return { ok: true };
}

/** Bloquear desfaz as duas direções: devolve os conjuntos depois do bloqueio. */
export function aplicarBloqueio(eu: string, outro: string, r: Relacoes): Relacoes {
  const tira = (s: ReadonlySet<string>) => new Set([...s].filter((x) => x !== outro));
  return { seguindo: tira(r.seguindo), seguidores: tira(r.seguidores), bloqueei: new Set([...r.bloqueei, outro]), bloqueadoPor: r.bloqueadoPor };
}

/** O feed/perfil completo de `autor` aparece para `eu`? Regra de privacidade do ranking: quem escondeu o nome só aparece a amigos mútuos. */
export function podeVerFeedDe(eu: string, autor: string, autorMostra: boolean, r: Relacoes): boolean {
  const rel = relacaoCom(eu, autor, r);
  if (rel === "voce") return true;
  if (rel === "bloqueado") return false;
  if (!r.seguindo.has(autor)) return false; // o feed só mostra quem eu sigo
  return autorMostra || rel === "amigos";
}

/** Pode reagir ao evento de `autor`? Mesma visibilidade do feed (e nunca a si mesmo: sem auto-aplauso). */
export function podeReagir(eu: string, autor: string, autorMostra: boolean, r: Relacoes): boolean {
  return eu !== autor && podeVerFeedDe(eu, autor, autorMostra, r);
}

// ---------------------------------------------------------------- feed global ("Todos") e convite

/**
 * A conquista de `autor` aparece no feed "Todos" para `eu`? Todo mundo aparece, menos:
 * - quem bloqueou ou foi bloqueado por `eu` (nas duas direções);
 * - quem escondeu o nome do ranking (mostrar_no_ranking = false), a não ser que seja amigo mútuo.
 * As conquistas da própria pessoa sempre aparecem.
 */
export function podeVerNoFeedGlobal(eu: string, autor: string, autorMostra: boolean, r: Relacoes): boolean {
  const rel = relacaoCom(eu, autor, r);
  if (rel === "voce") return true;
  if (rel === "bloqueado") return false;
  return autorMostra || rel === "amigos";
}

/** Reagir vale para tudo o que se vê no feed "Todos" (nunca a si mesmo). */
export function podeReagirGlobal(eu: string, autor: string, autorMostra: boolean, r: Relacoes): boolean {
  return eu !== autor && podeVerNoFeedGlobal(eu, autor, autorMostra, r);
}

/** Filtra as linhas do feed global. `mostraDe` devolve undefined quando a pessoa não tem perfil nesta área (some do feed). */
export function filtrarFeedGlobal<T extends { user_id: string }>(linhas: readonly T[], eu: string, mostraDe: (userId: string) => boolean | undefined, r: Relacoes): T[] {
  return linhas.filter((l) => {
    const m = mostraDe(l.user_id);
    return m !== undefined && podeVerNoFeedGlobal(eu, l.user_id, m, r);
  });
}

/** Convite aceito = amizade nos dois sentidos: quem convidou segue o convidado e o convidado segue quem convidou. */
export function paresDoConvite(convidador: string, convidado: string): { seguidor: string; seguido: string }[] {
  if (!convidador || !convidado || convidador === convidado) return [];
  return [{ seguidor: convidador, seguido: convidado }, { seguidor: convidado, seguido: convidador }];
}

/** Aviso mostrado a quem convidou. */
export const textoAvisoConvite = (nome: string) => `${nomeCurto(nome)} aceitou seu convite. Agora vocês são amigos.`;

/** Perfil completo (maior chama, dias, medalhas): amigos mútuos sempre; os outros só se a pessoa aparece no ranking. */
export function podeVerPerfilCompleto(eu: string, outro: string, outroMostra: boolean, r: Relacoes): boolean {
  const rel = relacaoCom(eu, outro, r);
  if (rel === "voce") return true;
  if (rel === "bloqueado") return false;
  return outroMostra || rel === "amigos";
}

// ---------------------------------------------------------------- feed

export type TipoFeed = "meta" | "restaurada" | "plano" | "liga" | "versos" | "dia";
export const TIPOS_FEED: readonly TipoFeed[] = ["meta", "restaurada", "plano", "liga", "versos", "dia"];
export const TIPOS_REACAO = ["aquecer", "amem"] as const;
export type TipoReacao = (typeof TIPOS_REACAO)[number];

export interface EventoFeed { tipo: TipoFeed; dados: Record<string, unknown>; /** Chave única por pessoa (evita repetir o mesmo evento). */ chave: string }

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const dias = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

/** Texto amigável do evento: "Ana bateu a meta de 30 dias 🔥". `nome` já deve ser o primeiro nome. */
export function textoDoFeed(nome: string, tipo: string, dados: Record<string, unknown> | null | undefined): string {
  const d = dados ?? {};
  switch (tipo) {
    case "meta": return `${nome} bateu a meta de ${dias(num(d.dia))} 🔥`;
    case "restaurada": return `${nome} restaurou a chama${num(d.chama) > 0 ? ` e voltou aos ${dias(num(d.chama))}` : ""} 🔥`;
    case "plano": return `${nome} concluiu o plano “${String(d.nome ?? "de leitura").slice(0, 80)}” 📖`;
    case "liga": return `${nome} subiu para a Liga ${String(d.liga ?? "").slice(0, 40)} 🏆`.replace("Liga  ", "Liga ").trim();
    case "versos": return `${nome} já guardou ${num(d.n).toLocaleString("pt-BR")} versículos no coração 💛`;
    case "dia": return num(d.chama) > 1 ? `${nome} acendeu a chama hoje · ${dias(num(d.chama))} seguidos 🔥` : `${nome} acendeu a chama hoje 🔥`;
    default: return `${nome} teve uma conquista 🔥`;
  }
}

/**
 * Eventos novos entre o estado de antes e o de depois de uma ação (o servidor chama depois de aplicar a regra, sem mexer nela).
 * - restaurada: havia chama a restaurar e agora não há mais (ações restaurar/leituraVolta);
 * - liga: o resultado da semana virou "subiu".
 */
export function eventosDaTransicao(
  antes: Pick<Estado, "chama" | "restauravel" | "liga">,
  depois: Pick<Estado, "chama" | "restauravel" | "liga">,
  nomeDaLiga: (indice: number) => string,
): EventoFeed[] {
  const out: EventoFeed[] = [];
  if (antes.restauravel && !depois.restauravel && depois.chama > 0) out.push({ tipo: "restaurada", dados: { chama: depois.chama }, chave: `restaurada:${antes.restauravel.ate}` });
  const rd = depois.liga.resultado;
  if (rd && rd.resultado === "subiu" && rd.semana !== antes.liga.resultado?.semana) {
    out.push({ tipo: "liga", dados: { liga: nomeDaLiga(rd.para), indice: rd.para }, chave: `liga:${rd.semana}` });
  }
  return out;
}

/** Estado vazio do feed: texto e se mostra a lista de amigos (aba Amigos com amigos mas sem eventos) no lugar do "nada por aqui". */
export function vazioDoFeed(modo: "todos" | "amigos", nAmigos: number): { titulo: string; texto: string; mostrarLista: boolean; botao: "hoje" | "convidar" | "adicionar" } {
  if (modo === "amigos" && nAmigos > 0) return { titulo: "Seus amigos", texto: "Ainda não tem conquista por aqui. Quando um amigo chegar a 10, 15, 25 dias de chama, aparece neste feed.", mostrarLista: true, botao: "hoje" };
  return {
    titulo: "Ainda não tem conquista por aqui",
    texto: modo === "todos" ? "Cumpra o dia de hoje: aos 10 dias de chama você aparece para os irmãos. Convide alguém para a jornada ficar mais forte." : "Cumpra o dia de hoje: aos 10 dias de chama você aparece para os irmãos. Para ver os amigos aqui, comece achando um pelo código.",
    mostrarLista: false,
    botao: "hoje",
  };
}

/** Ofensivas que aparecem no feed (29/12/2026): antes saía todo dia e poluía. Depois de 100, de 50 em 50. */
export const OFENSIVAS_NO_FEED = [10, 15, 25, 50, 75, 100] as const;
export function ofensivaNoFeed(n: number): boolean {
  return (OFENSIVAS_NO_FEED as readonly number[]).includes(n) || (n > 100 && n % 50 === 0);
}

/**
 * Cumpriu o dia e a chama chegou a um marco do feed: um evento. null nos outros dias.
 * `congelados` = dias guardados pela brasa logo antes deste: o marco que caiu neles sai agora.
 */
export function eventoOfensiva(hoje: string, chama: number, completouDia: number | null | undefined, congelados = 0): EventoFeed | null {
  if (completouDia == null || !/^\d{4}-\d{2}-\d{2}$/.test(hoje)) return null;
  for (let n = chama; n >= Math.max(1, chama - congelados); n -= 1) {
    if (ofensivaNoFeed(n)) return { tipo: "meta", dados: { dia: n }, chave: `ofensiva:${n}:${hoje}` };
  }
  return null;
}

/** Evento do plano bíblico concluído (null se ainda não terminou). */
export function eventoPlano(planoId: string, nome: string, concluido: boolean): EventoFeed | null {
  return concluido ? { tipo: "plano", dados: { id: planoId, nome }, chave: `plano:${planoId}` } : null;
}

/** Marco de versículos: só marcos válidos (100, 250...). */
export function eventoVersos(n: unknown, marcos: readonly number[]): EventoFeed | null {
  const v = Number(n);
  return Number.isInteger(v) && marcos.includes(v) ? { tipo: "versos", dados: { n: v }, chave: `versos:${v}` } : null;
}

// ---------------------------------------------------------------- push de reação

export interface Reator { nome: string; tipo: TipoReacao }

/** Rótulos do pedido de amizade (o "seguir" por baixo): seguindo = pedido enviado; seguidor = pedido recebido; amigos = aceito. */
export const ROTULO_AMIZADE: Record<Relacao, string> = { voce: "Você", bloqueado: "Bloqueado", amigos: "Amigos", seguindo: "Pedido enviado", seguidor: "Quer ser seu amigo", nenhuma: "" };

/**
 * Aviso do pedido de amizade. Depois de `seguir` gravar uma linha NOVA: se o outro já me seguia, virou amizade
 * (avisa quem pediu antes: "aceitou"); senão é um pedido novo (avisa quem recebeu). Linha repetida não avisa.
 */
export function textoPushAmizade(nome: string, relacaoDepois: Relacao): { titulo: string; corpo: string; tipo: "pedido" | "aceito" } | null {
  const n = nomeCurto(nome);
  if (relacaoDepois === "amigos") return { tipo: "aceito", titulo: `${n} aceitou seu pedido 🤝`, corpo: "Agora vocês são amigos no Chama Acesa. Que tal um devocional juntos?" };
  if (relacaoDepois === "seguindo") return { tipo: "pedido", titulo: `${n} quer ser seu amigo 🔥`, corpo: "Toque para aceitar e acompanhar a chama um do outro." };
  return null;
}

/** Texto do push: "Fulano aqueceu sua conquista", "Fulano e mais 3 aqueceram...". Mistura de reações vira "reagiram". */
export function textoPushReacao(reatores: readonly Reator[]): { titulo: string; corpo: string } | null {
  if (!reatores.length) return null;
  const primeiro = reatores[0];
  const outros = new Set(reatores.map((r) => r.nome)).size - 1;
  const mesmo = reatores.every((r) => r.tipo === primeiro.tipo);
  const quem = outros > 0 ? `${primeiro.nome} e mais ${outros}` : primeiro.nome;
  const plural = outros > 0;
  const acao = mesmo
    ? primeiro.tipo === "aquecer" ? (plural ? "aqueceram" : "aqueceu") : (plural ? "disseram amém para" : "disse amém para")
    : plural ? "reagiram a" : "reagiu a";
  return { titulo: mesmo && primeiro.tipo === "amem" ? "🙏 Amém" : "🔥 Chama aquecida", corpo: `${quem} ${acao} sua conquista` };
}

/** Aviso ao dono com comentários (e as reações do mesmo intervalo). Uma pessoa só = mostra a frase; várias = resume. */
export function textoPushComentario(comentarios: readonly { nome: string; texto: string }[], reatores: readonly Reator[] = []): { titulo: string; corpo: string } | null {
  if (!comentarios.length) return textoPushReacao(reatores);
  const primeiro = comentarios[0];
  const outros = new Set([...comentarios, ...reatores].map((x) => x.nome)).size - 1;
  if (!outros) return { titulo: "💬 Novo comentário", corpo: `${primeiro.nome}: ${primeiro.texto}` };
  return { titulo: "💬 Novos comentários", corpo: `${primeiro.nome} e mais ${outros} ${reatores.length ? "reagiram a" : "comentaram"} sua conquista` };
}

/** Pode mandar push agora? No máximo 1 por evento a cada 30 min; as reações do intervalo entram juntas no próximo ("e mais 3"). */
export function decidirPushReacao(ultimoPush: string | number | null | undefined, agora: number): boolean {
  if (ultimoPush === null || ultimoPush === undefined) return true;
  const t = typeof ultimoPush === "number" ? ultimoPush : Date.parse(ultimoPush);
  return !Number.isFinite(t) || agora - t >= INTERVALO_PUSH_MS;
}

/** Primeiro nome a mostrar de alguém (nunca e-mail). */
export const nomeCurto = (nome: unknown) => primeiroNome(nome);

// ---------------------------------------------------------------- formas que a API devolve para a tela

export interface PessoaAmigo {
  codigo: string;
  nome: string;
  foto: string | null;
  chama: number;
  relacao: Relacao;
  /** Já cumpriu o dia de hoje (ultima_data = hoje, dia de Brasília). Ausente em servidores antigos. */
  acendeuHoje?: boolean;
}
export interface PerfilAmigo extends PessoaAmigo {
  /** false = perfil privado: só nome, foto e chama. */
  completo: boolean;
  maiorChama?: number;
  diasFeitos?: number;
  medalhas?: string[];
}
/** Comentário numa conquista (um por pessoa): frase pronta ou, com `livre`, texto que a pessoa escreveu (Premium). `emAnalise`: denunciado, só o autor ainda vê. */
export interface Comentario { codigo: string; nome: string; foto: string | null; texto: string; frase: string; voce: boolean; livre?: boolean; emAnalise?: boolean }

/** Quem vê o comentário de `autor`: ele mesmo, o dono da conquista e quem o veria no feed "Todos"; bloqueio esconde sempre. */
export function podeVerComentario(eu: string, autor: string, autorMostra: boolean, dono: string, r: Relacoes): boolean {
  if (relacaoCom(eu, autor, r) === "bloqueado") return false;
  return eu === dono || podeVerNoFeedGlobal(eu, autor, autorMostra, r);
}

export interface ItemFeed {
  id: string;
  tipo: string;
  dados: Record<string, unknown>;
  criado: string;
  /** `avatar`: personagem 3D da pessoa (ausente ou null = não criou). */
  quem: { codigo: string; nome: string; foto: string | null; voce: boolean; avatar?: Avatar3 | null };
  texto: string;
  reacoes: Record<TipoReacao, number>;
  minhas: TipoReacao[];
  /** Do mais antigo ao mais novo. Ausente em servidores antigos. */
  comentarios?: Comentario[];
  /** Relação de quem leu com o autor (para "+ Adicionar" / "Amigo ✓"). Ausente em servidores antigos. */
  relacao?: Relacao;
}
export interface PaginaFeed { itens: ItemFeed[]; proximo: string | null }
export interface ListaAmigos { seguindo: PessoaAmigo[]; seguidores: PessoaAmigo[] }
export interface ResultadoBusca { pessoa: PessoaAmigo | null; restantes: number }

export type AcaoAmigos =
  | { tipo: "seguir"; codigo: string }
  | { tipo: "deixarDeSeguir"; codigo: string }
  | { tipo: "removerSeguidor"; codigo: string }
  | { tipo: "desfazerAmizade"; codigo: string }
  | { tipo: "bloquear"; codigo: string }
  | { tipo: "reagir"; feed: string; reacao: TipoReacao }
  /** Comenta ou troca o meu comentário. */
  | { tipo: "comentar"; feed: string; frase: string }
  /** Texto próprio (só Premium). `aceito`: marcou que leu as regras da Comunidade agora. */
  | { tipo: "comentarLivre"; feed: string; texto: string; aceito?: boolean }
  | { tipo: "denunciarComentario"; feed: string; codigo: string; motivo: MotivoDenuncia }
  | { tipo: "denunciarPessoa"; codigo: string; motivo: MotivoDenuncia }
  /** Sem `codigo` = o meu; com `codigo` = o de outra pessoa numa conquista minha. */
  | { tipo: "apagarComentario"; feed: string; codigo?: string }
  | { tipo: "marcoVersos"; n: number };

/** Interface do armazém de amigos (remoto = servidor; local = bancada). */
export interface ArmazemAmigos {
  buscar(texto: string): Promise<ResultadoBusca>;
  lista(): Promise<ListaAmigos>;
  perfil(codigo: string): Promise<PerfilAmigo>;
  /** Feed só de quem eu sigo (aba "Amigos"). */
  feed(cursor?: string | null): Promise<PaginaFeed>;
  /** Feed global (aba "Todos"): conquistas de todos, respeitando ranking escondido e bloqueios. */
  feedGlobal(cursor?: string | null): Promise<PaginaFeed>;
  agir(acao: AcaoAmigos): Promise<{ ok: true; relacao?: Relacao; reacoes?: Record<TipoReacao, number>; minhas?: TipoReacao[]; comentarios?: Comentario[] }>;
  /** Fila de denúncias para revisar (só administrador; o servidor confere). */
  denuncias(): Promise<DenunciaFila[]>;
  revisar(id: string, decisao: DecisaoDenuncia): Promise<DenunciaFila[]>;
}

// ---------------------------------------------------------------- lista de amigos (aba Amigos de Irmãos)

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Só amigos mútuos; quem acendeu hoje primeiro, depois maior chama, depois nome. */
export function ordenarAmigos<T extends PessoaAmigo>(lista: readonly T[]): T[] {
  return lista
    .filter((p) => p.relacao === "amigos")
    .sort((a, b) => Number(Boolean(b.acendeuHoje)) - Number(Boolean(a.acendeuHoje)) || b.chama - a.chama || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Filtro local da busca: por nome (sem acento, qualquer parte) ou código (qualquer parte). Vazio = todos. */
export function filtrarAmigos<T extends PessoaAmigo>(lista: readonly T[], termo: string): T[] {
  const t = semAcento(termo);
  if (!t) return [...lista];
  return lista.filter((p) => semAcento(p.nome).includes(t) || p.codigo.toLowerCase().includes(t));
}
