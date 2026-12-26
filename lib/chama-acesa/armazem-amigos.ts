// Onde ficam os amigos e o feed. Duas implementações com a mesma interface (ArmazemAmigos):
//  - remoto: servidor (rota /api/membros/chama-amigos)
//  - local: no navegador (bancada /membros/chama-dev), com pessoas fictícias; roda as MESMAS regras (amigos.ts).
import type { Chamada } from "./armazem.ts";
import type { Avatar3 } from "./avatar3d.ts";
import { diaSP } from "./chat-regra.ts";
import {
  TAMANHO_FEED, aplicarBloqueio, interpretarBusca, normalizarCodigo, podeReagirGlobal, podeSeguir, podeVerComentario, podeVerFeedDe, podeVerNoFeedGlobal, podeVerPerfilCompleto, relacaoCom, textoDoFeed,
  type AcaoAmigos, type ArmazemAmigos, type Comentario, type ItemFeed, type PerfilAmigo, type PessoaAmigo, type Relacoes, type TipoReacao,
} from "./amigos.ts";
import { FRASE_LIVRE, validarComentario, type DenunciaFila } from "./comentario-livre.ts";
import { podeUsarFrase, textoDaFrase } from "./frases.ts";

export function criarAmigosRemoto(chamar: Chamada): ArmazemAmigos {
  return {
    buscar: (texto) => chamar("/api/membros/chama-amigos", { body: { acao: "buscar", texto } }),
    lista: () => chamar("/api/membros/chama-amigos?o=lista"),
    perfil: (codigo) => chamar(`/api/membros/chama-amigos?o=perfil&codigo=${encodeURIComponent(codigo)}`),
    feed: (cursor) => chamar(`/api/membros/chama-amigos?o=feed${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`),
    feedGlobal: (cursor) => chamar(`/api/membros/chama-amigos?o=feedGlobal${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`),
    agir: ({ tipo, ...resto }: AcaoAmigos) => chamar("/api/membros/chama-amigos", { body: { acao: tipo, ...resto } }),
    denuncias: () => chamar("/api/membros/chama-amigos?o=denuncias"),
    revisar: (id, decisao) => chamar("/api/membros/chama-amigos", { body: { acao: "revisar", id, decisao } }),
  };
}

// ---------------------------------------------------------------- local (bancada)

interface Fake { codigo: string; nome: string; foto: string | null; chama: number; maior: number; dias: number; mostra: boolean; email: string; medalhas: string[] }
const EU = "voce";
/** Pessoas fictícias da bancada. Carla esconde o nome no ranking (feed só para amigos mútuos); Elisa só aparece na busca. */
export const FALSOS: Record<string, Fake> = {
  ana: { codigo: "a1b2c3d4", nome: "Ana", foto: null, chama: 31, maior: 31, dias: 44, mostra: true, email: "ana@exemplo.com", medalhas: ["meta3", "meta7", "meta30"] },
  bruno: { codigo: "b2c3d4e5", nome: "Bruno", foto: null, chama: 12, maior: 40, dias: 61, mostra: true, email: "bruno@exemplo.com", medalhas: ["meta3", "meta7", "meta12"] },
  carla: { codigo: "c3d4e5f6", nome: "Carla", foto: null, chama: 75, maior: 75, dias: 90, mostra: false, email: "carla@exemplo.com", medalhas: ["meta75"] },
  davi: { codigo: "d4e5f6a7", nome: "Davi", foto: null, chama: 5, maior: 8, dias: 14, mostra: true, email: "davi@exemplo.com", medalhas: ["meta3"] },
  elisa: { codigo: "e5f6a7b8", nome: "Elisa", foto: null, chama: 9, maior: 9, dias: 20, mostra: true, email: "elisa@exemplo.com", medalhas: ["meta3", "meta7"] },
};
/** Personagens da bancada; Davi não criou o dele. */
const boneco = (sexo: "m" | "f", pele: string, corCabelo: string, cabelo: string, barba: string, roupa: string): Avatar3 => ({ v: 3, sexo, pele, corCabelo, cabelo, barba, rosto: "padrao", roupa });
const AVATARES: Record<string, Avatar3> = {
  [EU]: boneco("m", "media_clara", "castanho_escuro", "ondulado", "curta", "viajante"),
  ana: boneco("f", "morena", "castanho_escuro", "tranca", "nenhuma", "linho"),
  bruno: boneco("m", "morena", "preto", "cacheado", "cheia", "levita"),
  carla: boneco("f", "escura", "preto", "cacheado", "nenhuma", "rute"),
  elisa: boneco("f", "clara", "ruivo", "longo", "nenhuma", "galileia"),
};
const porCodigo = (c: string) => Object.entries(FALSOS).find(([, f]) => f.codigo === c);

