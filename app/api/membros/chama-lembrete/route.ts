import { jsonError, supabaseRest } from "@/lib/panel-server";
import { areaUrl, getArea } from "@/lib/membros";
import { pushParaUsuarios } from "@/lib/membros-avisos";
import { areaDoChama } from "@/lib/chama-acesa/acesso-regra";
import { rodarCobranca } from "@/lib/chama-acesa/cobranca";
import { carregarDias, carregarLigas, carregarMarcos, carregarTextos, carregarVersiculos } from "@/lib/chama-acesa/conteudo-servidor";
import { diasDasMetas } from "@/lib/chama-acesa/marcos";
import { HORA_VERSICULO, mensagemVersiculo, quemRecebe, extrasComAvisoNome, quemRecebeAvisoNome, quemRecebeExtras, TEXTO_AVISO_NOME, quemRecebeVersiculo, registrarEnvio, versiculoDoDia, type PerfilLembrete, type PerfilNome } from "@/lib/chama-acesa/lembretes";
import { ligaRealMinimo, type PerfilRanking } from "@/lib/chama-acesa/ranking";
import { dataSP, inicioSemana } from "@/lib/chama-acesa/regras";
import { ehDomingo, fontesDoPerfil, podeReceberVersos, quemRecebeVersosSemana, totalDoPerfil, type CandidatoVersos } from "@/lib/chama-acesa/versos-domingo";
import { diasJornadaEmLote, gravarVersosSemana, lidosEmLote } from "@/lib/chama-acesa/versos-servidor";
import { quemRecebeBiblia } from "@/lib/chama-acesa/biblia-estudo";
import { rodarVolta } from "@/lib/chama-acesa/volta-servidor";
import { perfisComLembreteBiblia } from "@/lib/chama-acesa/persistencia-biblia";

export const maxDuration = 60;

// Lembretes do Chama Acesa. PRECISA SER CHAMADO DE HORA EM HORA (cron externo ou Vercel Pro: "0 * * * *").
// Ainda NÃO está em vercel.json de propósito. Mesmo segredo dos outros crons (CRON_SECRET).
// A cada hora: (1) lembrete da hora escolhida pela pessoa (só quem não completou o dia) e o das 21h (São Paulo): quem não fez
// recebe o de risco, quem já fez recebe o do dia seguinte (noite_feito); categoria e texto sorteados pela situação (lembretes-textos.json); (2) na hora CHAMA_COBRANCA_HORA (padrão 10), a
// cobrança do dia 4 (push + e-mail) para quem completou o dia 3 ontem e não comprou. (3) Lembrete da LEITURA DA BÍBLIA, no horário que
// a pessoa escolheu na aba Bíblia (separado do lembrete da jornada; não manda se já leu hoje; erro aqui nunca derruba os outros). ?dry=1 só conta e mostra a prévia; ?hora=07 força a hora.
// (6) Domingo 20h (reserva 22h): aviso \"Palavra no coração\" (versos-domingo.ts), 1 por semana.
// (5) Toda hora, avisos extras (lembretes.ts: avisoExtra) para quem tem aparelho inscrito; ?extras_todos=1 com dry inclui todos na prévia.
// (4) Às 12h (CHAMA_VERSICULO_HORA) o versículo do dia para quem abriu o app nos últimos 14 dias; ?versiculo=1 força.
// Aceita o CRON_SECRET (crons da Vercel) ou o CHAMA_CRON_SECRET, próprio do timer da VPS: o CRON_SECRET é variável
// sensível na Vercel e não sai em `vercel env pull`, então a VPS usa uma senha só dela.
function authorized(request: Request) {
  const secrets = [process.env.CRON_SECRET, process.env.CHAMA_CRON_SECRET].map((s) => s?.trim()).filter(Boolean);
  if (!secrets.length) return false;
  const bearer = (request.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1];
  const query = new URL(request.url).searchParams.get("secret");
  return secrets.some((secret) => bearer === secret || query === secret);
}

