// Duelo da Palavra: passo a passo do duelo, sem saber de banco nem de aviso (recebe os dois prontos). Assim o mesmo código
// roda no servidor (duelo-servidor.ts), na bancada (amigo simulado) e nos testes com duas pessoas.
import {
  CONTAGEM_MS, MAX_ENVIADOS, MAX_SEM_RESPOSTA, VIVOS, fechar, juntarEscolhas, ladoDe, outroDe, placarDe, podeComecar, podeFechar, resultadoPara, textoAceitou, textoChamado, venceu, visao,
  type Duelo, type PainelDuelos, type PessoaDuelo, type StatusDuelo, type VisaoDuelo,
} from "./duelo.ts";
import type { Pergunta } from "./pratica.ts";

export class ErroDuelo extends Error {}

/** Só grava se a linha ainda estiver assim (quem chega depois perde a corrida e relê). */
export interface Condicao { status: StatusDuelo; respostas?: { lado: "a" | "b"; eram: (number | null)[] } }

export interface BancoDuelos {
  ler(id: string): Promise<Duelo | null>;
  vivosDe(eu: string): Promise<Duelo[]>;
  /** Duelos terminados mais recentes da pessoa. */
  fimDe(eu: string, limite: number): Promise<Duelo[]>;
  /** Duelos encerrados da dupla, do mais novo para o mais velho. */
  daDupla(eu: string, outro: string): Promise<Duelo[]>;
  /** null = já existe um duelo vivo entre os dois. */
  criar(d: Pick<Duelo, "a" | "b" | "perguntas" | "a_viu">): Promise<Duelo | null>;
  /** Linha atualizada, ou null se a condição não valia mais. */
  mudar(id: string, se: Condicao, novo: Partial<Duelo>): Promise<Duelo | null>;
}

export interface DepsDuelo {
  banco: BancoDuelos;
  agora(): number;
  /** Amizade aceita dos dois lados e sem bloqueio; null = não é amigo. */
  amigoPorCodigo(eu: string, codigo: string): Promise<string | null>;
  ehAmigo(eu: string, outro: string): Promise<boolean>;
  pessoas(ids: string[]): Promise<Map<string, PessoaDuelo>>;
  sortear(vistos: Record<string, number>): Pergunta[];
  avisar(para: string, msg: { titulo: string; corpo: string }, dueloId: string): Promise<void>;
}

