import { OpError, areaUrl } from "@/lib/membros";
import { withUser } from "@/lib/membros-http";
import { acessoDoUsuario } from "@/lib/chama-acesa/acesso";
import { carregarAno, carregarDias, carregarLigas, carregarMarcos, carregarMissoes, carregarVersiculos } from "@/lib/chama-acesa/conteudo-servidor";
import { amigosBrasaParaTela, amigosParaBrasa, codigoDe, carregarEstado, darBrasaAoAmigo, listarAmigos, premiarConvidador, salvarEstado } from "@/lib/chama-acesa/persistencia";
import { pushParaUsuarios } from "@/lib/membros-avisos";
import { janelaDoAno } from "@/lib/chama-acesa/continuo";
import { diasLiberados, type Painel } from "@/lib/chama-acesa/painel";
import { atualizarLiga, type Linha } from "@/lib/chama-acesa/ligas";
import { carregarConta, membrosAtivos, salvarFotoAvatar, tirarFotoDoPerfil, type ContaGuardada } from "@/lib/chama-acesa/persistencia-conta";
import { deveTirarFoto, ehFotoDoPersonagem } from "@/lib/chama-acesa/conta";
import { ehPremium } from "@/lib/chama-acesa/premium";
import { ehAvatar3, normalizarAvatar3, serializarAvatar3 } from "@/lib/chama-acesa/avatar3d";
import { fotoAvatar3 } from "@/lib/chama-acesa/avatar3d-foto";
import { migrarAvataresPendentes } from "@/lib/chama-acesa/avatar3d-migrar";
import { ligaRealMinimo, outrosReais, rankingReal, type MembroRanking } from "@/lib/chama-acesa/ranking";
import { primeiroNome, temNomeUtil } from "@/lib/chama-acesa/conta";
import { diasDasMetas, marcosLiberados } from "@/lib/chama-acesa/marcos";
import { maxBrasasDoPlano } from "@/lib/chama-acesa/talentos";
import { plataformaDoRequest, type Plataforma } from "@/lib/chama-acesa/plataforma";
import { eventoDia, eventosDaTransicao } from "@/lib/chama-acesa/amigos";
import { contarPedidos, registrarEventos } from "@/lib/chama-acesa/amigos-servidor";
import { completarAoConcluir, paresCompletosRecentes } from "@/lib/chama-acesa/juntos-servidor";
import { idBauJuntos } from "@/lib/chama-acesa/juntos";
import { ofensivasParaMarcos } from "@/lib/chama-acesa/ofensiva-amigos-servidor";
import { pagarMarcos } from "@/lib/chama-acesa/ofensiva-amigos";
import { concederBauAvulso, TAMANHO_MAX_ID_BAU, type Bau } from "@/lib/chama-acesa/bau";
import { aplicarAcao, atualizarParaHoje, SORTEIOS_TOTAL, dataSP, diaAtual, horaSP, inicioSemana, registrarAcesso, type Acao, type Check, type Estado } from "@/lib/chama-acesa/regras";

// Jornada do Chama Acesa na conta de cada pessoa. As regras (chama, brasa, um dia por dia, dia 4 só com compra, XP, liga)
// rodam AQUI, no servidor, com o relógio de São Paulo; a tela só mostra. RLS: supabase/migrations/20261123_chama_acesa.sql.
type User = { id: string; email: string; name?: string };
type Area = Parameters<typeof acessoDoUsuario>[1];

async function exigir(user: { email: string }, area: Area, plataforma: Plataforma) {
  const acesso = await acessoDoUsuario(user, area, plataforma);
  if (!acesso?.app) throw new OpError("O Chama Acesa não está liberado para este e-mail.");
  return acesso;
}

// Quem está ativo na liga muda devagar: guarda a leitura por 60 s (a linha da própria pessoa sempre entra fresca).
const cacheMembros = new Map<string, { em: number; dados: MembroRanking[] | null }>();
async function membrosDaLiga(areaId: number, semana: string, indice: number) {
  const k = `${areaId}|${semana}|${indice}`;
  const c = cacheMembros.get(k);
  if (c && Date.now() - c.em < 60_000) return c.dados;
  const dados = await membrosAtivos(areaId, semana, indice);
  cacheMembros.set(k, { em: Date.now(), dados });
  if (cacheMembros.size > 200) cacheMembros.clear();
  return dados;
}

type RankingSemana = { real: Linha[] | null; outros: Linha[] | null };
const SEM_RANKING: RankingSemana = { real: null, outros: null };