interface EventoLocal { id: string; autor: string; tipo: string; dados: Record<string, unknown>; criado: string }
interface Guardado { seguindo: string[]; seguidores: string[]; bloqueei: string[]; eventos: EventoLocal[]; reacoes: { feed: string; quem: string; tipo: TipoReacao }[]; comentarios: { feed: string; quem: string; frase: string; texto?: string }[]; regras?: boolean; fila?: DenunciaFila[]; denunciei?: string[]; buscas: number }
type Mem = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Estado inicial da prévia: eu sigo Ana, Bruno e Carla; Ana, Bruno e Davi me seguem (amigos mútuos: Ana e Bruno). */
export function inicialAmigos(agora = Date.now()): Guardado {
  const h = (horas: number) => new Date(agora - horas * 3600_000).toISOString();
  return {
    seguindo: ["ana", "bruno", "carla"],
    seguidores: ["ana", "bruno", "davi"],
    bloqueei: [],
    buscas: 0,
    eventos: [
      { id: "e1", autor: "ana", tipo: "meta", dados: { dia: 30 }, criado: h(1) },
      { id: "e2", autor: "bruno", tipo: "restaurada", dados: { chama: 12 }, criado: h(5) },
      { id: "e3", autor: "carla", tipo: "meta", dados: { dia: 75 }, criado: h(8) },
      { id: "e4", autor: EU, tipo: "meta", dados: { dia: 7 }, criado: h(20) },
      { id: "e5", autor: "ana", tipo: "plano", dados: { nome: "Bíblia completa em 1 ano" }, criado: h(30) },
      { id: "e6", autor: "bruno", tipo: "liga", dados: { liga: "Prata" }, criado: h(50) },
      { id: "e7", autor: "ana", tipo: "versos", dados: { n: 500 }, criado: h(70) },
      { id: "e8", autor: "elisa", tipo: "meta", dados: { dia: 7 }, criado: h(3) },
      { id: "e10", autor: "bruno", tipo: "dia", dados: { chama: 12 }, criado: h(0.5) },
      { id: "e11", autor: "ana", tipo: "dia", dados: { chama: 31 }, criado: h(2) },
      { id: "e12", autor: EU, tipo: "dia", dados: { chama: 1 }, criado: h(4) },
      { id: "e9", autor: "davi", tipo: "plano", dados: { nome: "Salmos em 30 dias" }, criado: h(12) },
    ],
    fila: [
      { id: "d1", origem: "comentario", nome: "Davi", texto: "Compre já o meu curso, últimas vagas para os irmãos!", motivos: ["spam"], quantas: 2, oculto: true, criado: h(2) },
      { id: "d2", origem: "perfil", nome: "Elisa", texto: null, motivos: ["outro"], quantas: 1, oculto: false, criado: h(6) },
    ],
    reacoes: [
      { feed: "e1", quem: "bruno", tipo: "aquecer" }, { feed: "e1", quem: "davi", tipo: "aquecer" }, { feed: "e1", quem: "carla", tipo: "amem" },
      { feed: "e2", quem: "ana", tipo: "amem" }, { feed: "e4", quem: "ana", tipo: "aquecer" }, { feed: "e4", quem: "bruno", tipo: "amem" },
    ],
    comentarios: [
      { feed: "e1", quem: "bruno", frase: "proxima_meta" }, { feed: "e1", quem: "davi", frase: "gloria" }, { feed: "e1", quem: "elisa", frase: "constancia" },
      { feed: "e2", quem: "ana", frase: "de_volta" }, { feed: "e12", quem: "ana", frase: "juntos" }, { feed: "e12", quem: "bruno", frase: FRASE_LIVRE, texto: "Primeiro dia aceso! Conta comigo nessa caminhada, irmão 🙌" },
      { feed: "e10", quem: "ana", frase: FRASE_LIVRE, texto: "Doze dias! Sua constância me anima a não parar também." },
    ],
  };
}

