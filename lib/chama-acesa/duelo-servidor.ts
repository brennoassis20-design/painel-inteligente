// Duelo da Palavra no servidor: banco (chave de serviço), amizades e avisos. Passo a passo em duelo-servico.ts.
// SQL: supabase/migrations/20270101_chama_duelos.sql.
import { supabaseRest } from "@/lib/panel-server";
import { pushParaUsuarios } from "@/lib/membros-avisos";
import { nomeCurto } from "./amigos";
import { perfisPorIds } from "./amigos-servidor";
import { carregarVersiculos } from "./conteudo-servidor";
import { PERGUNTAS_DUELO, type Duelo } from "./duelo";
import { criarServicoDuelo, type BancoDuelos } from "./duelo-servico";
import { amigosParaBrasa } from "./persistencia";
import { montarSessao } from "./pratica";

const UUID = /^[0-9a-f-]{36}$/i;
const T = "/chama_duelos";
const CAMPOS = "id,a,b,status,perguntas,respostas_a,respostas_b,a_viu,b_viu,acertos_a,acertos_b,vencedor,criado,aceito_em,inicio_em,fim_em";

function banco(areaId: number): BancoDuelos {
  const listar = (filtro: string) => supabaseRest<Duelo[]>(`${T}?area_id=eq.${areaId}&${filtro}&select=${CAMPOS}`);
  return {
    async ler(id) {
      return UUID.test(id) ? (await listar(`id=eq.${id}&limit=1`))[0] ?? null : null;
    },
    vivosDe: (eu) => listar(`status=in.(pendente,sala,ativo)&or=(a.eq.${eu},b.eq.${eu})&order=criado.desc&limit=40`),
    fimDe: (eu, limite) => listar(`status=eq.fim&or=(a.eq.${eu},b.eq.${eu})&order=fim_em.desc&limit=${limite}`),
    daDupla: (eu, outro) => listar(`status=in.(fim,recusado,cancelado,expirado)&or=(and(a.eq.${eu},b.eq.${outro}),and(a.eq.${outro},b.eq.${eu}))&order=criado.desc&limit=300`),
    async criar(d) {
      try {
        const l = await supabaseRest<Duelo[]>(`${T}?select=${CAMPOS}`, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ area_id: areaId, ...d }) });
        return l[0] ?? null;
      } catch (e) {
        if (e instanceof Error && /duplicate|23505|unique/i.test(e.message)) return null;
        throw e;
      }
    },
    async mudar(id, se, novo) {
      const r = se.respostas ? `&respostas_${se.respostas.lado}=eq.${encodeURIComponent(JSON.stringify(se.respostas.eram))}` : "";
      const l = await supabaseRest<Duelo[]>(`${T}?id=eq.${id}&status=eq.${se.status}${r}&select=${CAMPOS}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify(novo) });
      return l[0] ?? null;
    },
  };
}

export function duelosDaArea(area: { id: number }, urlApp: string) {
  return criarServicoDuelo({
    banco: banco(area.id),
    agora: () => Date.now(),
    amigoPorCodigo: async (eu, codigo) => (await amigosParaBrasa(eu)).find((p) => p.codigo === codigo)?.userId ?? null,
    ehAmigo: async (eu, outro) => (await amigosParaBrasa(eu)).some((p) => p.userId === outro),
    async pessoas(ids) {
      const m = new Map();
      for (const [id, p] of await perfisPorIds(ids, area.id)) m.set(id, { codigo: p.codigo ?? "", nome: nomeCurto(p.nome_exibicao || p.nome), foto: p.foto_url });
      return m;
    },
    sortear: (vistos) => montarSessao(carregarVersiculos(), vistos, Math.random, PERGUNTAS_DUELO),
    async avisar(para, msg, id) {
      await pushParaUsuarios(area.id, [para], { title: msg.titulo, body: msg.corpo, url: `${urlApp}/?app=1&duelo=${id}`, tag: `chama-duelo-${id}` })
        .catch((e) => console.error("chama-duelo-push", e instanceof Error ? e.message.slice(0, 200) : e));
    },
  });
}