/** Ranking da pessoa numa semana: `real` (liga só de membros, com o mínimo) ou `outros` (abaixo do mínimo: reais misturados aos fictícios). */
async function rankingDaSemana(area: Area, user: User, conta: ContaGuardada, semana: string, indice: number, xp: number): Promise<RankingSemana> {
  const outros = await membrosDaLiga(area.id, semana, indice);
  if (!outros) return SEM_RANKING;
  const cfg = carregarLigas();
  const eu: MembroRanking = { id: user.id, nome: conta.nomeExibicao || conta.nomeAuth || user.name || null, foto: conta.foto, mostrar: conta.mostrarNoRanking, xp };
  const real = rankingReal([...outros.filter((m) => m.id !== user.id), eu], user.id, semana, cfg, ligaRealMinimo());
  if (real) return { real, outros: null };
  const mistos = outrosReais(outros, user.id, cfg.tamanho - 1);
  return { real: null, outros: mistos.length ? mistos : null };
}

function painel(estado: Estado, hoje: string, user: User, area: Area, acesso: Awaited<ReturnType<typeof exigir>>, conta: ContaGuardada, ranking: RankingSemana, plataforma: Plataforma): Painel {
  const { dias, exemplo } = carregarDias();
  return {
    estado, hoje, hora: horaSP(), pago: acesso.pago, dias: [...diasLiberados(dias, acesso.pago, plataforma), ...janelaDoAno(carregarAno(), diaAtual(estado))], versiculos: carregarVersiculos(), ligas: carregarLigas(),
    semente: user.id, nome: primeiroNome(conta.nomeExibicao || conta.nomeAuth || user.name) === "Membro" ? "Você" : primeiroNome(conta.nomeExibicao || conta.nomeAuth || user.name),
    semNome: !temNomeUtil(conta.nomeExibicao, conta.nomeAuth, user.name),
    perfil: { foto: conta.foto, mostrarNoRanking: conta.mostrarNoRanking, plano: acesso.plano }, ranking: ranking.real, outrosReais: ranking.outros, codigo: codigoDe(user.id), conviteBase: `${areaUrl(area)}/gratis`,
    checkoutUrl: acesso.checkoutUrl, ofertas: acesso.ofertas, marcos: marcosLiberados(carregarMarcos(), estado.maior), missoes: carregarMissoes(), oferta365Url: acesso.oferta365Url, gratidao: acesso.gratidao, plataforma, exemplo,
  };
}

/** Aplica o que mudou desde a última vez: acesso de hoje, brasa/apagar e a virada da semana da liga. */
async function emDia(salvo: Estado, hoje: string, user: User, area: Area, conta: ContaGuardada) {
  // Semana que acabou: se havia ranking real, o resultado (subir/descer) sai dele; senão, do grupo fictício.
  const fechando = salvo.liga.semana && salvo.liga.semana !== inicioSemana(hoje) ? salvo.liga : null;
  const r = fechando ? await rankingDaSemana(area, user, conta, fechando.semana!, fechando.indice, salvo.xpSemana[fechando.semana!] ?? 0).catch(() => SEM_RANKING) : SEM_RANKING;
  return atualizarLiga(atualizarParaHoje(registrarAcesso(salvo, hoje), hoje), hoje, user.id, carregarLigas(), r.real, r.outros);
}

async function rankingAtual(estado: Estado, hoje: string, user: User, area: Area, conta: ContaGuardada) {
  const semana = inicioSemana(hoje);
  return rankingDaSemana(area, user, conta, semana, estado.liga.indice, estado.xpSemana[semana] ?? 0).catch(() => SEM_RANKING);
}

/**
 * Devocional juntos: quem acabou de concluir o dia fecha os pares de hoje em que o amigo já tinha feito (avisa o amigo);
 * e todo par completo recente vira um baú "juntos:<id>" (idempotente). Erro aqui nunca derruba a jornada.
 */
async function comBausJuntos(estado: Estado, userId: string, area: Area, hoje: string, concluiuAgora: boolean): Promise<{ estado: Estado; novos: Bau[] }> {
  try {
    const agora = concluiuAgora ? await completarAoConcluir(userId, area, areaUrl(area), hoje) : [];
    const recentes = await paresCompletosRecentes(userId, area.id, hoje);
    let extras = estado.extras;
    const novos: Bau[] = [];
    for (const c of [...new Map([...agora, ...recentes].map((x) => [x.id, x])).values()]) {
      const x = concederBauAvulso(extras, idBauJuntos(c.id), "juntos", hoje);
      if (x.novos.length) { extras = x.extras; novos.push(...x.novos); }
    }
    return novos.length ? { estado: { ...estado, extras }, novos } : { estado, novos };
  } catch (e) {
    console.error("chama-juntos-bau", e instanceof Error ? e.message.slice(0, 200) : e);
    return { estado, novos: [] };
  }
}

