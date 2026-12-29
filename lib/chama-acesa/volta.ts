// E-mails de volta do Chama Acesa (29/12/2026): quem está há mais de 3 dias sem abrir o app. Funções puras, sem banco.
// Trilha "recente" (4 a 30 dias sem abrir): 3 e-mails, no 4º, 11º e 18º dia.
// Trilha "frio" (mais de 30 dias): 10 e-mails, terça e sexta, pouco mais de um mês. Voltou ao app: para tudo e a contagem recomeça.
import { diffDias } from "./regras.ts";

export type Trilha = "recente" | "frio";
export const HORA_VOLTA = "09";
export const DIAS_RECENTE = [4, 11, 18] as const;
export const FRIO_APOS = 30;
/** Dias da semana da trilha fria (UTC da data: 2 = terça, 5 = sexta). */
export const DIAS_SEMANA_FRIO = [2, 5] as const;
/** Nunca dois e-mails de volta para a mesma pessoa com menos dias que isto entre eles. */
export const INTERVALO_MINIMO = 3;
export const LIMITE_POR_DIA = 100;

/** Marcas em mp_events. A chave geral é a existência de um evento KIND_LIGADA. */
export const KIND_ENVIO = "chama_volta_email";
export const KIND_SAIU = "chama_volta_saiu";
export const KIND_LIGADA = "chama_volta_ligada";

export interface EmailVolta { titulo: string; paragrafos: string[]; versiculo: { texto: string; referencia: string }; botao: string }

const TITULO = "Jesus te chama de volta! Reacenda sua chama";
const V = {
  malaquias: { texto: "Voltai-vos a mim, e eu me voltarei a vós.", referencia: "Malaquias 3:7" },
  lucas: { texto: "E quando ainda estava longe, o seu pai o viu, e teve compaixão dele; e correndo, caiu ao seu pescoço, e o beijou.", referencia: "Lucas 15:20" },
  lamentacoes: { texto: "Suas misericórdias não têm fim. Elas são novas a cada manhã; grande é a tua fidelidade.", referencia: "Lamentações 3:22-23" },
  isaias42: { texto: "A cana rachada ele não quebrará, nem apagará o pavio que fumega.", referencia: "Isaías 42:3" },
  mateus: { texto: "Vinde a mim todos vós que estais cansados e sobrecarregados, e eu vos farei descansar.", referencia: "Mateus 11:28" },
  jeremias: { texto: "E vós me buscareis e achareis, quando me buscardes de todo o vosso coração.", referencia: "Jeremias 29:13" },
  apocalipse: { texto: "Eis que eu estou à porta, e bato; se alguém ouvir a minha voz, e abrir a porta, entrarei até ele, e cearei com ele, e ele comigo.", referencia: "Apocalipse 3:20" },
  isaias43: { texto: "Não temas, porque eu te resgatei; chamei a ti por teu nome; tu és meu.", referencia: "Isaías 43:1" },
  tiago: { texto: "Aproximai-vos de Deus, e ele se aproximará de vós.", referencia: "Tiago 4:8" },
};