export async function GET(request: Request) {
  if (!authorized(request)) return jsonError("Não autorizado.", 401);
  try {
    const params = new URL(request.url).searchParams;
    const dry = params.get("dry") === "1";
    const hora = params.get("hora") || new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }).format(new Date()).slice(0, 2);
    if (!/^([01]\d|2[0-3])$/.test(hora)) return jsonError("Hora inválida.", 400);
    const hoje = dataSP();
    const area = await getArea(areaDoChama());
    const textos = carregarTextos();
    const perfis = await supabaseRest<(PerfilLembrete & { inicio?: string | null; praticas?: Record<string, number> | null; extras?: CandidatoVersos["extras"] })[]>(
      `/chama_perfil?area_id=eq.${area.id}&select=user_id,nome,nome_exibicao,chama_atual,maior_chama,ultima_data,ultimo_acesso,horario_lembrete,dias_feitos,xp_semana,liga,lembretes_hist,inicio,praticas,extras`,
    );
    // Liga igual à do app (real ou mista). Se a leitura falhar, o lembrete segue com a liga fictícia.
    const liga = await supabaseRest<PerfilRanking[]>(
      `/chama_perfil?area_id=eq.${area.id}&ultimo_acesso=gte.${inicioSemana(hoje)}&select=user_id,nome,nome_exibicao,foto_url,mostrar_no_ranking,xp_semana,liga&limit=5000`,
    ).then((p) => ({ perfis: p, minimo: ligaRealMinimo() })).catch((e) => { console.error("chama-lembrete liga", e instanceof Error ? e.message.slice(0, 200) : e); return undefined; });
    const entregas = quemRecebe(perfis, hora, hoje, textos, carregarLigas(), diasDasMetas(carregarMarcos()), liga);
    let enviados = 0;
    if (!dry) {
      for (const { perfil, mensagem } of entregas) {
        enviados += await pushParaUsuarios(area.id, [perfil.user_id], { title: mensagem.titulo, body: mensagem.corpo, url: `${areaUrl(area)}/?app=1`, tag: "chama-lembrete" });
        await supabaseRest(`/chama_perfil?user_id=eq.${perfil.user_id}`, {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ lembretes_hist: registrarEnvio(perfil.lembretes_hist ?? {}, mensagem.chave, hoje) }),
        });
      }
    }
    // Avisos extras (tá tranquilo, alguém passou você na liga, último dia da liga): só para quem tem aparelho inscrito.
    const extrasIds: string[] = [];
    let extras: { alvos: number; enviados: number; previa?: { categoria: string; titulo: string; corpo: string }[]; erro?: string } = { alvos: 0, enviados: 0 };
    try {
      const subs = await supabaseRest<{ user_id: string }[]>(`/mp_push_subs?area_id=eq.${area.id}&select=user_id`);
      const comAparelho = new Set(subs.map((s) => s.user_id));
      if (params.get("extras_todos") === "1" && dry) perfis.forEach((p) => comAparelho.add(p.user_id));
      // No máximo um aviso por hora: quem já recebeu o da manhã/noite agora fica fora dos extras.
      const jaRecebeu = new Set(entregas.map((x) => x.perfil.user_id));
      const elegiveis = perfis.filter((p) => comAparelho.has(p.user_id) && !jaRecebeu.has(p.user_id));
      const ids = elegiveis.map((p) => p.user_id).filter((id) => /^[0-9a-f-]{36}$/i.test(id));
      const concluidos: Record<string, string> = {};
      if (ids.length) {
        const dias = await supabaseRest<{ user_id: string; atualizado: string }[]>(`/chama_dias?concluido_em=eq.${hoje}&user_id=in.(${ids.join(",")})&select=user_id,atualizado`);
        for (const d of dias) if (!concluidos[d.user_id] || d.atualizado > concluidos[d.user_id]) concluidos[d.user_id] = d.atualizado;
      }
      const lista = quemRecebeExtras(elegiveis, hora, hoje, Date.now(), concluidos, textos, carregarLigas(), liga);
      extras = { alvos: lista.length, enviados: 0 };
      lista.forEach((x) => extrasIds.push(x.perfil.user_id));
      if (dry) extras.previa = lista.slice(0, 20).map((x) => ({ categoria: x.mensagem.categoria, titulo: x.mensagem.titulo, corpo: x.mensagem.corpo }));
      else {
        for (const { perfil, mensagem } of lista) {
          extras.enviados += await pushParaUsuarios(area.id, [perfil.user_id], { title: mensagem.titulo, body: mensagem.corpo, url: `${areaUrl(area)}/?app=1`, tag: `chama-${mensagem.categoria}` });
          await supabaseRest(`/chama_perfil?user_id=eq.${perfil.user_id}`, {
            method: "PATCH",
            headers: { Prefer: "return=minimal" },
            body: JSON.stringify({ lembretes_hist: registrarEnvio(perfil.lembretes_hist ?? {}, mensagem.chave, hoje) }),
          });
        }
      }
    } catch (e) {
      console.error("chama-lembrete-extras", e);
      extras = { alvos: 0, enviados: 0, erro: e instanceof Error ? e.message.slice(0, 200) : "erro" };
    }
    // Aviso do nome: quem aparece como "Membro" (sem nome nem foto de identificação). Máx. 1 a cada 3 dias e 3 no total (contagem em chama_perfil.extras.avisoNome);
    // 1 aviso por hora (quem já recebeu outro aqui fica de fora). Toque no aviso abre direto o passo do nome (?nome=1). Bloco isolado.
    let avisoNome: { alvos: number; enviados: number; erro?: string } = { alvos: 0, enviados: 0 };
    try {
      const subs = await supabaseRest<{ user_id: string }[]>(`/mp_push_subs?area_id=eq.${area.id}&select=user_id`);
      const jaAvisados = new Set([...entregas.map((x) => x.perfil.user_id), ...extrasIds]);
      const lista = quemRecebeAvisoNome(perfis as unknown as PerfilNome[], hora, hoje, new Set(subs.map((s) => s.user_id)), jaAvisados);
      avisoNome = { alvos: lista.length, enviados: 0 };
      lista.forEach((x) => extrasIds.push(x.user_id)); // os avisos seguintes (versos, Bíblia) também respeitam 1 por hora
      if (!dry) {
        for (const p of lista) {
          avisoNome.enviados += await pushParaUsuarios(area.id, [p.user_id], { title: TEXTO_AVISO_NOME.titulo, body: TEXTO_AVISO_NOME.corpo, url: `${areaUrl(area)}/?app=1&nome=1`, tag: "chama-nome" });
          await supabaseRest(`/chama_perfil?user_id=eq.${p.user_id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ extras: extrasComAvisoNome(p.extras as never, hoje) }) });
        }
      }
    } catch (e) {
      console.error("chama-lembrete-nome", e);
      avisoNome = { alvos: 0, enviados: 0, erro: e instanceof Error ? e.message.slice(0, 200) : "erro" };
    }
    // Lembrete da leitura bíblica: bloco isolado (antes da migration banco-biblia-estudo.sql a tabela não existe; segue tudo normal).
    let biblia: { alvos: number; enviados: number; erro?: string; previa?: { titulo: string; corpo: string }[]; ids: string[] } = { alvos: 0, enviados: 0, ids: [] };
    try {
      const entregasBiblia = quemRecebeBiblia(await perfisComLembreteBiblia(area.id), hora, hoje);
      biblia = { alvos: entregasBiblia.length, enviados: 0, ids: entregasBiblia.map((x) => x.perfil.user_id) };
      if (dry) biblia.previa = entregasBiblia.slice(0, 10).map((e) => e.mensagem);
      else {
        for (const { perfil, mensagem } of entregasBiblia) {
          biblia.enviados += await pushParaUsuarios(area.id, [perfil.user_id], { title: mensagem.titulo, body: mensagem.corpo, url: `${areaUrl(area)}/?app=1`, tag: "chama-biblia" });
        }
      }
    } catch (e) {
      console.error("chama-lembrete-biblia", e);
      biblia = { alvos: 0, enviados: 0, ids: [], erro: e instanceof Error ? e.message.slice(0, 200) : "erro" };
    }
    // "Palavra no coração" (domingo, 20h; reserva 22h): versículos da semana e desde o início, só para quem tem aparelho,
    // abriu o app nos últimos 7 dias e tem 10+. Nunca na mesma hora de outro aviso (manhã/noite, extras, Bíblia): nesse caso tenta às 22h.
    let versos: { alvos: number; enviados: number; erro?: string; previa?: { categoria: string; titulo: string; corpo: string }[] } = { alvos: 0, enviados: 0 };
    try {
      const jaNaHora = new Set<string>([...entregas.map((x) => x.perfil.user_id), ...extrasIds, ...biblia.ids]);
      const pre = perfis.filter((p) => podeReceberVersos(p, Number(hora), hoje, jaNaHora));
      if (pre.length) {
        const subs = await supabaseRest<{ user_id: string }[]>(`/mp_push_subs?area_id=eq.${area.id}&select=user_id`);
        const comAparelho = new Set(subs.map((s) => s.user_id));
        if (params.get("extras_todos") === "1" && dry) perfis.forEach((p) => comAparelho.add(p.user_id));
        const cand = pre.filter((p) => comAparelho.has(p.user_id));
        const ids = cand.map((p) => p.user_id);
        const [lidos, jornada] = ids.length ? await Promise.all([lidosEmLote(ids), diasJornadaEmLote(ids)]) : [new Map(), new Map()];
        const refPorDia: Record<number, string> = {};
        for (const d of carregarDias().dias) refPorDia[d.dia] = d.referencia;
        const comTotal: CandidatoVersos[] = cand.map((p) => ({ ...p, total: totalDoPerfil(fontesDoPerfil(p, jornada.get(p.user_id) ?? [], refPorDia, lidos.get(p.user_id) ?? {})) }));
        const lista = quemRecebeVersosSemana(comTotal, hora, hoje, textos, jaNaHora);
        versos = { alvos: lista.length, enviados: 0 };
        if (dry) versos.previa = lista.slice(0, 10).map((x) => ({ categoria: x.mensagem.categoria, titulo: x.mensagem.titulo, corpo: x.mensagem.corpo }));
        else {
          for (const { perfil, mensagem } of lista) {
            const n = await pushParaUsuarios(area.id, [perfil.user_id], { title: mensagem.titulo, body: mensagem.corpo, url: `${areaUrl(area)}/?app=1`, tag: "chama-versos-semana" });
            versos.enviados += n;
            if (n > 0) await gravarVersosSemana(perfil.user_id, hoje, (perfil as CandidatoVersos).total, mensagem.chave, perfil.lembretes_hist ?? {});
          }
        }
      }
    } catch (e) {
      console.error("chama-lembrete-versos", e);
      versos = { alvos: 0, enviados: 0, erro: e instanceof Error ? e.message.slice(0, 200) : "erro" };
    }
    // Versículo do meio-dia (CHAMA_VERSICULO_HORA, padrão 12): o mesmo para todos, a quem abriu o app nos últimos 14 dias.
    let versiculo: { alvos: number; enviados: number; previa?: { titulo: string; corpo: string } } = { alvos: 0, enviados: 0 };
    const horaVersiculo = String(process.env.CHAMA_VERSICULO_HORA || HORA_VERSICULO).padStart(2, "0");
    if (hora === horaVersiculo || params.get("versiculo") === "1") {
      const v = versiculoDoDia(carregarVersiculos(), hoje);
      const alvos = v ? quemRecebeVersiculo(perfis, hoje) : [];
      versiculo = { alvos: alvos.length, enviados: 0 };
      if (v && dry) versiculo.previa = mensagemVersiculo(v);
      else if (v && alvos.length) {
        const m = mensagemVersiculo(v);
        versiculo.enviados = await pushParaUsuarios(area.id, alvos.map((p) => p.user_id), { title: m.titulo, body: m.corpo, url: `${areaUrl(area)}/?app=1`, tag: "chama-versiculo" });
      }
    }
    // E-mails de volta (volta.ts): às 9h, para quem está há mais de 3 dias sem abrir. Bloco isolado; a chave geral fica em mp_events.
    const volta = await rodarVolta(area, hora, dry).catch((e) => { console.error("chama-volta", e instanceof Error ? e.message.slice(0, 200) : e); return { erro: "falha nos e-mails de volta" }; });
    const horaCobranca = String(process.env.CHAMA_COBRANCA_HORA || "10").padStart(2, "0");
    // Web/iPhone: cobrança do dia 4 como sempre. Quem abriu o app Android (extras.plataforma = "android") tem o núcleo grátis e é pulado dentro de rodarCobranca.
    const cobranca = hora === horaCobranca || params.get("cobranca") === "1" ? await rodarCobranca(area, hoje, textos, dry) : null;
    return Response.json({ dry, hora, alvos: entregas.length, enviados, extras, avisoNome, versos, versiculo, biblia: { ...biblia, ids: undefined }, cobranca, volta, ...(dry ? { previa: entregas.slice(0, 20).map((e) => ({ categoria: e.mensagem.categoria, titulo: e.mensagem.titulo, corpo: e.mensagem.corpo })) } : {}) });
  } catch (error) {
    console.error("chama-lembrete", error);
    return jsonError(error instanceof Error ? error.message : "Erro no lembrete.", 500);
  }
}