export function criarServicoDuelo(x: DepsDuelo) {
  const iso = (t: number) => new Date(t).toISOString();

  const meu = async (eu: string, id: string): Promise<Duelo> => {
    const d = await x.banco.ler(id);
    if (!d || !ladoDe(d, eu)) throw new ErroDuelo("Duelo não encontrado.");
    return d;
  };

  const mudar = async (d: Duelo, novo: Partial<Duelo>, respostas?: Condicao["respostas"]): Promise<Duelo> =>
    (await x.banco.mudar(d.id, { status: d.status, respostas }, novo)) ?? (await x.banco.ler(d.id)) ?? d;

  /** Leva o duelo adiante conforme o relógio: vence o convite, começa quando os dois estão, fecha quando acaba. */
  const andar = async (d: Duelo): Promise<Duelo> => {
    const t = x.agora();
    if (venceu(d, t)) return mudar(d, { status: "expirado", fim_em: iso(t) });
    if (podeComecar(d, t)) return mudar(d, { status: "ativo", inicio_em: iso(t + CONTAGEM_MS) });
    if (podeFechar(d, t)) return mudar(d, { status: "fim", fim_em: iso(t), ...fechar(d) });
    return d;
  };

  const ver = async (d: Duelo, eu: string): Promise<VisaoDuelo> => {
    const outro = outroDe(d, eu);
    const [ps, dupla] = await Promise.all([x.pessoas([outro]), d.status === "fim" ? x.banco.daDupla(eu, outro) : null]);
    const com = ps.get(outro) ?? { codigo: "", nome: "Seu amigo", foto: null };
    return visao(d, eu, com, x.agora(), dupla ? placarDe(dupla.filter((i) => i.status === "fim"), eu) : null);
  };

  const nomeDe = async (id: string) => (await x.pessoas([id])).get(id)?.nome ?? "Seu amigo";

  const aceitar = async (d: Duelo, eu: string): Promise<Duelo> => {
    const t = x.agora();
    const r = await x.banco.mudar(d.id, { status: "pendente" }, { status: "sala", aceito_em: iso(t), b_viu: iso(t) });
    if (!r) return meu(eu, d.id);
    await x.avisar(d.a, textoAceitou(await nomeDe(eu)), d.id);
    return r;
  };

  return {
    async painel(eu: string): Promise<PainelDuelos> {
      const [vivos, fins] = await Promise.all([x.banco.vivosDe(eu), x.banco.fimDe(eu, 5)]);
      const andados = await Promise.all(vivos.map(andar));
      const ps = await x.pessoas([...andados, ...fins].map((d) => outroDe(d, eu)));
      const p: PainelDuelos = { recebidos: [], enviados: [], prontos: [], ultimos: [] };
      for (const d of andados) {
        const com = ps.get(outroDe(d, eu));
        if (!com) continue;
        if (d.status === "pendente") (d.a === eu ? p.enviados : p.recebidos).push({ id: d.id, com });
        else if (d.status === "sala" || d.status === "ativo") p.prontos.push({ id: d.id, com });
      }
      for (const d of fins) {
        const com = ps.get(outroDe(d, eu));
        const [meus, dele] = d.a === eu ? [d.acertos_a, d.acertos_b] : [d.acertos_b, d.acertos_a];
        if (com) p.ultimos.push({ id: d.id, com, meus: meus ?? 0, dele: dele ?? 0, resultado: resultadoPara(d, eu) });
      }
      return p;
    },

    async convidar(eu: string, codigo: string): Promise<VisaoDuelo> {
      const outro = await x.amigoPorCodigo(eu, codigo);
      if (!outro || outro === eu) throw new ErroDuelo("Só dá para duelar com quem já é seu amigo no app.");
      const meus = await Promise.all((await x.banco.vivosDe(eu)).map(andar));
      // Já existe entre os dois: se foi ele quem chamou, chamar de volta é aceitar.
      const entrar = async (d: Duelo) => ver(d.status === "pendente" && d.b === eu ? await aceitar(d, eu) : d, eu);
      const existe = meus.find((d) => VIVOS.includes(d.status) && outroDe(d, eu) === outro);
      if (existe) return entrar(existe);
      if (meus.filter((d) => d.status === "pendente" && d.a === eu).length >= MAX_ENVIADOS) throw new ErroDuelo(`Você já tem ${MAX_ENVIADOS} convites esperando resposta. Aguarde ou cancele algum.`);
      const antes = await x.banco.daDupla(eu, outro);
      const t = x.agora();
      const semResposta = antes.filter((d) => d.a === eu && d.status !== "fim" && t - Date.parse(d.criado) < 24 * 3600_000).length;
      if (semResposta >= MAX_SEM_RESPOSTA) throw new ErroDuelo("Seu amigo não respondeu aos últimos convites. Tente de novo amanhã.");
      // Versículos que a dupla já viu nos últimos duelos ficam para o fim da fila.
      const vistos: Record<string, number> = {};
      for (const d of antes.slice(0, 8)) for (const q of d.perguntas) vistos[q.id] = (vistos[q.id] ?? 0) + 1;
      const perguntas = x.sortear(vistos);
      if (!perguntas.length) throw new ErroDuelo("Ainda não há versículos para o duelo.");
      const novo = await x.banco.criar({ a: eu, b: outro, perguntas, a_viu: iso(t) });
      if (!novo) {
        const dele = (await x.banco.vivosDe(eu)).find((d) => outroDe(d, eu) === outro);
        if (dele) return entrar(dele);
        throw new ErroDuelo("Não deu certo agora. Tente de novo.");
      }
      await x.avisar(outro, textoChamado(await nomeDe(eu)), novo.id);
      return ver(novo, eu);
    },

    async responder(eu: string, id: string, aceita: boolean): Promise<VisaoDuelo> {
      const d = await andar(await meu(eu, id));
      if (d.status === "expirado") throw new ErroDuelo("Esse convite venceu. Chame seu amigo para outro duelo.");
      if (d.b !== eu || d.status !== "pendente") return ver(d, eu);
      if (!aceita) return ver(await mudar(d, { status: "recusado", fim_em: iso(x.agora()) }), eu);
      if (!(await x.ehAmigo(eu, d.a))) throw new ErroDuelo("Só dá para duelar com quem já é seu amigo no app.");
      return ver(await aceitar(d, eu), eu);
    },

    /** Desistir do convite ou sair da sala. Depois que o duelo começou, não cancela: quem sai deixa de responder. */
    async cancelar(eu: string, id: string): Promise<VisaoDuelo> {
      const d = await meu(eu, id);
      if (d.status !== "pendente" && d.status !== "sala") return ver(d, eu);
      return ver(await mudar(d, { status: d.status === "pendente" && d.b === eu ? "recusado" : "cancelado", fim_em: iso(x.agora()) }), eu);
    },

    async sincronizar(eu: string, id: string, escolhas: unknown): Promise<VisaoDuelo> {
      let d = await meu(eu, id);
      const t = x.agora();
      if (VIVOS.includes(d.status) && !venceu(d, t)) {
        const lado = ladoDe(d, eu) as "a" | "b";
        const eram = lado === "a" ? d.respostas_a : d.respostas_b;
        const valendo = d.status === "ativo" && d.inicio_em !== null && t >= Date.parse(d.inicio_em) && !podeFechar(d, t);
        const novas = valendo ? juntarEscolhas(eram, escolhas, d.perguntas) : eram;
        const viu = lado === "a" ? d.a_viu : d.b_viu;
        const mudou = novas.length > eram.length;
        // Presença: grava no máximo a cada 4 s (a tela pergunta a cada 1,5 s).
        if (mudou || !viu || t - Date.parse(viu) > 4_000) {
          const novo: Partial<Duelo> = lado === "a" ? { a_viu: iso(t) } : { b_viu: iso(t) };
          if (mudou) Object.assign(novo, lado === "a" ? { respostas_a: novas } : { respostas_b: novas });
          d = await mudar(d, novo, mudou ? { lado, eram } : undefined);
        }
      }
      return ver(await andar(d), eu);
    },
  };
}