/** {guardados} vira "Os N dias que você já fez continuam guardados." (ou o convite ao primeiro dia, para quem nunca fez nenhum). */
export const EMAILS_VOLTA: Record<Trilha, EmailVolta[]> = {
  recente: [
    { titulo: TITULO, paragrafos: ["Faz alguns dias que você não passa por aqui, e sentimos a sua falta.", "Não importa quantos dias passaram: a porta continua aberta. {guardados}", "Poucos minutos de Palavra e oração hoje já reacendem a sua chama."], versiculo: V.malaquias, botao: "Reacender minha chama" },
    { titulo: "Um dia perdido não apaga a sua história com Deus", paragrafos: ["Às vezes a gente para um dia, depois outro, e fica com vergonha de voltar.", "Deus não está contando as suas faltas. Hoje é uma manhã nova.", "{guardados}"], versiculo: V.lamentacoes, botao: "Recomeçar hoje" },
    { titulo: "Ainda há fogo aí dentro", paragrafos: ["Mesmo quando parece que esfriou, Deus não despreza a brasa pequena.", "Você não precisa voltar com tudo. Leia um versículo, faça uma oração curta e deixe Ele soprar.", "{guardados}"], versiculo: V.isaias42, botao: "Voltar para a minha chama" },
  ],
  frio: [
    { titulo: TITULO, paragrafos: ["Já faz um tempo que você não abre o Chama Acesa.", "Não importa quanto tempo passou: a porta continua aberta. {guardados}", "Poucos minutos de Palavra e oração hoje já reacendem a sua chama."], versiculo: V.malaquias, botao: "Reacender minha chama" },
    { titulo: "O Pai correu ao encontro do filho que voltou", paragrafos: ["O filho voltava ensaiando um pedido de desculpas. O pai não esperou ele chegar: viu de longe e correu.", "É assim que você é recebido. Sem cobrança pelo tempo que passou fora.", "Que tal dar o primeiro passo hoje?"], versiculo: V.lucas, botao: "Dar o primeiro passo" },
    { titulo: "Está cansado? Este convite é para você", paragrafos: ["Trabalho, casa, contas, preocupação. Muitas vezes a gente para de orar justamente quando mais precisa.", "Jesus não pediu para você chegar descansado. Ele chamou os cansados.", "Separe uns minutinhos hoje só para estar com Ele."], versiculo: V.mateus, botao: "Descansar com Deus" },
    { titulo: "A misericórdia de hoje é nova", paragrafos: ["A de ontem não venceu, e a de hoje acabou de chegar.", "Você não precisa compensar os dias que ficaram para trás. Só precisa do dia de hoje.", "{guardados}"], versiculo: V.lamentacoes, botao: "Começar pelo dia de hoje" },
    { titulo: "Ele não apaga o pavio que ainda fumega", paragrafos: ["Talvez você sinta que a sua fé virou só um fiozinho de fumaça.", "Para Deus, isso basta para recomeçar. Ele não apaga: Ele cuida até a chama voltar.", "Leia um versículo hoje. Só um."], versiculo: V.isaias42, botao: "Ler o versículo de hoje" },
    { titulo: "Tem alguém batendo à porta", paragrafos: ["Ele não força a entrada. Bate e espera.", "Abrir a porta pode ser simples: silenciar o celular por cinco minutos, ler a Palavra e conversar com Ele do seu jeito.", "Pode ser agora?"], versiculo: V.apocalipse, botao: "Abrir a porta" },
    { titulo: "Deus sabe o seu nome", paragrafos: ["No meio de tanta gente, Ele não perdeu você de vista.", "O tempo longe não mudou quem você é para Ele.", "Volte hoje e ouça isso com calma, na Palavra."], versiculo: V.isaias43, botao: "Voltar hoje" },
    { titulo: "Dê um passo, Ele dá o próximo", paragrafos: ["Voltar parece difícil enquanto a gente só pensa no assunto. Depois do primeiro passo, fica leve.", "No Chama Acesa, o dia já vem pronto: uma leitura, uma oração e uma missão simples.", "{guardados}"], versiculo: V.tiago, botao: "Dar um passo agora" },
    { titulo: "Quem procura, encontra", paragrafos: ["Se você sente falta de Deus, essa saudade já é um bom sinal.", "Ele prometeu ser encontrado por quem busca de coração. Não por quem é perfeito.", "Procure por Ele hoje, nem que seja por cinco minutos."], versiculo: V.jeremias, botao: "Buscar a Deus hoje" },
    { titulo: "A porta vai continuar aberta", paragrafos: ["Este é o último e-mail desta série. Não queremos encher a sua caixa de entrada.", "Mas o convite não tem prazo. Hoje, amanhã ou daqui a um tempo, o seu lugar continua aqui. {guardados}", "Que Deus abençoe você, onde quer que esteja."], versiculo: V.malaquias, botao: "Voltar para a minha chama" },
  ],
};

export interface EnvioVolta { trilha: Trilha; /** Data (AAAA-MM-DD, São Paulo) do envio. */ dia: string; /** ultimo_acesso da pessoa na hora do envio: identifica o período de ausência. */ acesso: string }
export interface PessoaVolta { ultimoAcesso: string | null; envios: readonly EnvioVolta[]; saiu: boolean }

