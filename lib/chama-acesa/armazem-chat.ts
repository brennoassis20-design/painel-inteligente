// Onde ficam as mensagens do chat. Duas implementações com a mesma interface (ArmazemChat):
//  - remoto: servidor (rota /api/membros/chama-chat)
//  - local: no navegador (bancada /membros/chama-dev), com conversas fictícias; roda as MESMAS regras (chat-regra.ts).
import type { Chamada } from "./armazem.ts";
import type { ArmazemAmigos } from "./amigos.ts";
import { MENSAGEM_SEM_CHAT, REGRA_CHAT, checarLimiteEnvio, podeEnviarPorPremium, podeIniciarConversa, previaTexto, situacaoLimite, validarTexto, type InfoLimite } from "./chat-regra.ts";
import { contarNaoLidas, ordenarConversas, totalNaoLidas, type ArmazemChat, type MensagemChat, type PaginaMensagens, type PessoaChat } from "./chat.ts";

export function criarChatRemoto(chamar: Chamada): ArmazemChat {
  const url = "/api/membros/chama-chat";
  const qs = (o: Record<string, string | null | undefined>) => Object.entries(o).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");
  return {
    conversas: () => chamar(`${url}?o=conversas`),
    mensagens: (p) => chamar(`${url}?${qs({ o: "mensagens", codigo: p.codigo, depois: p.depois, antes: p.antes })}`),
    enviar: (p) => chamar(url, { body: { acao: "enviar", codigo: p.codigo, texto: p.texto, cid: p.cid } }),
    marcarLida: async (codigo) => { await chamar(url, { body: { acao: "marcarLida", codigo } }); },
    denunciar: async (p) => { await chamar(url, { body: { acao: "denunciar", codigo: p.codigo, mensagem: p.mensagem, motivo: p.motivo } }); },
    apagarMinha: async (mensagem) => { await chamar(url, { body: { acao: "apagarMinha", mensagem } }); },
    naoLidas: async () => (await chamar<{ total: number }>(`${url}?o=naoLidas`)).total,
  };
}

// ---------------------------------------------------------------- local (bancada)

interface ConvLocal { id: string; codigo: string; criadaPorMim: boolean; criadaPremium: boolean; lidaAte: string | null; msgs: { id: string; minha: boolean; texto: string; criado: string; apagada: boolean }[] }
interface Guardado { convs: ConvLocal[]; enviadas: number[]; denuncias: { codigo: string; mensagem?: string; motivo: string; criado: string }[] }
type Mem = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Prévia: Ana (conversa que EU comecei, 2 não lidas) e Bruno (conversa que o Bruno, Premium, começou, 1 não lida). */
export function inicialChat(agora = Date.now()): Guardado {
  const t = (min: number) => new Date(agora - min * 60_000).toISOString();
  const m = (id: string, minha: boolean, texto: string, min: number) => ({ id: `seed-${id}`, minha, texto, criado: t(min), apagada: false });
  return {
    enviadas: [],
    denuncias: [],
    convs: [
      { id: "c-ana", codigo: "a1b2c3d4", criadaPorMim: true, criadaPremium: true, lidaAte: t(1500), msgs: [
        m("a1", true, "Paz do Senhor, Ana! Vi que você chegou aos 30 dias. Parabéns!", 1700),
        m("a2", false, "Amém, irmão! Obrigada 🙏 Está sendo um tempo lindo com a Palavra.", 1650),
        m("a3", true, "Que Deus continue te fortalecendo.", 1620),
        m("a4", false, "Hoje o devocional falou direto ao meu coração.", 45),
        m("a5", false, "Você leu o de hoje? Salmo 23. Vale muito a pena 🔥", 20),
      ] },
      { id: "c-bruno", codigo: "b2c3d4e5", criadaPorMim: false, criadaPremium: true, lidaAte: t(300), msgs: [
        m("b1", false, "Oi! Vamos fazer a jornada juntos? Assim um lembra o outro.", 400),
        m("b2", true, "Vamos sim! Combinado.", 380),
        m("b3", false, "Acendi a chama hoje cedo. E você?", 8),
      ] },
    ],
  };
}