/**
 * Ofensiva com amigos: quem acabou de concluir o dia soma o dia nas ofensivas em que o amigo já fez (avisa o amigo);
 * marcos alcançados (7, 14, 30...) pagam talentos uma vez só (extras.marcosAmigos). Erro aqui nunca derruba a jornada.
 */
async function comMarcosAmigos(estado: Estado, userId: string, area: Area, hoje: string, concluiuAgora: boolean): Promise<Estado> {
  try {
    return pagarMarcos(estado, await ofensivasParaMarcos(userId, area, areaUrl(area), hoje, concluiuAgora)).estado;
  } catch (e) {
    console.error("chama-ofensiva-marcos", e instanceof Error ? e.message.slice(0, 200) : e);
    return estado;
  }
}

/** Guarda no perfil que a pessoa abriu o app Android (o cron não cobra o dia 4 de quem tem o núcleo grátis). */
function marcarAndroid(e: Estado, plataforma: Plataforma): Estado {
  return plataforma === "android" && e.extras?.plataforma !== "android" ? { ...e, extras: { ...(e.extras ?? {}), plataforma: "android" } } : e;
}

export async function GET(request: Request) {
  const plataforma = plataformaDoRequest(request);
  return withUser(request, async (user, area) => {
    const acesso = await exigir(user, area, plataforma);
    const hoje = dataSP();
    const [lido, contaLida] = await Promise.all([carregarEstado(user.id), carregarConta(user.id)]);
    // Avatar antigo (SVG) → 3D (22/12): mesma roupa (compras valem igual); a foto do personagem é refeita.
    let salvo = lido;
    let conta = contaLida;
    if (lido?.extras?.avatar && !ehAvatar3(lido.extras.avatar)) {
      salvo = { ...lido, extras: { ...lido.extras, avatar: serializarAvatar3(normalizarAvatar3(lido.extras.avatar)) } };
      await salvarEstado(user.id, area.id, salvo, user.name);
      if (!conta.foto || ehFotoDoPersonagem(conta.foto)) {
        const f = await fotoAvatar3(normalizarAvatar3(salvo.extras!.avatar), new URL(request.url).origin).then((b) => salvarFotoAvatar(user.id, area.id, b)).catch((e) => { console.error("chama-avatar3-migrar", e instanceof Error ? e.message.slice(0, 200) : e); return null; });
        if (f) conta = { ...conta, foto: f };
      }
    }
    // Os outros perfis com avatar antigo também viram 3D (fotos na Liga e nos amigos), sem esperar cada um abrir.
    await migrarAvataresPendentes(new URL(request.url).origin).catch((e) => console.error("chama-avatar3-lote", e instanceof Error ? e.message.slice(0, 200) : e));
    // Foto do celular é só Premium (decisão do Brenno, 19/12): quem não é fica com o personagem (ou a inicial).
    if (deveTirarFoto(conta.foto, ehPremium(acesso.plano))) {
      // Quem já tem personagem (salvo antes da marca "p=1") ganha a foto do personagem de novo; quem não tem fica com a inicial.
      const av = salvo?.extras?.avatar;
      const nova = av ? await fotoAvatar3(normalizarAvatar3(av), new URL(request.url).origin).then((b) => salvarFotoAvatar(user.id, area.id, b)).catch(() => null) : null;
      if (!nova) await tirarFotoDoPerfil(user.id, area.id).catch((e) => console.error("chama-tirar-foto", e));
      conta = { ...conta, foto: nova };
    }
    const estado = await comMarcosAmigos((await comBausJuntos(marcarAndroid(await emDia(salvo, hoje, user, area, conta), plataforma), user.id, area, hoje, false)).estado, user.id, area, hoje, false);
    if (estado !== salvo) {
      await salvarEstado(user.id, area.id, estado, user.name);
      // Feed dos amigos: virou a semana e a pessoa subiu de liga.
      await registrarEventos(user.id, eventosDaTransicao(salvo, estado, [], nomeDaLiga).filter((e) => e.tipo === "liga"));
    }
    return { ...painel(estado, hoje, user, area, acesso, conta, await rankingAtual(estado, hoje, user, area, conta), plataforma), amigosLista: await listarAmigos(user.id).catch(() => []), amigosBrasa: amigosBrasaParaTela(await amigosParaBrasa(user.id).catch(() => [])), pedidosAmizade: await contarPedidos(user.id).catch(() => 0) };
  });
}