/** Qual e-mail esta pessoa recebe hoje (índice a partir de 0), ou null. */
export function proximoEmailVolta(p: PessoaVolta, hoje: string): { trilha: Trilha; n: number } | null {
  if (p.saiu || !p.ultimoAcesso) return null;
  const dias = diffDias(p.ultimoAcesso, hoje);
  if (dias <= 3) return null;
  if (p.envios.some((e) => diffDias(e.dia, hoje) < INTERVALO_MINIMO)) return null;
  const desta = p.envios.filter((e) => e.acesso === p.ultimoAcesso);
  if (dias <= FRIO_APOS) {
    const feitos = desta.filter((e) => e.trilha === "recente");
    const n = feitos.length;
    if (n >= DIAS_RECENTE.length || dias < DIAS_RECENTE[n]) return null;
    // Quem entrou no meio do caminho também recebe com uma semana entre um e outro.
    if (feitos.some((e) => diffDias(e.dia, hoje) < 7)) return null;
    return { trilha: "recente", n };
  }
  if (!(DIAS_SEMANA_FRIO as readonly number[]).includes(new Date(`${hoje}T00:00:00Z`).getUTCDay())) return null;
  const n = desta.filter((e) => e.trilha === "frio").length;
  return n < EMAILS_VOLTA.frio.length ? { trilha: "frio", n } : null;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function fraseGuardados(diasFeitos: number): string {
  if (diasFeitos <= 0) return "O seu primeiro dia está pronto, esperando por você.";
  return diasFeitos === 1 ? "O dia que você já fez continua guardado." : `Os ${diasFeitos} dias que você já fez continuam guardados.`;
}

export interface DadosEmail { nome: string | null; diasFeitos: number; link: string; sair: string; logo: string }

/** HTML e texto puro do e-mail. */
export function montarEmailVolta(e: EmailVolta, d: DadosEmail): { titulo: string; html: string; texto: string } {
  const ola = d.nome ? `Oi, ${d.nome}!` : "Oi!";
  const ps = [ola, ...e.paragrafos.map((p) => p.replace("{guardados}", fraseGuardados(d.diasFeitos)))];
  const f = "font-family:'Segoe UI',Helvetica,Arial,sans-serif;";
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(e.titulo)}</title></head>
<body style="margin:0;padding:0;background-color:#fff6ec;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fff6ec;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background-color:#ffffff;border:1px solid #f3dfc8;border-radius:20px;">
<tr><td align="center" style="padding:32px 32px 0;"><img src="${esc(d.logo)}" height="64" alt="Chama Acesa" style="display:block;border:0;border-radius:16px;max-width:240px;"></td></tr>
<tr><td align="center" style="padding:18px 32px 6px;${f}font-size:24px;line-height:31px;font-weight:700;color:#3a1d0c;">${esc(e.titulo)}</td></tr>
${ps.map((p) => `<tr><td style="padding:10px 32px 0;${f}font-size:16px;line-height:25px;color:#5a4030;">${esc(p)}</td></tr>`).join("\n")}
<tr><td style="padding:20px 32px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:16px 18px;background-color:#fff1df;border-radius:14px;${f}font-size:16px;line-height:25px;color:#3a1d0c;">“${esc(e.versiculo.texto)}”<br><b style="font-size:13px;color:#a84a12;">${esc(e.versiculo.referencia)}</b></td></tr></table></td></tr>
<tr><td align="center" style="padding:26px 32px 0;"><a href="${esc(d.link)}" target="_blank" style="display:inline-block;padding:16px 30px;background-color:#c2410c;${f}font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:14px;">${esc(e.botao)}</a></td></tr>
<tr><td align="center" style="padding:28px 32px 30px;${f}font-size:12px;line-height:19px;color:#7d6656;">Você recebe este e-mail porque tem uma conta no Chama Acesa.<br><a href="${esc(d.sair)}" style="color:#7d6656;text-decoration:underline;">Não quero mais receber estes e-mails</a></td></tr>
</table></td></tr></table></body></html>`;
  const texto = [...ps, `“${e.versiculo.texto}” ${e.versiculo.referencia}`, `${e.botao}: ${d.link}`, `Não quero mais receber: ${d.sair}`].join("\n\n");
  return { titulo: e.titulo, html, texto };
}
