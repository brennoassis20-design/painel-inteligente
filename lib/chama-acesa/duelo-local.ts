// Duelo na bancada: o mesmo passo a passo do servidor, com banco na memória e um amigo simulado
// (aceita em 3 s, responde em 3 a 9 s e acerta cerca de 6 em cada 10).
import { PERGUNTAS_DUELO, VIVOS, outroDe, type ArmazemDuelos, type Duelo, type Escolhas, type PessoaDuelo } from "./duelo.ts";
import { criarServicoDuelo, type BancoDuelos } from "./duelo-servico.ts";
import { montarSessao, type Versiculo } from "./pratica.ts";

/** Banco na memória com as mesmas condições do de verdade (também usado nos testes). */
export function bancoNaMemoria(agora: () => number = () => Date.now()): BancoDuelos & { linhas: Duelo[] } {
  const linhas: Duelo[] = [];
  const copia = (d: Duelo | undefined) => (d ? structuredClone(d) : null);
  const meus = (eu: string) => linhas.filter((d) => d.a === eu || d.b === eu).sort((x, y) => Date.parse(y.criado) - Date.parse(x.criado));
  return {
    linhas,
    ler: async (id) => copia(linhas.find((d) => d.id === id)),
    vivosDe: async (eu) => structuredClone(meus(eu).filter((d) => VIVOS.includes(d.status))),
    fimDe: async (eu, n) => structuredClone(meus(eu).filter((d) => d.status === "fim").slice(0, n)),
    daDupla: async (eu, outro) => structuredClone(meus(eu).filter((d) => outroDe(d, eu) === outro && !VIVOS.includes(d.status))),
    async criar(d) {
      if (meus(d.a).some((x) => outroDe(x, d.a) === d.b && VIVOS.includes(x.status))) return null;
      const novo: Duelo = { id: `duelo-${linhas.length + 1}`, status: "pendente", respostas_a: [], respostas_b: [], b_viu: null, acertos_a: null, acertos_b: null, vencedor: null, criado: new Date(agora()).toISOString(), aceito_em: null, inicio_em: null, fim_em: null, ...structuredClone(d) };
      linhas.push(novo);
      return copia(novo);
    },
    async mudar(id, se, novo) {
      const d = linhas.find((x) => x.id === id);
      if (!d || d.status !== se.status) return null;
      if (se.respostas && JSON.stringify(se.respostas.lado === "a" ? d.respostas_a : d.respostas_b) !== JSON.stringify(se.respostas.eram)) return null;
      Object.assign(d, structuredClone(novo));
      return copia(d);
    },
  };
}

export function criarDuelosLocal(x: { versiculos: () => Promise<Versiculo[]>; amigos: () => Promise<PessoaDuelo[]> }): ArmazemDuelos & { dev: { receber(): Promise<void> } } {
  const EU = "eu";
  const banco = bancoNaMemoria();
  let amigos: PessoaDuelo[] = [];
  let versiculos: Versiculo[] = [];
  const preparar = async () => { [amigos, versiculos] = await Promise.all([x.amigos(), x.versiculos()]); };
  const s = criarServicoDuelo({
    banco,
    agora: () => Date.now(),
    amigoPorCodigo: async (eu, codigo) => (eu === EU && amigos.some((p) => p.codigo === codigo) ? codigo : null),
    ehAmigo: async () => true,
    pessoas: async (ids) => new Map(ids.flatMap((i) => { const p = amigos.find((y) => y.codigo === i); return p ? [[i, p] as const] : []; })),
    sortear: (vistos) => montarSessao(versiculos, vistos, Math.random, PERGUNTAS_DUELO),
    avisar: async () => undefined,
  });
  const roteiros = new Map<string, { quando: number[]; escolhas: Escolhas }>();
  const moverAmigo = async (id: string) => {
    const d = await banco.ler(id);
    if (!d) return;
    const amigo = outroDe(d, EU);
    const t = Date.now();
    if (d.status === "pendente" && d.b === amigo && t - Date.parse(d.criado) > 3_000) await s.responder(amigo, id, true);
    else if (d.status === "sala") await s.sincronizar(amigo, id, []);
    else if (d.status === "ativo" && d.inicio_em) {
      if (!roteiros.has(id)) {
        let soma = Date.parse(d.inicio_em);
        roteiros.set(id, { quando: d.perguntas.map(() => (soma += 3_000 + Math.random() * 6_000)), escolhas: d.perguntas.map((q) => (Math.random() < 0.6 ? q.correta : (q.correta + 1) % q.opcoes.length)) });
      }
      const r = roteiros.get(id) as { quando: number[]; escolhas: Escolhas };
      await s.sincronizar(amigo, id, r.escolhas.slice(0, r.quando.filter((q) => q <= t).length));
    }
  };
  return {
    async painel() { await preparar(); return s.painel(EU); },
    async convidar(codigo) { await preparar(); return s.convidar(EU, codigo); },
    responder: (id, aceitar) => s.responder(EU, id, aceitar),
    cancelar: (id) => s.cancelar(EU, id),
    async sincronizar(id, escolhas) { await moverAmigo(id); return s.sincronizar(EU, id, escolhas); },
    dev: {
      /** Um amigo chama você. */
      async receber() {
        await preparar();
        if (amigos[0]) await banco.criar({ a: amigos[0].codigo, b: EU, perguntas: montarSessao(versiculos, {}, Math.random, PERGUNTAS_DUELO), a_viu: new Date().toISOString() });
      },
    },
  };
}