export function criarChatLocal(chave: string, opcoes: { storage?: Mem; amigos: ArmazemAmigos; premium: boolean | (() => boolean); semear?: boolean; agora?: () => number }): ArmazemChat & { dev: { zerar(): void; semear(): void } } {
  const k = `chama-acesa:chat:v1:${chave}`;
  const st: Mem | undefined = opcoes.storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  const agora = () => (opcoes.agora ?? Date.now)();
  const premium = () => (typeof opcoes.premium === "function" ? opcoes.premium() : opcoes.premium);
  const vazio = (): Guardado => ({ convs: [], enviadas: [], denuncias: [] });
  const ler = (): Guardado => {
    try {
      const b = st?.getItem(k);
      if (b) return { ...vazio(), ...(JSON.parse(b) as Partial<Guardado>) };
    } catch { /* corrompido: recomeça */ }
    return opcoes.semear ? inicialChat(agora()) : vazio();
  };
  const gravar = (g: Guardado) => { try { st?.setItem(k, JSON.stringify(g)); } catch { /* sem espaço */ } };

  /** Só amigo mútuo sem bloqueio (a lista local já esconde bloqueados). */
  const amigoPorCodigo = async (codigo: string): Promise<PessoaChat> => {
    const l = await opcoes.amigos.lista();
    const p = l.seguindo.find((x) => x.codigo === codigo);
    if (!p || p.relacao !== "amigos") throw new Error(MENSAGEM_SEM_CHAT["nao-amigos"]);
    return { codigo: p.codigo, nome: p.nome, foto: p.foto };
  };
  const gratis = () => REGRA_CHAT === "premium_inicia" && !premium();
  const infoLimite = (g: Guardado): InfoLimite | undefined => (gratis() ? situacaoLimite(g.enviadas, agora(), true) : undefined);
  const pode = (c: ConvLocal | undefined) => podeEnviarPorPremium(REGRA_CHAT, { premium: premium(), conversaExiste: Boolean(c), criadaPorMim: c?.criadaPorMim ?? true, criadaPremium: c?.criadaPremium ?? false });
  const msgDe = (m: ConvLocal["msgs"][number]): MensagemChat => ({ id: m.id, minha: m.minha, texto: m.apagada ? "" : m.texto, criado: m.criado, apagada: m.apagada });

  return {
    async conversas() {
      const g = ler();
      const l = await opcoes.amigos.lista();
      const itens = g.convs.flatMap((c) => {
        const p = l.seguindo.find((x) => x.codigo === c.codigo);
        if (!p || p.relacao !== "amigos") return [];
        const u = c.msgs[c.msgs.length - 1];
        return [{ id: c.id, com: { codigo: p.codigo, nome: p.nome, foto: p.foto }, ultima: u ? (u.apagada ? "Mensagem apagada" : previaTexto(u.texto)) : null, ultimaEm: u?.criado ?? null, ultimaMinha: Boolean(u?.minha), naoLidas: contarNaoLidas(c.msgs.map((m) => ({ autor: m.minha ? "eu" : "outro", criado: m.criado, apagada: m.apagada })), "eu", c.lidaAte) }];
      });
      return { itens: ordenarConversas(itens), naoLidasTotal: totalNaoLidas(itens), podeIniciar: podeIniciarConversa(REGRA_CHAT, premium()) };
    },
    async mensagens({ codigo, depois, antes }) {
      const com = await amigoPorCodigo(codigo);
      const g = ler();
      const c = g.convs.find((x) => x.codigo === codigo);
      let msgs = (c?.msgs ?? []).map(msgDe);
      let maisAntigas = false;
      if (depois) msgs = msgs.filter((m) => m.criado > depois);
      else {
        if (antes) msgs = msgs.filter((m) => m.criado < antes);
        maisAntigas = msgs.length > 40;
        msgs = msgs.slice(-40);
      }
      const ok = pode(c);
      const pag: PaginaMensagens = { itens: msgs, cursor: msgs.length ? msgs[msgs.length - 1].criado : depois ?? null, maisAntigas, conversa: c?.id ?? null, com, podeEnviar: ok.ok, ...(ok.ok ? {} : { motivo: ok.motivo }), limite: infoLimite(g) };
      return pag;
    },
    async enviar({ codigo, texto, cid }) {
      await amigoPorCodigo(codigo);
      const t = validarTexto(texto);
      if (!t.ok) throw new Error(t.erro);
      const g = ler();
      let c = g.convs.find((x) => x.codigo === codigo);
      const repetida = c?.msgs.find((m) => m.id === cid);
      if (repetida) return { mensagem: msgDe(repetida), podeEnviar: true, limite: infoLimite(g) };
      if (!pode(c).ok) throw new Error("Assine o Premium para enviar mensagens.");
      const lim = checarLimiteEnvio(g.enviadas, agora(), gratis());
      if (!lim.ok) throw new Error(lim.erro);
      if (!c) { c = { id: `c-${codigo}`, codigo, criadaPorMim: true, criadaPremium: premium(), lidaAte: null, msgs: [] }; g.convs.push(c); }
      const nova = { id: cid, minha: true, texto: t.texto, criado: new Date(agora()).toISOString(), apagada: false };
      c.msgs.push(nova);
      c.lidaAte = nova.criado;
      g.enviadas = [...g.enviadas.filter((m) => agora() - m < 48 * 3600_000), agora()];
      gravar(g);
      return { mensagem: msgDe(nova), podeEnviar: pode(c).ok, limite: infoLimite(g) };
    },
    async marcarLida(codigo) {
      const g = ler();
      const c = g.convs.find((x) => x.codigo === codigo);
      if (!c) return;
      c.lidaAte = c.msgs.length ? c.msgs[c.msgs.length - 1].criado : new Date(agora()).toISOString();
      gravar(g);
    },
    async denunciar({ codigo, mensagem, motivo }) {
      await amigoPorCodigo(codigo);
      const g = ler();
      g.denuncias.push({ codigo, mensagem, motivo, criado: new Date(agora()).toISOString() });
      gravar(g);
    },
    async apagarMinha(mensagem) {
      const g = ler();
      const m = g.convs.flatMap((c) => c.msgs).find((x) => x.id === mensagem);
      if (!m || !m.minha) throw new Error("Só dá para apagar as suas mensagens.");
      m.apagada = true;
      gravar(g);
    },
    async naoLidas() { return (await this.conversas()).naoLidasTotal; },
    dev: {
      zerar() { st?.removeItem(k); },
      semear() { gravar(inicialChat(agora())); },
    },
  };
}