export function criarAmigosLocal(chave: string, opcoes: { storage?: Mem; semear?: boolean; premium?: () => boolean } = {}): ArmazemAmigos & { dev: { zerar(): void; semear(): void } } {
  const k = `chama-acesa:amigos:v1:${chave}`;
  const st: Mem | undefined = opcoes.storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  const vazio = (): Guardado => ({ seguindo: [], seguidores: [], bloqueei: [], eventos: [], reacoes: [], comentarios: [], buscas: 0 });
  const ler = (): Guardado => {
    try {
      const b = st?.getItem(k);
      if (b) return { ...vazio(), ...(JSON.parse(b) as Partial<Guardado>) };
    } catch { /* corrompido: recomeça */ }
    return opcoes.semear ? inicialAmigos() : vazio();
  };
  const gravar = (g: Guardado) => { try { st?.setItem(k, JSON.stringify(g)); } catch { /* sem espaço */ } };
  const rel = (g: Guardado): Relacoes => ({ seguindo: new Set(g.seguindo), seguidores: new Set(g.seguidores), bloqueei: new Set(g.bloqueei), bloqueadoPor: new Set() });
  const pessoa = (id: string, g: Guardado): PessoaAmigo => ({ codigo: FALSOS[id].codigo, nome: FALSOS[id].nome, foto: FALSOS[id].foto, chama: FALSOS[id].chama, relacao: relacaoCom(EU, id, rel(g)), acendeuHoje: g.eventos.some((e) => e.autor === id && e.tipo === "dia" && diaSP(Date.parse(e.criado)) === diaSP(Date.now())) });
  const contagem = (g: Guardado, id: string) => ({ aquecer: g.reacoes.filter((r) => r.feed === id && r.tipo === "aquecer").length, amem: g.reacoes.filter((r) => r.feed === id && r.tipo === "amem").length });
  const comentariosDe = (g: Guardado, id: string): Comentario[] => {
    const dono = g.eventos.find((e) => e.id === id)?.autor ?? "";
    return g.comentarios.filter((c) => c.feed === id && !(g.denunciei ?? []).includes(`${id}:${c.quem}`) && podeVerComentario(EU, c.quem, FALSOS[c.quem]?.mostra ?? true, dono, rel(g))).map((c) => ({ codigo: FALSOS[c.quem]?.codigo ?? "", nome: c.quem === EU ? "Você" : FALSOS[c.quem].nome, foto: null, texto: c.texto ?? textoDaFrase(c.frase) ?? "", frase: c.frase, voce: c.quem === EU, ...(c.texto ? { livre: true } : {}) }));
  };
  const pagina = (g: Guardado, eventos: EventoLocal[], cursor?: string | null) => {
    const ok = eventos.filter((e) => !cursor || e.criado < cursor).sort((a, b) => (a.criado < b.criado ? 1 : -1));
    const fatia = ok.slice(0, TAMANHO_FEED);
    const itens: ItemFeed[] = fatia.map((e) => {
      const voce = e.autor === EU;
      const nome = voce ? "Você" : FALSOS[e.autor].nome;
      return {
        id: e.id, tipo: e.tipo, dados: e.dados, criado: e.criado,
        quem: { codigo: voce ? "" : FALSOS[e.autor].codigo, nome, foto: null, voce, avatar: AVATARES[e.autor] ?? null },
        texto: textoDoFeed(nome, e.tipo, e.dados),
        reacoes: contagem(g, e.id),
        minhas: g.reacoes.filter((x) => x.feed === e.id && x.quem === EU).map((x) => x.tipo),
        comentarios: comentariosDe(g, e.id),
        relacao: voce ? ("voce" as const) : relacaoCom(EU, e.autor, rel(g)),
      };
    });
    return { itens, proximo: ok.length > TAMANHO_FEED ? fatia[fatia.length - 1].criado : null };
  };
  const idDe = (codigo: string) => porCodigo(normalizarCodigo(codigo) ?? "")?.[0];

  return {
    async buscar(texto) {
      const b = interpretarBusca(texto);
      if (b.tipo === "invalida") throw new Error(b.erro);
      const g = ler();
      if (g.buscas >= 30) throw new Error("Muitas buscas seguidas. Tente de novo daqui a pouco.");
      g.buscas += 1;
      gravar(g);
      const achada = Object.entries(FALSOS).find(([, f]) => (b.tipo === "codigo" ? f.codigo === b.valor : f.email === b.valor));
      const r = rel(g);
      const visivel = achada && relacaoCom(EU, achada[0], r) !== "bloqueado";
      return { pessoa: visivel ? pessoa(achada[0], g) : null, restantes: 30 - g.buscas };
    },
    async lista() {
      const g = ler();
      const mk = (ids: string[]) => ids.filter((i) => !g.bloqueei.includes(i)).map((i) => pessoa(i, g)).sort((a, b) => b.chama - a.chama);
      return { seguindo: mk(g.seguindo), seguidores: mk(g.seguidores) };
    },
    async perfil(codigo) {
      const id = idDe(codigo);
      const g = ler();
      if (!id || g.bloqueei.includes(id)) throw new Error("Não encontramos essa pessoa.");
      const f = FALSOS[id];
      const base = pessoa(id, g);
      if (!podeVerPerfilCompleto(EU, id, f.mostra, rel(g))) return { ...base, completo: false } satisfies PerfilAmigo;
      return { ...base, completo: true, maiorChama: f.maior, diasFeitos: f.dias, medalhas: f.medalhas };
    },
    async feed(cursor) {
      const g = ler();
      const r = rel(g);
      return pagina(g, g.eventos.filter((e) => e.autor === EU || (FALSOS[e.autor] && podeVerFeedDe(EU, e.autor, FALSOS[e.autor].mostra, r))), cursor);
    },
    async feedGlobal(cursor) {
      const g = ler();
      const r = rel(g);
      return pagina(g, g.eventos.filter((e) => e.autor === EU || (FALSOS[e.autor] && podeVerNoFeedGlobal(EU, e.autor, FALSOS[e.autor].mostra, r))), cursor);
    },
    async denuncias() { return ler().fila ?? []; },
    async revisar(id) {
      const g = ler();
      g.fila = (g.fila ?? []).filter((x) => x.id !== id);
      gravar(g);
      return g.fila;
    },
    async agir(a) {
      const g = ler();
      const r = rel(g);
      if (a.tipo === "reagir") {
        const ev = g.eventos.find((e) => e.id === a.feed);
        if (!ev || (ev.autor !== EU && !FALSOS[ev.autor])) throw new Error("Conquista não encontrada.");
        if (!podeReagirGlobal(EU, ev.autor, FALSOS[ev.autor]?.mostra ?? true, r)) throw new Error("Você não pode reagir a esta conquista.");
        const i = g.reacoes.findIndex((x) => x.feed === a.feed && x.quem === EU && x.tipo === a.reacao);
        if (i >= 0) g.reacoes.splice(i, 1);
        else g.reacoes.push({ feed: a.feed, quem: EU, tipo: a.reacao });
        gravar(g);
        return { ok: true, reacoes: contagem(g, a.feed), minhas: g.reacoes.filter((x) => x.feed === a.feed && x.quem === EU).map((x) => x.tipo) };
      }
      if (a.tipo === "denunciarComentario") {
        const quem = idDe(a.codigo);
        const c = g.comentarios.find((x) => x.feed === a.feed && x.quem === quem && x.texto);
        if (!quem || !c) throw new Error("Comentário não encontrado.");
        g.denunciei = [...(g.denunciei ?? []), `${a.feed}:${quem}`];
        g.fila = [...(g.fila ?? []), { id: `d${Date.now()}`, origem: "comentario", nome: FALSOS[quem].nome, texto: c.texto!, motivos: [a.motivo], quantas: 1, oculto: false, criado: new Date().toISOString() }];
        gravar(g);
        return { ok: true, comentarios: comentariosDe(g, a.feed) };
      }
      if (a.tipo === "denunciarPessoa") return { ok: true };
      if (a.tipo === "comentar" || a.tipo === "comentarLivre" || a.tipo === "apagarComentario") {
        const ev = g.eventos.find((e) => e.id === a.feed);
        if (!ev) throw new Error("Conquista não encontrada.");
        const i = (quem: string) => g.comentarios.findIndex((c) => c.feed === ev.id && c.quem === quem);
        if (a.tipo !== "apagarComentario") {
          let novo: { frase: string; texto?: string };
          if (a.tipo === "comentar") {
            if (!podeUsarFrase(ev.tipo, a.frase)) throw new Error("Escolha uma das frases da lista.");
            novo = { frase: a.frase };
          } else {
            if (!(opcoes.premium?.() ?? true)) throw new Error("Escrever o próprio comentário é do Premium. As frases prontas são de todos.");
            const v = validarComentario(a.texto);
            if (!v.ok) throw new Error(v.erro);
            if (!g.regras && !a.aceito) throw new Error("Aceite as regras da Comunidade para comentar.");
            g.regras = true;
            novo = { frase: FRASE_LIVRE, texto: v.texto };
          }
          if (!podeReagirGlobal(EU, ev.autor, FALSOS[ev.autor]?.mostra ?? true, r)) throw new Error("Você não pode comentar nesta conquista.");
          const linha = { feed: ev.id, quem: EU, ...novo };
          if (i(EU) >= 0) g.comentarios[i(EU)] = linha;
          else g.comentarios.push(linha);
        } else {
          const autor = a.codigo ? idDe(a.codigo) : EU;
          if (!autor) throw new Error("Não encontramos essa pessoa.");
          if (autor !== EU && ev.autor !== EU) throw new Error("Você só pode apagar comentários das suas conquistas.");
          if (i(autor) >= 0) g.comentarios.splice(i(autor), 1);
        }
        gravar(g);
        return { ok: true, comentarios: comentariosDe(g, ev.id) };
      }
      if (a.tipo === "marcoVersos") return { ok: true };
      const id = idDe(a.codigo);
      if (!id) throw new Error("Não encontramos essa pessoa.");
      if (a.tipo === "seguir") {
        const p = podeSeguir(EU, id, r);
        if (!p.ok) throw new Error("Não foi possível seguir essa pessoa.");
        if (!g.seguindo.includes(id)) g.seguindo.push(id);
        // Na prévia, quem tem o nome visível "segue de volta" depois de um tempo: simulamos só o seguir, sem mágica.
      } else if (a.tipo === "deixarDeSeguir") g.seguindo = g.seguindo.filter((x) => x !== id);
      else if (a.tipo === "removerSeguidor") g.seguidores = g.seguidores.filter((x) => x !== id);
      else if (a.tipo === "desfazerAmizade") { g.seguindo = g.seguindo.filter((x) => x !== id); g.seguidores = g.seguidores.filter((x) => x !== id); }
      else if (a.tipo === "bloquear") {
        const n = aplicarBloqueio(EU, id, r);
        g.seguindo = [...n.seguindo];
        g.seguidores = [...n.seguidores];
        g.bloqueei = [...n.bloqueei];
      }
      gravar(g);
      return { ok: true, relacao: relacaoCom(EU, id, rel(g)) };
    },
    dev: {
      zerar() { st?.removeItem(k); },
      semear() { gravar(inicialAmigos()); },
    },
  };
}