/** Nome da liga pelo índice (para o texto do feed). */
const nomeDaLiga = (indice: number) => carregarLigas().ligas[indice]?.nome ?? "";

const CHECKS: Check[] = ["leu", "orou", "missao"];

export async function POST(request: Request) {
  const plataforma = plataformaDoRequest(request);
  const body = (await request.json().catch(() => ({}))) as { id?: string; acao?: string; dia?: number; check?: string; valor?: boolean; horario?: string | null; acertos?: number; ids?: unknown; certos?: unknown; para?: string; tour?: number; novidades?: unknown; item?: string; avatar?: unknown };
  return withUser(request, async (user, area) => {
    const acesso = await exigir(user, area, plataforma);
    let acao: Acao;
    if (body.acao === "check" && CHECKS.includes(body.check as Check)) acao = { tipo: "check", dia: Number(body.dia), check: body.check as Check };
    else if (body.acao === "jejum") acao = { tipo: "jejum", dia: Number(body.dia), valor: Boolean(body.valor) };
    else if (body.acao === "estudo") acao = { tipo: "estudo", dia: Number(body.dia) };
    else if (body.acao === "lembrete") acao = { tipo: "lembrete", horario: body.horario ? String(body.horario) : null };
    else if (body.acao === "pratica") acao = { tipo: "pratica", acertos: Number(body.acertos), ids: Array.isArray(body.ids) ? body.ids.map((x) => String(x).slice(0, 60)).slice(0, 5) : [], certos: Array.isArray(body.certos) ? body.certos.map((x) => String(x).slice(0, 60)).slice(0, 5) : undefined };
    else if (body.acao === "limparResultadoLiga") acao = { tipo: "limparResultadoLiga" };
    else if (body.acao === "limparAvisos") acao = { tipo: "limparAvisos" };
    else if (body.acao === "comprarBrasa") acao = { tipo: "comprarBrasa" };
    else if (body.acao === "restaurar") acao = { tipo: "restaurar", modo: "talentos" };
    else if (body.acao === "leituraVolta") acao = { tipo: "leituraVolta" };
    else if (body.acao === "comprarEscudo") acao = { tipo: "comprarEscudo" };
    else if (body.acao === "fazerVoto") acao = { tipo: "fazerVoto" };
    else if (body.acao === "darBrasa") acao = { tipo: "darBrasa", para: String(body.para ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) };
    else if (body.acao === "abrirMana") acao = { tipo: "abrirMana" };
    else if (body.acao === "abrirBau") acao = { tipo: "abrirBau", id: String(body.id ?? "").slice(0, TAMANHO_MAX_ID_BAU) };
    else if (body.acao === "comprarPocao") acao = { tipo: "comprarPocao" };
    else if (body.acao === "comprarItem") acao = { tipo: "comprarItem", item: String(body.item ?? "").slice(0, 40) };
    else if (body.acao === "salvarAvatar" && body.avatar && typeof body.avatar === "object" && !Array.isArray(body.avatar)) acao = { tipo: "salvarAvatar", avatar: Object.fromEntries(Object.entries(body.avatar as Record<string, unknown>).slice(0, 15).map(([k, v]) => [String(k).slice(0, 20), String(v).slice(0, 20)])) };
    else if (body.acao === "visto") acao = { tipo: "visto", tour: Number.isInteger(body.tour) ? Number(body.tour) : undefined, novidades: Array.isArray(body.novidades) ? body.novidades.map((x) => String(x).slice(0, 60)).slice(0, 50) : undefined };
    else throw new OpError("Ação desconhecida.");
    const hoje = dataSP();
    // Leituras em paralelo (antes eram uma atrás da outra): conta, estado e, se for o caso, a lista de amigos da brasa de irmão.
    const [contaLida, salvo, amigos] = await Promise.all([
      carregarConta(user.id),
      carregarEstado(user.id),
      acao.tipo === "darBrasa" ? amigosParaBrasa(user.id) : Promise.resolve(null),
    ]);
    let conta = contaLida;
    // Brasa de irmão: só para amigo aceito ou convidado (o servidor confere; a regra pura decide se pode).
    const amigo = acao.tipo === "darBrasa" ? ((amigos ?? []).find((a) => a.codigo === acao.para) ?? null) : undefined;
    const antes = await emDia(salvo, hoje, user, area, conta);
    const r = aplicarAcao(antes, acao, hoje, acesso.pago, diasDasMetas(carregarMarcos()), { agora: Date.now(), maxBrasas: maxBrasasDoPlano(acesso.plano, 2, plataforma), plataforma, amigo, sorteio: Array.from({ length: SORTEIOS_TOTAL }, () => Math.random()) });
    if (r.erro) throw new OpError(r.erro);
    // Devocional juntos: dia concluído agora fecha os pares de hoje; baús de pares completos entram no estado antes de gravar.
    const juntos = await comBausJuntos(r.estado, user.id, area, hoje, r.completouDia != null);
    if (juntos.novos.length) { r.estado = juntos.estado; r.novosBaus = [...(r.novosBaus ?? []), ...juntos.novos]; }
    // Ofensiva com amigos: dia concluído agora soma nas ofensivas; marcos novos viram talentos.
    r.estado = await comMarcosAmigos(r.estado, user.id, area, hoje, r.completouDia != null);
    // Grava a brasa do amigo antes do estado de quem deu: se falhar, ninguém perde brasa.
    if (acao.tipo === "darBrasa" && !(amigo && (await darBrasaAoAmigo(amigo.userId)))) throw new OpError("Seu amigo já está com as brasas cheias.");
    await salvarEstado(user.id, area.id, marcarAndroid(r.estado, plataforma), user.name);
    // Brasa de irmão: avisa no celular de quem recebeu (falha no aviso não desfaz a brasa).
    if (acao.tipo === "darBrasa" && amigo) {
      const pn = primeiroNome(conta.nomeExibicao || conta.nomeAuth || user.name);
      const meu = pn === "Membro" ? "Um amigo" : pn;
      await pushParaUsuarios(area.id, [amigo.userId], { title: "Você ganhou uma brasa 🔥", body: `${meu} te deu uma brasa. Se um dia faltar, ela segura a sua chama.`, url: `${areaUrl(area)}/?app=1`, tag: `chama-brasa-${user.id}` }).catch((e) => console.error("chama-brasa-push", e instanceof Error ? e.message.slice(0, 200) : e));
    }
    // Personagem salvo: vira a foto de perfil (gerada aqui, então ninguém troca por outra imagem sem ser Premium).
    if (acao.tipo === "salvarAvatar" && r.estado.extras?.avatar) {
      try { conta = { ...conta, foto: await salvarFotoAvatar(user.id, area.id, await fotoAvatar3(normalizarAvatar3(r.estado.extras.avatar), new URL(request.url).origin)) }; } catch (e) { console.error("chama-avatar-foto", e instanceof Error ? e.message.slice(0, 200) : e); }
    }
    // Feed dos amigos (meta batida, chama restaurada, subiu de liga): só registra, não muda nenhuma regra.
    // Depois de gravar, o que não depende um do outro roda junto: feed, prêmio do convite, ranking e lista de amigos.
    const [, , ranking, amigosLista, amigosBrasa] = await Promise.all([
      registrarEventos(user.id, eventosDaTransicao(antes, r.estado, diasDasMetas(carregarMarcos()), nomeDaLiga).filter((e) => e.tipo !== "restaurada" || acao.tipo === "restaurar" || acao.tipo === "leituraVolta").concat(eventoDia(hoje, r.estado.chama, r.completouDia) ?? [])),
      // Amigo convidado completou o dia 1: quem convidou ganha XP e brasa (uma vez só).
      r.completouDia === 1 ? premiarConvidador(area.id, user.id, hoje).catch((e) => console.error("chama-convite", e)) : Promise.resolve(false),
      rankingAtual(r.estado, hoje, user, area, conta),
      listarAmigos(user.id).catch(() => []),
      amigosParaBrasa(user.id).then(amigosBrasaParaTela).catch(() => []),
    ]);
    return { ...painel(r.estado, hoje, user, area, acesso, conta, ranking, plataforma), amigosLista, amigosBrasa, completouDia: r.completouDia, novasMedalhas: r.novasMedalhas, ganhouBrasa: r.ganhouBrasa, xpGanho: r.xpGanho, mana: r.mana, novosBaus: r.novosBaus, premioBau: r.premioBau };
  });
}
