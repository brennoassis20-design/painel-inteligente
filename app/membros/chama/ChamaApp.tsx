"use client";

import { AvisoNoite, BarraTesouro, LeituraVoltaTela, RestaurarCard, TesouroTela } from "./Tesouro";
import { maxBrasasDoPlano } from "@/lib/chama-acesa/talentos";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Bricolage_Grotesque, Inter, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import type { Armazem, RespostaAcao } from "@/lib/chama-acesa/armazem";
import { aplicarAcao, type Acao } from "@/lib/chama-acesa/regras";
import type { Dia } from "@/lib/chama-acesa/dias";
import type { Painel } from "@/lib/chama-acesa/painel";
import { diaAtual, diasConcluidos, inicioSemana, NOME_JORNADA, podeAbrir, somarDias, statusDoDia, TOTAL_DIAS, XP, type Check, type StatusDia } from "@/lib/chama-acesa/regras";
import { convitesParaAvisar, metaDaSemana } from "@/lib/chama-acesa/meta-semana";
import { textoAvisoConvite } from "@/lib/chama-acesa/amigos";
import { progressoBiblia } from "@/lib/chama-acesa/biblia-estudo";
import { aplicarTemaNaPagina, lerLetra, lerTema, salvarLetra, salvarTema, type Letra, type Tema } from "@/lib/chama-acesa/tema";
import { CHAVE_ADIADO, CHAVE_METAS_VISTAS, cenaDeAbertura, deveComemorarMeta, diasSalvosPelaBrasa, lerMetasVistas, semanaDaTela, type DiaSemana } from "@/lib/chama-acesa/cenas";
import type { Restauravel } from "@/lib/chama-acesa/regras";
import { diasDasMetas, idEstudo, metaDoDia, metasAlcancadas, proximaMeta, type Meta } from "@/lib/chama-acesa/marcos";
import { montarDiaContinuo } from "@/lib/chama-acesa/continuo";
import { ligarSomDosBotoes, prepararSons, tocarSom } from "@/lib/chama-acesa/sons";
import { situacaoDoPlano, type LeituraDoDia } from "@/lib/chama-acesa/biblia-estudo";
import { situacaoNaLiga, type Linha } from "@/lib/chama-acesa/ligas";
import { posicaoDaReferencia, versiculosGuardados } from "@/lib/chama-acesa/pratica";
import { Desafio } from "./Desafio";
import { DueloTela, FaixaDuelo, useDuelos } from "./Duelo";
import { Tour } from "./Tour";
import { ListaNovidades } from "./Novidades";
import { CHAVE_NOVIDADES_VISTAS, NOVIDADES, contarNaoVistas, juntarVistas, lerNovidadesVistas, novidadesDaPlataforma, novidadesNaoVistas, todosIds, type DestinoNovidade } from "@/lib/chama-acesa/novidades";
import { CHAVE_TOUR, TOUR_VERSAO, lerTourVersao, telaDeAbertura, tourPendente } from "@/lib/chama-acesa/tour";
import { temAudio } from "@/lib/chama-acesa/audios";
import { ManaPronto, ManaTela, PalavraNoCoracao, ResumoConta } from "./Mana";
import { contarVersosLidos, marcoAlcancado } from "@/lib/chama-acesa/versos-lidos";
import { InstalarApp, useVisaoInstalar, type ForcarInstalacao } from "./Instalar";
import { platform as sistemaDoAparelho, pushPermission } from "../app";
import { CHAVE_AVISOS, decidirCartaoAvisos, dicaPermissaoNegada, lerEstado, numeroDoBadge, registrarAbertura, registrarPedido, type Momento, type VarianteAvisos } from "@/lib/chama-acesa/avisos-regra";
import { CartaoAvisos } from "./CartaoAvisos";
import { PassoNome } from "./PassoNome";
import { compartilharCartao, gerarCartao, gerarPapelDeParede } from "@/lib/chama-acesa/cartao";
import { atualizarSelo, completouHoje } from "@/lib/chama-acesa/selo";
import { tagLink } from "@/lib/membros-utm";
import { iniciarMusica, lerSomLigado, pararMusica, prepararAudio, salvarSomLigado } from "@/lib/chama-acesa/musica-oracao";
import { Biblia, type PedidoBiblia } from "./Biblia";
import { BatepapoTela, IrmaosTela } from "./Irmaos";
import { Selo } from "./Chat";
import { BauTela } from "./Bau";
import { baus as lerBaus, contarBaus, textoBausParaAbrir, type NivelBau } from "@/lib/chama-acesa/bau";
import { Avatar } from "./Avatar";
import { JornadaTela, MetaSemanaCard, MetasTela, MissaoCard, PerfilTela, Topo, ChamaHero } from "./Telas";
import { Chama } from "./Chama";
import { CenaApagando, CenaBrasa, CenaLiga, CenaMeta } from "./Cenas";
import { OuvirDevocional } from "./Ouvir";
import { Anuncio } from "./Anuncio";
import { ConvitePremium, PremiumTela, PremiumWebTela, RestaurarCompras } from "./Premium";
import { comprar, playBillingLigado, restaurarCompras, type PlanoCompra } from "@/lib/chama-acesa/compra";
import { ehPremium, podeConvidarPremium } from "@/lib/chama-acesa/premium";
import type { Plataforma } from "@/lib/chama-acesa/plataforma";
import { ContaTela } from "./Conta";
import { aoTopo } from "./rolagem";
import { MenuNoLugar } from "./MenuNoLugar";
import { AmigosTela, PerfilAmigoTela, type AbaAmigos } from "./Amigos";
import { OfensivaAmigos } from "./OfensivaAmigos";
import { ExtrasCard, FaixaVigilia, PocaoCard } from "./Extras";
import { LojaPersonagemCard, PersonagemTela } from "./Personagem";
import { multiplicadorXp, rodadasComXpRestantes, type AmigoChama } from "@/lib/chama-acesa/extras";
import { IconeAba, IconeCheck, IconeVoltar, MiniChama, type IdAba } from "./Icones";
import "./chama.css";
import { guardarPainel, lerPainelGuardado } from "@/lib/chama-acesa/guardado";

// Fontes dos dois temas: claro = Plus Jakarta Sans; escuro = Bricolage Grotesque (títulos e números) + Inter; texto bíblico = Newsreader nos dois.
const bric = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "800"], variable: "--ch-f-bric", display: "swap" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--ch-f-inter", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--ch-f-jak", display: "swap" });
const serifada = Newsreader({ subsets: ["latin"], weight: ["400", "500"], style: ["normal", "italic"], variable: "--ch-f-serif", display: "swap" });
const FONTES = `${bric.variable} ${inter.variable} ${jakarta.variable} ${serifada.variable}`;

/** Raiz do app: marca o tema (claro/escuro), as fontes e o fundo da tela inteira. */
function Raiz({ tema, letra = "normal", className = "", children }: { tema: Tema; letra?: Letra; className?: string; children: React.ReactNode }) {
  return (
    <div className={`ch ${FONTES}${className ? ` ${className}` : ""}`} data-tema={tema} data-letra={letra === "normal" ? undefined : letra}>
      <div className="ch-fundo" aria-hidden="true" />
      <MenuNoLugar />
      {children}
    </div>
  );
}

const SEGUNDOS_ORACAO = 20;

type Aba = "hoje" | "biblia" | "comunidade" | "batepapo" | "liga";
type Vista =
  | { v: "abas" }
  | { v: "passo"; dia: number; passo: Check }
  | { v: "pratica" }
  | { v: "duelo"; id?: string }
  | { v: "dia"; dia: number }
  | { v: "pagamento" }
  | { v: "acendeu"; r: Pick<RespostaAcao, "completouDia" | "novasMedalhas" | "ganhouBrasa" | "xpGanho"> }
  | { v: "lembrete" }
  | { v: "celebracao" }
  | { v: "meta"; dia: number }
  | { v: "estudo"; dia: number }
  | { v: "conta" }
  | { v: "perfil" }
  | { v: "metas" }
  | { v: "jornada" }
  | { v: "amigos"; aba: AbaAmigos }
  | { v: "tesouro" }
| { v: "personagem" }
  | { v: "mana" }
  | { v: "marcoVersos"; n: number }
  | { v: "volta" }
  | { v: "bau"; baus: { id: string; origem: string; nivel?: NivelBau }[]; depois: Vista };

/** Tela cheia de abertura: a brasa guardou a chama, ou a chama está apagando (ainda dá para restaurar). */
type CenaTela =
  | { tipo: "brasa"; chama: number; salvos: number; brasas: number; semana: DiaSemana[] }
  | { tipo: "apagando"; r: Restauravel };

const lerLocal = (chave: string): string | null => {
  try { return localStorage.getItem(chave); } catch { return null; }
};
const gravarLocal = (chave: string, valor: string) => {
  try { localStorage.setItem(chave, valor); } catch { /* sem armazenamento: segue */ }
};

export interface ChamaAppProps {
  armazem: Armazem;
  /** Bancada: abre direto numa tela (ex.: meta batida de N dias). */
  cenaForcada?: { tipo: "meta"; dia: number } | { tipo: "chat"; ver: "lista" | "conversa"; codigo?: string } | { tipo: "amigos"; aba: AbaAmigos } | { tipo: "avisos"; variante: "ios" | "ios-instalado" | "android" } | { tipo: "nome" } | { tipo: "premium" | "conta" | "devocional" | "perfil" | "irmaos" | "liga" | "celebracao-dia" | "metas" | "bau" };
  marca?: string;
  /** Android: força a cobrança do Google ligada/desligada (bancada). Padrão: NEXT_PUBLIC_CHAMA_PLAY_BILLING=on. */
  playBilling?: boolean;
  onAreaMembros?: () => void;
  /** Pede a permissão de notificação e inscreve o aparelho. Sem isso (bancada), só guarda o horário. */
  onAtivarPush?: () => Promise<void>;
  /** Origem (UTM) salva do aluno, repassada ao checkout. */
  lerUtm?: () => Record<string, string>;
  email?: string;
  /** Sair da conta (a área de membros faz o logout). Sem isso, o botão não aparece. */
  onSair?: () => void;
  /** Bancada: força a visualização das instruções de instalação (iPhone, Android...). */
  instalarForcar?: ForcarInstalacao;
  /** Conta da pessoa (id): guarda o painel no aparelho para a próxima abertura ser instantânea. Sem isso (bancada), não guarda. */
  guardarComo?: string;
}

const paragrafos = (t: string) => t.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
const diasTxt = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

/** Índice dos livros da Bíblia (carregado uma vez, para abrir versículos do Desafio). */
let indiceBiblia: { sigla: string; nome: string; capitulos: number }[] | undefined;

export function ChamaApp({ armazem, marca = "Chama Acesa", onAtivarPush, lerUtm, email, onSair, instalarForcar = "auto", cenaForcada, playBilling, guardarComo }: ChamaAppProps) {
  // Abertura instantânea: começa com o painel guardado no aparelho (mesmo dia, mesma conta) e troca pelo do servidor quando chegar.
  const [painel, setPainel] = useState<Painel | null>(() => (guardarComo && !cenaForcada ? lerPainelGuardado(guardarComo) : null));
  // fresco = já veio do servidor nesta abertura (as telas de abertura só decidem com ele).
  const [fresco, setFresco] = useState(false);
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<Aba>(cenaForcada?.tipo === "chat" ? "batepapo" : cenaForcada?.tipo === "irmaos" || cenaForcada?.tipo === "amigos" ? "comunidade" : cenaForcada?.tipo === "liga" ? "liga" : "hoje");
  const [abrirEm, setAbrirEm] = useState<PedidoBiblia | null>(null);
  const [vista, setVista] = useState<Vista>(cenaForcada ? (cenaForcada.tipo === "meta" ? { v: "meta", dia: cenaForcada.dia } : cenaForcada.tipo === "amigos" || cenaForcada.tipo === "chat" || cenaForcada.tipo === "irmaos" || cenaForcada.tipo === "liga" || cenaForcada.tipo === "bau" || cenaForcada.tipo === "avisos" || cenaForcada.tipo === "nome" ? { v: "abas" } : cenaForcada.tipo === "premium" ? { v: "pagamento" } : cenaForcada.tipo === "conta" ? { v: "conta" } : cenaForcada.tipo === "perfil" ? { v: "perfil" } : cenaForcada.tipo === "metas" ? { v: "metas" } : cenaForcada.tipo === "celebracao-dia" ? { v: "acendeu", r: { completouDia: 3, novasMedalhas: [], ganhouBrasa: false, xpGanho: 35 } } : { v: "passo", dia: 1, passo: "leu" }) : { v: "abas" });
  const [cena, setCena] = useState<CenaTela | null>(null);
  // Caixa-preta de erros: em que tela a pessoa estava (vai junto no registro do erro).
  useEffect(() => {
    (globalThis as { __chamaTela?: string }).__chamaTela = `${aba}/${vista.v}`;
  }, [aba, vista.v]);
  const [aviso, setAviso] = useState("");
  const ocupado = useRef(false);
  const [xpPop, setXpPop] = useState<{ n: number; k: number } | null>(null);
  const [convidar, setConvidar] = useState(false);
  // Baús que o servidor acabou de conceder: aparecem assim que a pessoa está nas abas (depois da tela de dia cumprido).
  const [bausNovos, setBausNovos] = useState<{ id: string; origem: string; nivel?: NivelBau }[]>([]);
  // Resposta instantânea: ações aplicadas na hora na tela e gravadas no servidor em segundo plano (fila, uma por vez).
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const naFila = useRef(0);
  const [cartaoInstalarFechado, setCartaoInstalarFechado] = useState(() => lerLocal("chama-cartao-instalar") === "fechado");
  const visaoInstalar = useVisaoInstalar(instalarForcar);
  // Popup dos avisos: aparece uma vez por dia (no aparelho) até a pessoa ativar as notificações.
  const [popupAvisos, setPopupAvisos] = useState(false);
  // Sininho: sem avisos ativos neste aparelho, fica sempre com 1 aviso pendente (ativar as notificações).
  const [avisosAtivos, setAvisosAtivos] = useState(true);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê a permissão do navegador depois de montar
    setAvisosAtivos(pushPermission() === "granted");
  }, [popupAvisos]);
  // Tema: escuro é o padrão para todo mundo; a escolha fica salva no aparelho (localStorage).
  const [tema, setTema] = useState<Tema>(() => lerTema());
  useEffect(() => aplicarTemaNaPagina(tema), [tema]);
  const trocarTema = (t: Tema) => {
    setTema(t);
    salvarTema(t);
  };
  // Tamanho da letra (Minha conta): vale para o app inteiro, salvo no aparelho.
  const [letra, setLetra] = useState<Letra>("normal");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- lê a preferência do aparelho depois de montar
  useEffect(() => setLetra(lerLetra()), []);
  const trocarLetra = (l: Letra) => {
    setLetra(l);
    salvarLetra(l);
  };
  // Depois de fazer um passo, a tela Hoje volta rolada até o dia (e não até o topo).
  const rolarAteODia = useRef(false);
  // Jornada: capítulos da Bíblia lidos (só se o armazém da Bíblia existir; senão a tela mostra o XP).
  const [capitulos, setCapitulos] = useState<number | null>(null);
  useEffect(() => {
    if (vista.v !== "jornada" || !armazem.biblia) return;
    let vivo = true;
    armazem.biblia
      .carregar()
      .then((b) => vivo && setCapitulos(progressoBiblia(b.estado.lidos).lidos))
      .catch(() => vivo && setCapitulos(null));
    return () => {
      vivo = false;
    };
  }, [vista.v, armazem]);
  useEffect(() => ligarSomDosBotoes(), []);
  // Sons prontos antes do primeiro toque, sem disputar a internet com a abertura do app.
  useEffect(() => {
    const t = window.setTimeout(() => prepararSons(), 2500);
    prepararSons(["botao"]); // leve: já no primeiro toque
    return () => window.clearTimeout(t);
  }, []);
  // Som das telas de comemoração (as outras tocam no próprio toque).
  useEffect(() => {
    if (vista.v === "acendeu") tocarSom("chama");
    else if (vista.v === "meta" || vista.v === "celebracao" || vista.v === "marcoVersos") tocarSom("conquista");
  }, [vista.v]);
  // O título da aba é sempre o do app (a área pode ainda estar com o nome do Gênio Play).
  useEffect(() => {
    document.title = marca === "Gênio Play" ? "Chama Acesa" : marca;
  }, [marca]);

  const carregar = useCallback(() => {
    void armazem
      .carregar()
      .then((p) => {
        // Ação ainda sendo gravada: a resposta dela traz o estado certo; esta leitura (de antes da ação) não sobrescreve a tela.
        if (naFila.current === 0) setPainel(p);
        setFresco(true);
        setErro("");
      })
      .catch((e) => setErro(e instanceof Error ? e.message : "Não deu para carregar a sua chama."));
  }, [armazem]);
  useEffect(() => carregar(), [carregar]);
  // Guarda o painel no aparelho (um pouco depois da última mudança) para a próxima abertura ser instantânea.
  useEffect(() => {
    if (!guardarComo || !fresco || !painel) return;
    const t = window.setTimeout(() => guardarPainel(guardarComo, painel), 800);
    return () => window.clearTimeout(t);
  }, [guardarComo, fresco, painel]);
  // Novidades do sininho e tour: o que já foi visto fica no aparelho (localStorage) e no perfil (extras), para não repetir em outro aparelho.
  const [vistasNov, setVistasNov] = useState<string[]>(() => lerNovidadesVistas(lerLocal(CHAVE_NOVIDADES_VISTAS)));
  const [destacadas, setDestacadas] = useState<string[]>([]);
  const [tourLocal, setTourLocal] = useState<number>(() => lerTourVersao(lerLocal(CHAVE_TOUR)));
  const [reverTour, setReverTour] = useState(false);
  const marcarVistos = (ids: string[], tour?: number) => {
    const todas = juntarVistas(vistasNov, ids);
    setVistasNov(todas);
    gravarLocal(CHAVE_NOVIDADES_VISTAS, JSON.stringify(todas));
    if (tour) { setTourLocal(tour); gravarLocal(CHAVE_TOUR, String(tour)); }
    armazem.agir({ tipo: "visto", novidades: ids, tour }).catch(() => undefined); // sem rede: fica só no aparelho
  };
  const plataforma: Plataforma = painel?.plataforma === "android" ? "android" : "web";
  const NOVIDADES_DA_PLATAFORMA = novidadesDaPlataforma(NOVIDADES, plataforma);
  const vistasTodas = juntarVistas(vistasNov, painel?.estado.extras?.novidadesVistas);
  const novidadesNovas = painel ? contarNaoVistas(NOVIDADES_DA_PLATAFORMA, vistasTodas, painel.estado.inicio) : 0;
  const tourFalta = tourPendente(tourLocal, painel?.estado.extras?.tourVersao);

  // Pedir as notificações nos momentos certos (regra: avisos-regra.ts): depois do tour, 2ª abertura em outro dia, ao completar o dia e no 1º chat.
  // No máximo 1 vez por dia e poucas vezes no total (guardado no aparelho); permissão negada nunca pergunta de novo (só a dica em Conta).
  const [cartaoAvisos, setCartaoAvisos] = useState<{ momento: Momento; variante: VarianteAvisos; visao?: "ios" } | null>(() => (cenaForcada?.tipo === "avisos" ? { momento: "pos-tour", variante: cenaForcada.variante === "ios" ? "instalar-primeiro" : "ativar", visao: "ios" } : null));
  // Quem ainda não tem nome preenche o passo do nome ANTES de qualquer pedido de notificação.
  const [irNome, setIrNome] = useState(false);
  const pedirAvisos = (momento: Momento, depoisDoNome = false) => {
    if (!painel || !onAtivarPush || cenaForcada) return;
    if (painel.semNome && !depoisDoNome) return;
    const estadoAv = lerEstado(lerLocal(CHAVE_AVISOS));
    const d = decidirCartaoAvisos({ momento, permissao: pushPermission(), hoje: painel.hoje, estado: estadoAv, visaoInstalar, sistema: sistemaDoAparelho() });
    if (!d.mostrar) return;
    gravarLocal(CHAVE_AVISOS, JSON.stringify(registrarPedido(estadoAv, painel.hoje, momento)));
    setCartaoAvisos({ momento, variante: d.variante });
  };
  // 2ª abertura: conta os dias distintos de abertura e, na segunda vez em outro dia, pede.
  const abriuHoje = useRef(false);
  useEffect(() => {
    if (!painel || tourFalta || abriuHoje.current || cenaForcada) return;
    abriuHoje.current = true;
    gravarLocal(CHAVE_AVISOS, JSON.stringify(registrarAbertura(lerEstado(lerLocal(CHAVE_AVISOS)), painel.hoje)));
    pedirAvisos("segunda-abertura");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uma vez por abertura do app
  }, [painel, tourFalta]);
  // Ao fechar a celebração do dia: pede.
  const vistaAnterior = useRef(vista.v);
  useEffect(() => {
    if (vistaAnterior.current === "acendeu" && vista.v !== "acendeu") pedirAvisos("dia-completo");
    vistaAnterior.current = vista.v;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na troca de tela
  }, [vista.v]);
  // Ao abrir o painel do sininho, as novidades não vistas ficam destacadas e passam a contar como vistas.
  useEffect(() => {
    if (!popupAvisos || !painel) return;
    const novas = novidadesNaoVistas(NOVIDADES_DA_PLATAFORMA, vistasTodas, painel.estado.inicio).map((n) => n.id);
    if (novas.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- marca no momento em que o painel abre
    setDestacadas(novas);
    marcarVistos(novas);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando o painel abre
  }, [popupAvisos]);

  useEffect(() => {
    if (!painel || !onAtivarPush || diasConcluidos(painel.estado) < 1) return;
    if (pushPermission() === "granted") return;
    if (tourFalta) return; // o tour fala dos avisos; o popup espera
    if (lerEstado(lerLocal(CHAVE_AVISOS)).ultimo === painel.hoje) return; // o cartão já perguntou hoje
    const chave = "chama-popup-avisos";
    try {
      if (localStorage.getItem(chave) === painel.hoje) return;
      localStorage.setItem(chave, painel.hoje);
    } catch {
      /* sem armazenamento: mostra mesmo assim */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- decide uma vez por dia, depois de carregar
    setPopupAvisos(true);
  }, [painel, onAtivarPush, tourFalta]);

  // Telas de abertura (brasa guardou / chama apagando): decidem uma vez ao carregar; ficam até a pessoa continuar.
  useEffect(() => {
    if (!painel || (!fresco && !cenaForcada)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- decide a tela de abertura quando o painel chega
    setCena((atual) => {
      if (atual) return atual;
      const e = painel.estado;
      const c = cenaDeAbertura(e, painel.hoje, lerLocal(CHAVE_ADIADO));
      if (c === "apagando" && e.restauravel) return { tipo: "apagando", r: e.restauravel };
      if (c === "brasa") {
        const salvos = diasSalvosPelaBrasa(e, painel.hoje);
        return { tipo: "brasa", chama: e.chama, salvos, brasas: e.brasas, semana: semanaDaTela(e, painel.hoje, salvos) };
      }
      return null;
    });
  }, [painel, fresco, cenaForcada]);

  // Palavra no coração: capítulos lidos na Bíblia (para somar os versículos lidos).
  const [lidosBiblia, setLidosBiblia] = useState<Record<string, number[]> | null>(null);
  useEffect(() => {
    if (!armazem.biblia) return void setLidosBiblia({});
    let vivo = true;
    armazem.biblia.carregar().then((b) => vivo && setLidosBiblia(b.estado.lidos ?? {})).catch(() => vivo && setLidosBiblia({}));
    return () => { vivo = false; };
  }, [armazem, aba]);
  const amigosArmazem = armazem.amigos;
  // Mensagens: contador de não lidas (selo no menu e no botão Mensagens). Só atualiza com a aba visível.
  const chatArmazem = armazem.chat;
  const [chatNaoLidas, setChatNaoLidas] = useState(0);
  // Duelo da Palavra: convites e salas (faixa no alto das abas).
  const { painel: duelosPainel, atualizar: atualizarDuelos } = useDuelos(armazem.duelos, vista.v === "abas");
  const atualizarNaoLidas = useCallback(() => { chatArmazem?.naoLidas().then(setChatNaoLidas).catch(() => undefined); }, [chatArmazem]);
  // Número no ícone do app: mensagens não lidas do chat (onde o aparelho deixa).
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    const n = numeroDoBadge(chatNaoLidas);
    try { void (n > 0 ? nav.setAppBadge?.(n) : nav.clearAppBadge?.())?.catch(() => undefined); } catch { /* sem suporte */ }
  }, [chatNaoLidas]);
  useEffect(() => {
    if (!chatArmazem) return;
    atualizarNaoLidas();
    const t = setInterval(() => { if (document.visibilityState === "visible") atualizarNaoLidas(); }, 45_000);
    const v = () => { if (document.visibilityState === "visible") atualizarNaoLidas(); };
    document.addEventListener("visibilitychange", v);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", v); };
  }, [chatArmazem, atualizarNaoLidas]);
  // Toque no aviso de mensagem (?chat=<código>): abre direto a conversa.
  const [abrirChat, setAbrirChat] = useState<string | null>(() => (cenaForcada?.tipo === "chat" && cenaForcada.ver === "conversa" ? cenaForcada.codigo ?? "a1b2c3d4" : null));
  const [abrirPerfilCom, setAbrirPerfilCom] = useState<string | null>(null);
  const [abrirSegCom, setAbrirSegCom] = useState<"amigos" | "pedidos" | null>(null);
  // Liga: ficha de quem está no ranking (membro real abre o perfil com "Adicionar amigo"; fictício/anônimo = ficha simples).
  const [fichaLiga, setFichaLiga] = useState<Linha | null>(null);
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      // Toque no aviso "ponha seu nome" (?nome=1): abre direto o passo do nome (só aparece se a pessoa ainda não tem nome).
      if (u.searchParams.get("nome")) {
        u.searchParams.delete("nome");
        window.history.replaceState(null, "", u.pathname + (u.search ? u.search : "") + u.hash);
        setIrNome(true);
      }
      // Aviso de pedido de amizade (?pedidos=1): abre os Pedidos; pedido aceito (?perfil=CODIGO): abre o perfil do novo amigo.
      if (u.searchParams.get("pedidos")) {
        u.searchParams.delete("pedidos");
        window.history.replaceState(null, "", u.pathname + (u.search ? u.search : "") + u.hash);
        setAba("comunidade");
        setAbrirSegCom("pedidos");
      }
      const perfilAviso = u.searchParams.get("perfil");
      if (perfilAviso) {
        u.searchParams.delete("perfil");
        window.history.replaceState(null, "", u.pathname + (u.search ? u.search : "") + u.hash);
        setAba("comunidade");
        setAbrirPerfilCom(perfilAviso.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12));
      }
      // Aviso do duelo (?duelo=ID): abre direto o convite ou a sala.
      const dueloAviso = u.searchParams.get("duelo");
      if (dueloAviso) {
        u.searchParams.delete("duelo");
        window.history.replaceState(null, "", u.pathname + (u.search ? u.search : "") + u.hash);
        if (/^[0-9a-f-]{36}$/i.test(dueloAviso)) setVista({ v: "duelo", id: dueloAviso });
      }
      // Aviso de reação (?amigos=1): cai na Comunidade.
      if (u.searchParams.get("amigos")) {
        u.searchParams.delete("amigos");
        window.history.replaceState(null, "", u.pathname + (u.search ? u.search : "") + u.hash);
        setAba("comunidade");
      }
      const c = u.searchParams.get("chat");
      if (!c) return;
      u.searchParams.delete("chat");
      window.history.replaceState(null, "", u.pathname + (u.search ? u.search : "") + u.hash);
      setAba("batepapo");
      setAbrirChat(c);
    } catch { /* sem URL */ }
  }, []);
  // Perfil: quantos amigos (amizade mútua) a pessoa tem.
  const [amigosN, setAmigosN] = useState<number | null>(null);
  const noPerfil = vista.v === "perfil";
  useEffect(() => {
    if (!noPerfil || !amigosArmazem) return;
    let vivo = true;
    amigosArmazem.lista().then((l) => vivo && setAmigosN(l.seguindo.filter((p) => p.relacao === "amigos" || p.relacao === "seguindo").length)).catch(() => undefined);
    return () => { vivo = false; };
  }, [noPerfil, amigosArmazem]);
  const totalVersos = painel && lidosBiblia ? versosLidosDe(painel, lidosBiblia) : null;
  // Marco de versículos (100, 250, 500...): tela de comemoração uma vez (lembrado no aparelho).
  useEffect(() => {
    if (totalVersos === null) return;
    let visto = 0;
    try { visto = Number(localStorage.getItem("chama-marco-versos")) || 0; } catch { /* sem armazenamento */ }
    const m = marcoAlcancado(totalVersos, visto);
    if (!m) return;
    try { localStorage.setItem("chama-marco-versos", String(m)); } catch { /* segue */ }
    // Feed dos amigos: o servidor registra o marco (uma vez por marco).
    void amigosArmazem?.agir({ tipo: "marcoVersos", n: m }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- comemoração quando a soma cruza um marco
    if (visto > 0 || m > 100 || totalVersos >= 100) setVista((v) => (v.v === "abas" ? { v: "marcoVersos", n: m } : v));
  }, [totalVersos, amigosArmazem]);

  // Depois do dia 21, quem tem plano de leitura vê a leitura de hoje como complemento do devocional (vem do armazém da Bíblia).
  const [leitura, setLeitura] = useState<LeituraDoDia | null>(null);
  const precisaLeitura = painel ? diaAtual(painel.estado) > TOTAL_DIAS : false;
  useEffect(() => {
    if (!precisaLeitura || !armazem.biblia) return;
    let vivo = true;
    armazem.biblia
      .carregar()
      .then((b) => {
        const sit = b.estado.plano ? situacaoDoPlano(b.estado.plano, b.hoje) : null;
        if (vivo) setLeitura(sit?.hoje ?? null);
      })
      .catch(() => vivo && setLeitura(null));
    return () => {
      vivo = false;
    };
  }, [precisaLeitura, armazem, aba]);

  // Selo no ícone: aceso enquanto o dia de hoje não estiver completo; confere ao abrir e ao voltar ao foco.
  const feitoHoje = painel ? completouHoje(painel.estado.concluidos, painel.hoje) : true;
  const manaPendente = Boolean(painel && completouHoje(painel.estado.concluidos, painel.hoje) && painel.estado.extras?.mana?.dia !== painel.hoje);
  const jornadaAcabou = false;
  const painelOk = Boolean(painel);
  useEffect(() => {
    if (!painelOk) return;
    const aplicar = () => void atualizarSelo(!feitoHoje && !jornadaAcabou && document.visibilityState === "visible");
    aplicar();
    document.addEventListener("visibilitychange", aplicar);
    window.addEventListener("focus", aplicar);
    return () => {
      document.removeEventListener("visibilitychange", aplicar);
      window.removeEventListener("focus", aplicar);
    };
  }, [painelOk, feitoHoje, jornadaAcabou]);

  useEffect(() => {
    if (vista.v !== "abas" || !rolarAteODia.current) return;
    rolarAteODia.current = false;
    const el = document.querySelector(".ch-dia");
    // Sem "return window.scrollTo()": no Chrome novo ele devolve uma Promise, e o React quebra a tela ao tratá-la como limpeza do efeito.
    if (!el) {
      aoTopo();
      return;
    }
    const topo = el.getBoundingClientRect().top + window.scrollY - 16;
    window.scrollTo({ top: Math.max(0, topo), behavior: "instant" as ScrollBehavior });
  }, [vista]);

  // Prévia (?cena=bau): abre direto no baú pendente.
  const cenaBau = cenaForcada?.tipo === "bau";
  useEffect(() => {
    if (!cenaBau || !painel) return;
    const p = lerBaus(painel.estado.extras).pendentes.map((b) => ({ id: b.id, origem: b.origem, nivel: b.nivel }));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só na prévia
    if (p.length) setBausNovos((l) => (l.length ? l : p));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uma vez, quando o painel chega
  }, [cenaBau, painel === null]);
  useEffect(() => {
    if (bausNovos.length === 0 || vista.v !== "abas" || cena) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- o baú "pula" na tela quando a pessoa volta às abas
    setVista({ v: "bau", baus: bausNovos, depois: { v: "abas" } });
    setBausNovos([]);
    aoTopo();
  }, [bausNovos, vista.v, cena]);

  const toast = (t: string) => {
    setAviso(t);
    window.setTimeout(() => setAviso((a) => (a === t ? "" : a)), 3500);
  };

  // Abre a Bíblia do app no versículo (Desafio da Palavra e devocional). `voltarDia` = o "voltar" da Bíblia cai de novo no devocional deste dia.
  const abrirVersiculo = async (ref: string, voltarDia?: number) => {
    try {
      if (!indiceBiblia) indiceBiblia = (await fetch("/chama-acesa/biblia/indice.json").then((r) => r.json())) as { sigla: string; nome: string; capitulos: number }[];
      const pos = posicaoDaReferencia(ref, indiceBiblia ?? []);
      if (!pos) return toast(`Não achei ${ref} na Bíblia do app.`);
      setAbrirEm({ ...pos, k: Date.now(), voltarDia });
      setAba("biblia");
      irPara({ v: "abas" });
    } catch {
      toast("Não deu para abrir a Bíblia agora. Confira a conexão e tente de novo.");
    }
  };

  /** Leitura do plano, a partir do devocional: abre direto no primeiro capítulo de hoje. */
  const abrirLeitura = (l: LeituraDoDia, voltarDia: number) => {
    setAbrirEm({ ...l.capitulos[0], k: Date.now(), voltarDia, plano: { dia: l.dia, caps: l.capitulos, nome: l.nome } });
    setAba("biblia");
    irPara({ v: "abas" });
  };
  const voltarAoDevocional = (dia: number) => {
    setAbrirEm(null);
    setAba("hoje");
    irPara({ v: "passo", dia, passo: "leu" });
  };

  // Bancada (/membros/chama-dev): amigos de exemplo para testar a ofensiva com amigos.
  const [amigosBancada, setAmigosBancada] = useState<AmigoChama[] | undefined>(undefined);
  useEffect(() => {
    if (armazem.tipo !== "local" || !armazem.amigos) return;
    armazem.amigos.lista().then((l) => setAmigosBancada(l.seguindo.filter((p) => p.relacao === "amigos" || p.relacao === "seguindo").map((p) => ({ codigo: p.codigo, nome: p.nome, foto: p.foto, chama: p.chama, brasas: 0 })))).catch(() => {});
  }, [armazem]);
  // Telas abertas a partir do Perfil voltam para o Perfil; as demais voltam para as abas.
  const voltarRef = useRef<Vista>({ v: "abas" });
  // Topo duas vezes: na hora do toque e depois que a tela nova entrou (antes de aparecer), senão ela herda a rolagem da anterior.
  const subir = useRef(false);
  useLayoutEffect(() => { if (subir.current) { subir.current = false; aoTopo(); } }, [vista]);
  const irPara = (v: Vista) => {
    subir.current = true;
    setVista(v);
    aoTopo();
  };
  const doPerfil = (v: Vista) => { voltarRef.current = { v: "perfil" }; irPara(v); };
  const voltar = () => { const alvo = voltarRef.current; voltarRef.current = { v: "abas" }; irPara(alvo); };
  const voltarAoDia = () => {
    rolarAteODia.current = true;
    setAba("hoje");
    setVista({ v: "abas" });
  };

  if (erro && !painel) {
    return (
      <Raiz tema={tema} letra={letra} className="ch-centro">
        <p role="alert">{erro}</p>
        <button type="button" className="ch-btn" onClick={carregar}>Tentar de novo</button>
      </Raiz>
    );
  }
  if (!painel) return <Raiz tema={tema} letra={letra} className="ch-centro"><img src="/chama-acesa/icone-192.png" alt="Chama Acesa" width={72} height={72} style={{ borderRadius: 18 }} /></Raiz>;

  const { estado, hoje, pago } = painel;
  const android = plataforma === "android";
  const premium = ehPremium(painel.perfil.plano) || pago; // Premium = plano pago (o núcleo do app é grátis para todos, na web e no Android)
  // O devocional narrado é Premium nas duas plataformas.
  const audioOk = premium;
  const billing = playBilling ?? playBillingLigado(process.env.NEXT_PUBLIC_CHAMA_PLAY_BILLING);
  const conteudo = (n: number): Dia | undefined =>
    n <= TOTAL_DIAS ? painel.dias.find((d) => d.dia === n) : montarDiaContinuo({ dia: n, missoes: painel.missoes ?? [], versiculos: painel.versiculos, dias: painel.dias });
  const atual = diaAtual(estado);
  const diasMetas = diasDasMetas(painel.marcos);
  // Tour: depois do carregamento e depois de qualquer tela de abertura (brasa/apagando); "Ver o tour de novo" força.
  const cenaAbrindo = Boolean(cena) || cenaDeAbertura(estado, hoje, lerLocal(CHAVE_ADIADO)) !== null;
  const mostrarTour = reverTour || telaDeAbertura({ carregado: true, cenaPrioritaria: cenaAbrindo, tourPendente: tourFalta, naAbas: vista.v === "abas" }) === "tour";
  const fimDoTour = (acender: boolean) => {
    marcarVistos(todosIds(NOVIDADES_DA_PLATAFORMA), TOUR_VERSAO);
    gravarLocal("chama-popup-avisos", hoje); // o tour já falou dos avisos: sem popup logo depois
    pedirAvisos("pos-tour"); // e o cartão "Ative as notificações" entra logo depois do tour (ou de pular)
    setReverTour(false);
    setAba("hoje");
    aoTopo();
    if (!acender) return;
    const st = statusDoDia(estado, diaAtual(estado), hoje, pago, plataforma);
    const proximo = (["leu", "orou", "missao"] as Check[]).find((k) => !estado.checks[diaAtual(estado)]?.[k]);
    if (st !== "pago" && st !== "amanha" && proximo) setVista({ v: "passo", dia: diaAtual(estado), passo: proximo });
  };
  const irNovidade = (destino: DestinoNovidade) => {
    setPopupAvisos(false);
    setDestacadas([]);
    const st = statusDoDia(estado, diaAtual(estado), hoje, pago, plataforma);
    if (destino === "ouvir" && temAudio(diaAtual(estado)) && st !== "pago" && st !== "amanha") irPara({ v: "passo", dia: diaAtual(estado), passo: "leu" });
    else if (destino === "premium") irPara({ v: "pagamento" });
    else if (destino === "tesouro") irPara({ v: "tesouro" });
    else if (destino === "metas") irPara({ v: "metas" });
    else if (destino === "perfil") irPara({ v: "perfil" });
    else if (destino === "duelo") irPara({ v: "duelo" });
    else if (destino === "jornada" || destino === "ouvir") irPara({ v: "jornada" });
    else if (destino === "irmaos" || destino === "comunidade") irAba("comunidade");
    else if (destino === "batepapo") irAba("batepapo");
    else irAba(destino);
  };
  const abrirFichaLiga = (l: Linha) => { if (l.voce) irPara({ v: "perfil" }); else { setFichaLiga(l); aoTopo(); } };
  const metaDe = (dia: number): Meta | null => metaDoDia(dia, painel.marcos ?? [], diasMetas);

  const agir: (a: Parameters<Armazem["agir"]>[0]) => Promise<RespostaAcao | null> = async (a) => {
    if (ocupado.current) return null;
    ocupado.current = true;
    try {
      // Entra na mesma fila dos passos do dia: o maná (e as compras) só sai depois que o servidor gravou o que veio antes.
      // Sem isso, quem tocava rápido ouvia "O maná abre depois que você faz o dia" e tinha de tocar de novo.
      const envio = fila.current.then(() => armazem.agir(a));
      fila.current = envio.then(() => undefined, () => undefined);
      const r = await envio;
      if (naFila.current === 0) setPainel(r); // há passo mais novo a caminho: a resposta dele é que vale
      if (a.tipo.startsWith("comprar")) tocarSom("compra");
      if (r.xpGanho > 0) {
        const k = Date.now();
        setXpPop({ n: r.xpGanho, k });
        window.setTimeout(() => setXpPop((x) => (x && x.k === k ? null : x)), 1700);
      }
      return r;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não deu certo. Tente de novo.");
      return null;
    } finally {
      ocupado.current = false;
    }
  };

  /**
   * Resposta instantânea: roda a MESMA regra pura (aplicarAcao) na hora e atualiza a tela; o servidor grava em segundo plano.
   * Falhou: tenta de novo uma vez; se continuar falhando, avisa e recarrega o estado verdadeiro do servidor.
   */
  const agirOtimista = (acao: Acao, aoServidor?: (r: RespostaAcao) => void) => {
    const previsto = aplicarAcao(estado, acao, hoje, pago, diasMetas, { agora: Date.now(), maxBrasas: maxBrasasDoPlano(painel.perfil.plano, 2, plataforma), plataforma });
    if (previsto.erro) { toast(previsto.erro); return previsto; }
    // Baú é sorteado no SERVIDOR (o sorteio daqui é outro): a previsão não mostra baú novo; ele chega na resposta (receberBaus).
    // Antes o aparelho "ganhava" um baú que o servidor não tinha → "Este baú não existe mais." (18/12).
    const naTela = previsto.novosBaus?.length ? { ...previsto.estado, extras: { ...(previsto.estado.extras ?? {}), baus: estado.extras?.baus } } : previsto.estado;
    setPainel((p) => (p ? { ...p, estado: naTela } : p));
    if (previsto.xpGanho > 0) {
      const k = Date.now();
      setXpPop({ n: previsto.xpGanho, k });
      window.setTimeout(() => setXpPop((x) => (x && x.k === k ? null : x)), 1700);
    }
    naFila.current += 1;
    fila.current = fila.current.then(async () => {
      let r: RespostaAcao | null = null;
      let doServidor = "";
      for (let tentativa = 0; tentativa < 2 && !r; tentativa += 1) {
        try { r = await armazem.agir(acao); } catch (e) {
          // fetch sem rede lança TypeError; o servidor que respondeu com erro lança Error com a mensagem dele.
          const semRede = e instanceof TypeError || !navigator.onLine;
          if (!semRede) { doServidor = e instanceof Error ? e.message : ""; console.error("chama-agir", acao.tipo, e); if (tentativa === 0) await new Promise((ok) => window.setTimeout(ok, 800)); continue; }
          if (tentativa === 0) { toast("Sem conexão. Tentando salvar de novo…"); await new Promise((ok) => window.setTimeout(ok, 1500)); }
        }
      }
      naFila.current -= 1;
      if (!r) { toast(doServidor ? `Não deu para salvar (${doServidor}). Desfizemos a última ação.` : "Não deu para salvar. Desfizemos a última ação."); carregar(); return; }
      if (naFila.current === 0) setPainel(r); // só a última resposta vale (as anteriores já estão na tela)
      aoServidor?.(r);
    });
    return previsto;
  };
  const receberBaus = (r: RespostaAcao) => { if (r.novosBaus?.length) setBausNovos((l) => [...l, ...r.novosBaus!.filter((b) => !l.some((x) => x.id === b.id))]); };

  const marcar = (dia: number, check: Check) => {
    const r = agirOtimista({ tipo: "check", dia, check }, receberBaus);
    if (r.erro) return;
    if (!r.completouDia) tocarSom("passo"); // dia completo tem o som da chama, na tela dela
    if (r.completouDia) irPara({ v: "acendeu", r: { completouDia: r.completouDia, novasMedalhas: r.novasMedalhas, ganhouBrasa: r.ganhouBrasa, xpGanho: r.xpGanho } });
    else voltarAoDia();
  };

  const abrirDia = (dia: number) => {
    const a = podeAbrir(estado, dia, hoje, pago, plataforma);
    if (a.ok) return irPara(estado.concluidos[dia] ? { v: "dia", dia } : { v: "abas" });
    if (a.motivo === "pagamento") return irPara({ v: "pagamento" });
    toast(a.motivo === "amanha" ? "Este dia abre amanhã. A chama se alimenta um dia de cada vez." : "Complete os dias anteriores primeiro.");
  };

  const compartilhar = async () => {
    const d = conteudo(Math.max(1, Math.min(atual, TOTAL_DIAS))) ?? painel.dias[0];
    try {
      const blob = await gerarCartao({ chama: estado.chama, versiculo: d?.versiculo ?? "O fogo arderá continuamente sobre o altar; não se apagará.", referencia: d?.referencia ?? "Levítico 6:13", app: marca });
      const como = await compartilharCartao(blob, `🔥 ${diasTxt(estado.chama)} de chama acesa`);
      if (como === "baixado") toast("Imagem salva. Agora é só postar no seu story.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não deu para gerar a imagem.");
    }
  };

  const papelDeParede = async () => {
    try {
      const blob = await gerarPapelDeParede({ chama: estado.chama, app: marca });
      const como = await compartilharCartao(blob, `🔥 ${diasTxt(estado.chama)} de chama acesa`, "papel-de-parede-chama.png");
      if (como === "baixado") toast("Imagem salva. Abra nas fotos e use como tela de bloqueio.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não deu para gerar a imagem.");
    }
  };

  const comUtm = (url: string | null, content: string) => {
    if (!url) return null;
    try {
      return tagLink(url, { medium: "cadeado", campaign: "chama-acesa", content, origin: lerUtm?.() ?? null, provider: "eduzz", email }).url;
    } catch {
      return url;
    }
  };
  // WEB: o Premium é cobrado pela Eduzz (links do servidor, com origem/UTM). ANDROID: nenhum link externo; só Google Play.
  const hrefsPremium = android ? { vitalicio: null, mensal: null } : { vitalicio: comUtm(painel.ofertas?.vitalicioUrl ?? null, "premium-vitalicio"), mensal: comUtm(painel.ofertas?.mensalUrl ?? null, "premium-mensal") };
  // Android: compra pelo Google Play; depois de validada no servidor, recarrega o painel (Premium ativo).
  const validarNoServidor = async (sku: string, purchaseToken: string) => (armazem.googlePlay ? armazem.googlePlay.validar(sku, purchaseToken) : { ok: false, erro: "Cobrança indisponível." });
  const comprarPremium = async (plano: PlanoCompra) => {
    const r = await comprar(plano, { enviar: validarNoServidor });
    if (r.estado === "ok") void carregar();
    return r;
  };
  const restaurar = async (): Promise<string> => {
    const r = await restaurarCompras({ enviar: validarNoServidor });
    if (r.estado !== "ok") return r.mensagem;
    if (r.recuperadas > 0) { void carregar(); return "Pronto! Seu Premium foi restaurado. 🔥"; }
    return "Não encontrei compras do Premium nesta conta Google.";
  };

  const linkConvite = `${painel.conviteBase}?ref=${painel.codigo}`;
  const textoConvite = `Tô fazendo um desafio de 21 dias com Deus, 5 minutos por dia, e tô com ${estado.chama} ${estado.chama === 1 ? "dia" : "dias"} de chama acesa 🔥 O app é grátis. Entra pelo meu link e a gente vira amigo na hora: ${linkConvite}`;
  const sit = situacaoNaLiga(estado, hoje, painel.hora, painel.semente, painel.ligas, painel.nome, painel.ranking, painel.outrosReais);
  const res = estado.liga.resultado;

  const concl = diasConcluidos(estado);
  const proxima = proximaMeta(estado.chama, diasMetas);
  const alcancadas = metasAlcancadas(estado, painel.marcos ?? []);
  const nomeMeta = (dia: number) => {
    const m = metaDe(dia);
    return m?.nome && !m.generica ? m.nome : `${diasTxt(dia)} de chama`;
  };
  const diasFeitos = new Set(Object.values(estado.concluidos));
  const ultimaLiga = estado.liga.indice >= painel.ligas.ligas.length - 1;
  const proximaLiga = ultimaLiga ? null : painel.ligas.ligas[estado.liga.indice + 1];
  const eu = sit.linhas.find((l) => l.voce);
  const primeiroNome = (painel.nome || "").trim().split(/\s+/)[0];
  const saudacao = painel.hora < 12 ? "Bom dia" : painel.hora < 18 ? "Boa tarde" : "Boa noite";
  const tempoLiga = `${sit.restante.dias}d ${sit.restante.horas}h`;
  const regraLiga = [proximaLiga ? `os ${sit.limites.sobem} primeiros sobem` : "", estado.liga.indice > 0 && sit.limites.descem > 0 ? `os ${sit.limites.descem} últimos descem` : ""].filter(Boolean).join("; ").replace(/^./, (c) => c.toUpperCase());
  const contagemSino = (avisosAtivos ? 0 : 1) + (manaPendente ? 1 : 0) + novidadesNovas;
  const semana = metaDaSemana(Object.values(estado.concluidos), hoje, feitoHoje);
  const convitesNovos = convitesParaAvisar(painel.amigosLista, vistasTodas, hoje);
  // ------------------------------------------------------------ vistas de tela cheia
  let corpo: React.ReactNode = null;
  if (vista.v === "abas" && res) {
    const de = painel.ligas.ligas[Math.min(res.liga, painel.ligas.ligas.length - 1)];
    const para = painel.ligas.ligas[Math.min(res.para, painel.ligas.ligas.length - 1)];
    corpo = <CenaLiga key={res.semana} chama={estado.chama} res={res} de={de.nome} para={para.nome} onContinuar={() => void agir({ tipo: "limparResultadoLiga" })} />;
  } else if (vista.v === "pratica") {
    corpo = (
      <Desafio
        banco={painel.versiculos}
        vistos={estado.praticas}
        versos={estado.extras?.versos}
        onFim={(acertos, ids, certos) => agir({ tipo: "pratica", acertos, ids, certos })}
        valeXp={rodadasComXpRestantes(estado.extras, hoje) > 0}
        mult={multiplicadorXp(estado.extras ?? {}, Date.now())}
        topo={<PocaoCard estado={estado} hoje={hoje} agir={agir} toast={toast} feitoHoje={feitoHoje} compacto />}
        onSair={voltar}
        onAbrirVersiculo={(ref) => void abrirVersiculo(ref)}
      />
    );
  } else if (vista.v === "duelo" && armazem.duelos) {
    corpo = (
      <DueloTela
        key={vista.id ?? "lista"}
        duelos={armazem.duelos}
        amigos={painel.amigosBrasa?.length ? painel.amigosBrasa : amigosBancada}
        eu={{ nome: painel.nome, foto: painel.perfil.foto }}
        id={vista.id}
        onSair={voltar}
        onComunidade={() => { irPara({ v: "abas" }); setAba("comunidade"); }}
        onAbrirVersiculo={(ref) => void abrirVersiculo(ref)}
      />
    );
  } else if (vista.v === "passo") {
    const d = conteudo(vista.dia);
    corpo = d ? (
      <Passo
        key={`${vista.dia}-${vista.passo}`}
        dia={d}
        passo={vista.passo}
        feito={Boolean(estado.checks[vista.dia]?.[vista.passo])}
        onVoltar={voltarAoDia}
        onLerCapitulo={() => void abrirVersiculo(d.referencia, vista.dia)}
        leitura={vista.dia > TOTAL_DIAS ? leitura : null}
        onAbrirLeitura={(l) => abrirLeitura(l, vista.dia)}
        premium={audioOk}
        onPremium={() => irPara({ v: "pagamento" })}
        onConcluir={() => marcar(vista.dia, vista.passo)}
      />
    ) : (
      <Vazio onVoltar={() => irPara({ v: "abas" })} />
    );
  } else if (vista.v === "dia") {
    const d = conteudo(vista.dia);
    corpo = d ? <Revisao dia={d} onVoltar={() => irPara({ v: "abas" })} premium={audioOk} onPremium={() => irPara({ v: "pagamento" })} /> : <Vazio onVoltar={() => irPara({ v: "abas" })} />;
  } else if (vista.v === "pagamento") {
    corpo = android ? (
      <PremiumTela playLigado={billing} onComprar={comprarPremium} onVoltar={() => irPara({ v: "abas" })} />
    ) : (
      <PremiumWebTela hrefs={hrefsPremium} onVoltar={() => irPara({ v: "abas" })} />
    );
  } else if (vista.v === "acendeu") {
    corpo = (
      <Acendeu
        chama={estado.chama}
        r={vista.r}
        convitePremium={podeConvidarPremium(premium, lerLocal("chama-premium-convite"), hoje) && (android ? billing : Boolean(hrefsPremium.vitalicio || hrefsPremium.mensal))}
        premium={premium}
        onConvidar={() => setConvidar(true)}
        onVerPremium={() => { gravarLocal("chama-premium-convite", hoje); irPara({ v: "pagamento" }); }}
        extra={manaPendente ? <button type="button" className="ch-btn ch-btn-claro" onClick={() => irPara({ v: "mana" })}>Recolher o maná do dia</button> : null}
        nomeMeta={(id) => metaDe(Number(id.replace("meta", "")))?.nome ?? id}
        onCompartilhar={() => void compartilhar()}
        onContinuar={() => {
          if (vista.r.completouDia === 1 && !estado.lembrete) irPara({ v: "lembrete" });
          else if (vista.r.completouDia === TOTAL_DIAS) irPara({ v: "celebracao" });
          else {
            const nova = vista.r.novasMedalhas.filter((m) => /^meta\d+$/.test(m)).map((m) => Number(m.slice(4))).sort((x, y) => y - x)[0];
            const vistas = lerMetasVistas(lerLocal(CHAVE_METAS_VISTAS));
            if (nova && deveComemorarMeta(nova, diasMetas, vistas)) {
              gravarLocal(CHAVE_METAS_VISTAS, JSON.stringify([...vistas, nova]));
              irPara({ v: "meta", dia: nova });
            } else irPara({ v: "abas" });
          }
        }}
      />
    );
  } else if (vista.v === "lembrete") {
    corpo = (
      <Lembrete
        chama={estado.chama}
        onSalvar={async (horario) => {
          if (onAtivarPush) {
            try {
              await onAtivarPush();
            } catch (e) {
              toast(e instanceof Error ? e.message : "Não deu para ligar os avisos.");
            }
          }
          await agir({ tipo: "lembrete", horario });
          irPara({ v: "abas" });
        }}
        instalarForcar={instalarForcar}
        semPush={!onAtivarPush}
        onDepois={() => {
          // Já perguntou hoje: o popup dos avisos só volta amanhã.
          try {
            localStorage.setItem("chama-popup-avisos", painel.hoje);
          } catch {
            /* segue */
          }
          irPara({ v: "abas" });
        }}
      />
    );
  } else if (vista.v === "celebracao") {
    corpo = (
      <div className="ch-cheia ch-celebra">
        <div className="ch-confete" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 7 + 3) % 100}%`, animationDelay: `${(i % 7) * 0.25}s` }} />)}</div>
        <Chama dias={estado.chama} acendendo />
        <h1>Jornada completa!</h1>
        <p className="ch-grande">Você manteve o fogo aceso por {TOTAL_DIAS} dias.</p>
        <p className="ch-suave">“O fogo arderá continuamente sobre o altar; não se apagará.” Levítico 6:13. Agora o desafio é fazer disso um estilo de vida.</p>
        {painel.oferta365Url && (
          <div className="ch-card ch-oferta">
            <span className="ch-etiqueta">Continue acesa</span>
            <h2>Chama Acesa 365</h2>
            <p>O ano inteiro com a mesma rotina de 5 minutos por dia.</p>
            <a className="ch-btn ch-btn-grande" href={painel.oferta365Url} target="_blank" rel="noreferrer">Quero o ano inteiro</a>
          </div>
        )}
        <button type="button" className="ch-btn ch-btn-claro" onClick={() => void compartilhar()}>Compartilhar minha chama</button>
        <button type="button" className="ch-link" onClick={() => irPara({ v: "abas" })}>Ver minhas conquistas</button>
      </div>
    );
  }

  const maxBrasas = maxBrasasDoPlano(painel.perfil.plano, 2, plataforma);
  // "Agora não" (e qualquer saída da tela de chama apagando) guarda o dia: não aparece de novo hoje, mas dá para restaurar até o prazo.
  const fecharApagando = () => {
    gravarLocal(CHAVE_ADIADO, hoje);
    setCena(null);
  };
  if (vista.v === "abas" && cena?.tipo === "brasa") {
    corpo = (
      <CenaBrasa
        chama={cena.chama}
        salvos={cena.salvos}
        brasas={cena.brasas}
        semana={cena.semana}
        onContinuar={() => {
          setCena(null);
          void agir({ tipo: "limparAvisos" });
        }}
      />
    );
  } else if (vista.v === "abas" && cena?.tipo === "apagando") {
    corpo = (
      <CenaApagando
        r={cena.r}
        hoje={hoje}
        talentos={estado.talentos ?? 0}
        chamaAtual={estado.chama}
        brasas={estado.brasas}
        maxBrasas={maxBrasas}
        onRestaurar={async () => Boolean(await agir({ tipo: "restaurar", modo: "talentos" }))}
        onComprarBrasa={async () => Boolean(await agir({ tipo: "comprarBrasa" }))}
        onAgoraNao={fecharApagando}
        onContinuar={() => {
          fecharApagando();
          void agir({ tipo: "limparAvisos" });
        }}
        onLeitura={() => { fecharApagando(); irPara({ v: "volta" }); }}
        onPratica={() => { fecharApagando(); irPara({ v: "pratica" }); }}
        onFazerDia={() => { fecharApagando(); voltarAoDia(); }}
      />
    );
  }
  if (vista.v === "mana") {
    corpo = (
      <ManaTela
        mana={estado.extras?.mana}
        hoje={hoje}
        ontem={somarDias(hoje, -1)}
        onRecolher={async () => (await agir({ tipo: "abrirMana" }))?.mana ?? null}
        onVoltar={() => irPara({ v: "abas" })}
      />
    );
  } else if (vista.v === "marcoVersos") {
    corpo = (
      <div className="ch-cheia ch-celebra">
        <div className="ch-confete" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 7 + 3) % 100}%`, animationDelay: `${(i % 7) * 0.25}s` }} />)}</div>
        <Chama dias={30} acendendo />
        <h1>{vista.n.toLocaleString("pt-BR")} versículos lidos!</h1>
        <p className="ch-grande">A Palavra está criando raiz em você.</p>
        <p className="ch-suave">“Lâmpada para os meus pés é a tua palavra, e luz para o meu caminho.” Salmos 119:105</p>
        <button type="button" className="ch-btn ch-btn-grande" onClick={() => irPara({ v: "abas" })}>Continuar</button>
      </div>
    );
  } else if (vista.v === "tesouro") {
    corpo = (
      <TesouroTela
        estado={estado}
        max={maxBrasas}
        vitalicio={maxBrasas > 2}
        hoje={hoje}
        onVoltar={voltar}
        extras={<><PocaoCard estado={estado} hoje={hoje} agir={agir} toast={toast} feitoHoje={feitoHoje} /><LojaPersonagemCard estado={estado} onAbrir={() => { voltarRef.current = { v: "tesouro" }; irPara({ v: "personagem" }); }} /><ExtrasCard estado={estado} hoje={hoje} agir={agir} toast={toast} amigos={painel.amigosBrasa} onPraticar={() => irPara({ v: "pratica" })} /></>}
        onComprarBrasa={() => { if (!agirOtimista({ tipo: "comprarBrasa" }).erro) { tocarSom("compra"); toast("Brasa guardada. Sua chama está mais protegida."); } }}
        baus={contarBaus(estado.extras)}
        onAbrirBaus={() => irPara({ v: "bau", baus: lerBaus(estado.extras).pendentes.map((b) => ({ id: b.id, origem: b.origem, nivel: b.nivel })), depois: { v: "tesouro" } })}
        onRestaurar={async () => { if (await agir({ tipo: "restaurar", modo: "talentos" })) { toast("A chama voltou!"); voltar(); } }}
      />
    );
  } else if (vista.v === "personagem") {
    corpo = (
      <PersonagemTela
        estado={estado}
        nome={painel.nome}
        agir={agir}
        toast={toast}
        onVoltar={voltar}
        onTesouro={() => { voltarRef.current = { v: "personagem" }; irPara({ v: "tesouro" }); }}
      />
    );
  } else if (vista.v === "volta") {
    corpo = (
      <LeituraVoltaTela
        feito={Boolean(estado.restauravel?.passos.leitura)}
        onVoltar={() => irPara({ v: "abas" })}
        onConcluir={async () => { if (await agir({ tipo: "leituraVolta" })) irPara({ v: "abas" }); }}
      />
    );
  }

  if (vista.v === "amigos" && armazem.amigos) {
    corpo = <AmigosTela amigos={armazem.amigos} codigo={painel.codigo} linkConvite={linkConvite} textoConvite={textoConvite} abrirEm={vista.aba} rodapeFeed={<Anuncio tela="feed" premium={premium} />} premium={premium} onPremium={() => irPara({ v: "pagamento" })} onVoltar={voltar} />;
  } else if (vista.v === "conta" && armazem.conta) {
    corpo = (
      <ContaTela
        armazem={armazem.conta}
        onVoltar={voltar}
        onNotificacoes={() => { voltar(); setPopupAvisos(true); }}
        dicaAvisos={pushPermission() === "denied" ? dicaPermissaoNegada(sistemaDoAparelho()) : undefined}
        onMudou={carregar}
        onAssinar={() => irPara({ v: "pagamento" })}
        onPersonagem={() => { voltarRef.current = { v: "conta" }; irPara({ v: "personagem" }); }}
        plataforma={plataforma}
        extraConta={android && billing ? <RestaurarCompras onRestaurar={restaurar} /> : undefined}
        // TODO(play-billing): "Apoie o Chama Acesa" (gratidão/doação) no Android teria de ser Play Billing; por ora escondido.
        onSair={onSair}
        codigo={painel.codigo}
        linkConvite={linkConvite}
        textoConvite={textoConvite}
        chama={estado.chama}
        ligaNome={sit.liga.nome}
        lembrete={estado.lembrete}
        tema={tema}
        onTema={trocarTema}
        letra={letra}
        onLetra={trocarLetra}
        topo={
          <ResumoConta
            talentos={estado.talentos ?? 0}
            brasas={estado.brasas}
            maxBrasas={maxBrasas}
            versos={totalVersos}
            desde={estado.inicio}
            manaPendente={manaPendente}
            feitoHoje={feitoHoje}
            onTesouro={() => irPara({ v: "tesouro" })}
            onMana={() => irPara({ v: "mana" })}
          />
        }
      />
    );
  } else if (vista.v === "bau") {
    const depois = vista.depois;
    corpo = (
      <BauTela
        baus={vista.baus}
        onAbrir={async (id) => (await agir({ tipo: "abrirBau", id }))?.premioBau ?? null}
        onFim={() => { rolarAteODia.current = depois.v === "abas"; irPara(depois); }}
      />
    );
  } else if (vista.v === "perfil") {
    corpo = (
      <PerfilTela
        nome={painel.nome} foto={painel.perfil.foto} desde={estado.inicio} chama={estado.chama} talentos={estado.talentos ?? 0} metas={alcancadas.length}
        brasas={estado.brasas} maxBrasas={maxBrasas} amigosN={amigosN} guardados={versiculosGuardados(estado.extras?.versos)}
        codigo={painel.codigo} linkConvite={linkConvite} textoConvite={textoConvite} semana={semana}
        onVoltar={() => { voltarRef.current = { v: "abas" }; irPara({ v: "abas" }); }}
        onAmigos={() => doPerfil({ v: "amigos", aba: "amigos" })}
        onGuardados={() => doPerfil({ v: "pratica" })}
        onTesouro={() => doPerfil({ v: "tesouro" })}
        onMetas={() => doPerfil({ v: "metas" })}
        onJornada={() => doPerfil({ v: "jornada" })}
        onConta={() => doPerfil({ v: "conta" })}
        onPersonagem={() => doPerfil({ v: "personagem" })}
        onPapel={() => void papelDeParede()}
        onTour={() => { irPara({ v: "abas" }); setAba("hoje"); setReverTour(true); }}
        instalar={visaoInstalar !== "nada" ? <InstalarApp forcar={instalarForcar} /> : undefined}
      />
    );
  } else if (vista.v === "metas") {
    corpo = (
      <MetasTela
        estado={estado} proxima={proxima} nomeMeta={nomeMeta} diasMetas={diasMetas} alcancadas={alcancadas} maxBrasas={maxBrasas} semana={semana} hoje={hoje}
        onVoltar={() => { voltarRef.current = { v: "abas" }; irPara({ v: "perfil" }); }}
        onEstudo={(dia) => { voltarRef.current = { v: "perfil" }; irPara({ v: "estudo", dia }); }}
        onTesouro={() => { voltarRef.current = { v: "metas" }; irPara({ v: "tesouro" }); }}
      />
    );
  } else if (vista.v === "jornada") {
    corpo = (
      <JornadaTela
        estado={estado} hoje={hoje} feitoHoje={feitoHoje} atual={atual} proxima={proxima} concl={concl} alcancadas={alcancadas.length}
        capitulos={capitulos} totalVersos={totalVersos} statusDe={(n) => statusDoDia(estado, n, hoje, pago, plataforma)}
        onDia={(n, st) => { if (st === "hoje") irPara({ v: "abas" }); else abrirDia(n); }}
        onVoltar={() => { voltarRef.current = { v: "abas" }; irPara({ v: "perfil" }); }}
      />
    );
  } else if (vista.v === "meta") {
    const m = metaDe(vista.dia);
    corpo = (
      <CenaMeta
        dia={vista.dia}
        nome={m?.nome}
        temEstudo={Boolean(m && m.estudo)}
        onEstudo={() => irPara({ v: "estudo", dia: vista.dia })}
        onCompartilhar={() => void compartilhar()}
        onContinuar={() => irPara({ v: "abas" })}
      />
    );
  } else if (vista.v === "estudo") {
    const m = metaDe(vista.dia);
    corpo = m ? (
      <Estudo
        meta={m}
        feito={estado.medalhas.includes(idEstudo(vista.dia))}
        onVoltar={() => { voltarRef.current = { v: "perfil" }; irPara({ v: "metas" }); }}
        onConcluir={() => {
          const r = agirOtimista({ tipo: "estudo", dia: vista.dia });
          if (!r.erro) { voltarRef.current = { v: "perfil" }; irPara({ v: "metas" }); }
        }}
      />
    ) : (
      <Vazio onVoltar={() => irPara({ v: "abas" })} />
    );
  }

  if (corpo) {
    return (
      <Raiz tema={tema} letra={letra}>
        {corpo}
        {xpPop && <div className="ch-xp-pop" key={xpPop.k} aria-live="polite">+{xpPop.n} XP</div>}
        {aviso && <p className="ch-toast" role="status">{aviso}</p>}
      </Raiz>
    );
  }

  // ------------------------------------------------------------ abas
  const irAba = (id: Aba) => { setAbrirEm(null); setAba(id); setFichaLiga(null); aoTopo(); };
  const ABAS: { id: Aba; icone: IdAba; nome: string }[] = [
    { id: "hoje", icone: "hoje", nome: "Hoje" },
    { id: "biblia", icone: "biblia", nome: "Bíblia" },
    { id: "comunidade", icone: "comunidade", nome: "Comunidade" },
    { id: "batepapo", icone: "batepapo", nome: "Bate-papo" },
    { id: "liga", icone: "liga", nome: "Liga" },
  ];
  const topo = (
    <Topo
      nome={painel.nome} foto={painel.perfil.foto} chama={estado.chama} talentos={estado.talentos ?? 0} liga={sit.liga.nome} sinoN={contagemSino}
      onPerfil={() => irPara({ v: "perfil" })}
      onSino={() => (manaPendente && novidadesNovas === 0 ? irPara({ v: "mana" }) : setPopupAvisos(true))}
    />
  );
  return (
    <Raiz tema={tema} letra={letra}>
      {estado.avisos.includes("chama_restaurada") && (
        <Faixa tom="brasa" onFechar={() => void agir({ tipo: "limparAvisos" })}>
          <b>A chama voltou!</b> {diasTxt(estado.chama)} de chama acesa. “Tinha-se perdido, e foi achado.”
        </Faixa>
      )}
      {estado.avisos.includes("chama_apagou") && !estado.restauravel && (
        <Faixa tom="apagou" onFechar={() => void agir({ tipo: "limparAvisos" })}>
          <b>A chama apagou.</b> Sem problema: a jornada continua do dia {atual}. Acenda de novo hoje.
        </Faixa>
      )}
      {armazem.duelos && <FaixaDuelo painel={duelosPainel} duelos={armazem.duelos} onEntrar={(id) => irPara({ v: "duelo", id })} onMudou={() => void atualizarDuelos()} toast={toast} />}
      {convitesNovos.map((c) => (
        <Faixa key={c.codigo} tom="brasa" onFechar={() => marcarVistos([`convite:${c.codigo}`])}>
          {textoAvisoConvite(c.nome)}
        </Faixa>
      ))}

      {aba === "hoje" && (
        <section className="ch-tela">
          {topo}
          <ChamaHero chama={estado.chama} feitoHoje={feitoHoje} restauravel={Boolean(estado.restauravel && hoje <= estado.restauravel.ate)} />

          {estado.restauravel && hoje <= estado.restauravel.ate && (
            <RestaurarCard
              r={estado.restauravel}
              hoje={hoje}
              talentos={estado.talentos ?? 0}
              onLeitura={() => irPara({ v: "volta" })}
              onPratica={() => irPara({ v: "pratica" })}
              onFazerDia={() => document.querySelector(".ch-missao")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              onTalentos={async () => { if (await agir({ tipo: "restaurar", modo: "talentos" })) toast("A chama voltou!"); }}
            />
          )}
          {!feitoHoje && !estado.restauravel && <AvisoNoite brasas={estado.brasas} hora={painel.hora} chama={estado.chama} />}

          <MissaoCard
            atual={atual}
            dia={conteudo(atual)}
            status={statusDoDia(estado, atual, hoje, pago, plataforma)}
            checks={estado.checks[atual]}
            jejum={Boolean(estado.jejum[atual])}
            onPasso={(passo) => {
              if (passo === "orou") prepararAudio(); // o toque que abre a oração destrava o áudio no iPhone
              irPara({ v: "passo", dia: atual, passo });
            }}
            onJejum={(valor) => agirOtimista({ tipo: "jejum", dia: atual, valor })}
          />

          <MetaSemanaCard meta={semana} proxima={nomeMeta(proxima)} onAbrir={() => irPara({ v: "metas" })} />
          <BarraTesouro brasas={estado.brasas} max={maxBrasas} talentos={estado.talentos ?? 0} onAbrir={() => irPara({ v: "tesouro" })} />

          {contarBaus(estado.extras) > 0 && (
            <button type="button" className="ch-btn ch-btn-claro ch-bau-aviso" onClick={() => irPara({ v: "bau", baus: lerBaus(estado.extras).pendentes.map((b) => ({ id: b.id, origem: b.origem, nivel: b.nivel })), depois: { v: "abas" } })}>🎁 {textoBausParaAbrir(contarBaus(estado.extras))}</button>
          )}
          {manaPendente && <ManaPronto onAbrir={() => irPara({ v: "mana" })} />}
          {armazem.ofensivas && <OfensivaAmigos ofensivas={armazem.ofensivas} amigos={painel.amigosBrasa?.length ? painel.amigosBrasa : amigosBancada} vez={Object.keys(estado.concluidos).length} onComunidade={() => irAba("comunidade")} />}
          <FaixaVigilia estado={estado} />
          <PocaoCard estado={estado} hoje={hoje} agir={agir} toast={toast} feitoHoje={feitoHoje} />

          {visaoInstalar !== "nada" && !cartaoInstalarFechado && !mostrarTour && <InstalarApp forcar={instalarForcar} onFechar={() => { setCartaoInstalarFechado(true); gravarLocal("chama-cartao-instalar", "fechado"); }} />}
          {!painel.perfil.foto && !painel.semNome && !mostrarTour && (
            <button type="button" className="ch-cartao-perfil" onClick={() => irPara({ v: "personagem" })}>
              <Avatar nome={painel.nome} foto={null} tamanho={40} />
              <span><b>Crie seu personagem</b><small>Monte seu avatar do tempo de Jesus: é assim que os irmãos te encontram.</small></span>
            </button>
          )}
          <button type="button" className="ch-btn ch-btn-claro ch-btn-desafio" onClick={() => irPara({ v: "pratica" })}>
            <span>Desafio da Palavra</span>
            <small>{rodadasComXpRestantes(estado.extras, hoje) > 0 ? `5 perguntas · ${rodadasComXpRestantes(estado.extras, hoje) === 1 ? "1 rodada" : `${rodadasComXpRestantes(estado.extras, hoje)} rodadas`} com XP hoje` : "Treino: o XP volta amanhã"}</small>
          </button>
          {armazem.duelos && (
            <button type="button" className="ch-btn ch-btn-claro ch-btn-desafio" onClick={() => irPara({ v: "duelo" })}>
              <span>Duelo com um amigo</span>
              <small>Os dois ao mesmo tempo: quem acertar mais vence</small>
            </button>
          )}
        </section>
      )}

      {aba === "comunidade" && (
        armazem.amigos ? (
          <IrmaosTela premium={premium} admin={painel.perfil.plano === "admin"} amigos={armazem.amigos} chat={chatArmazem} abrirPerfil={abrirPerfilCom} abrirSeg={abrirSegCom} onUsado={() => { setAbrirPerfilCom(null); setAbrirSegCom(null); }} onMensagem={(c) => { setAbrirChat(c); irAba("batepapo"); }} onPremium={() => irPara({ v: "pagamento" })} topo={topo} onConvidar={() => setConvidar(true)} onMudou={carregar} onIrHoje={() => irAba("hoje")} onPersonagem={() => { voltarRef.current = { v: "abas" }; irPara({ v: "personagem" }); }} />
        ) : (
          <section className="ch-tela">{topo}<h1 className="ch-tit-aba">Comunidade</h1><p className="ch-suave">A comunidade ainda não está disponível neste teste.</p></section>
        )
      )}

      {aba === "batepapo" && (
        armazem.amigos && chatArmazem ? (
          <BatepapoTela amigos={armazem.amigos} chat={chatArmazem} abrirChat={abrirChat} onUsado={() => setAbrirChat(null)} onNaoLidas={atualizarNaoLidas} onPremium={() => irPara({ v: "pagamento" })} onPerfil={(c) => { setAbrirPerfilCom(c); irAba("comunidade"); }} onVerAmigos={() => { setAbrirSegCom("amigos"); irAba("comunidade"); }} topo={topo} onMudou={carregar} onConversaAberta={() => pedirAvisos("primeiro-chat")} />
        ) : (
          <section className="ch-tela">{topo}<h1 className="ch-tit-aba">Bate-papo</h1><p className="ch-suave">O bate-papo ainda não está disponível neste teste.</p></section>
        )
      )}

      {aba === "liga" && fichaLiga?.codigo && armazem.amigos && (
        <div className="ch-cheia ch-passo ch-amigos">
          <PerfilAmigoTela amigos={armazem.amigos} codigo={fichaLiga.codigo} onVoltar={() => setFichaLiga(null)} onMudou={carregar} onMensagem={chatArmazem ? (c) => { setFichaLiga(null); setAbrirChat(c); irAba("batepapo"); } : undefined} />
        </div>
      )}
      {aba === "liga" && fichaLiga && (!fichaLiga.codigo || !armazem.amigos) && (
        <div className="ch-cheia ch-passo ch-amigos">
          <div className="ch-am-perfil">
            <button type="button" className="ch-voltar" aria-label="Voltar" onClick={() => setFichaLiga(null)}><IconeVoltar /></button>
            <div className="ch-am-perfil-topo">
              <Avatar nome={fichaLiga.nome} foto={fichaLiga.foto} anonimo={fichaLiga.anonimo} tamanho={96} />
              <h2>{fichaLiga.nome}</h2>
            </div>
            <div className="ch-am-numeros">
              <div><b>{fichaLiga.posicao}º</b><small>na liga</small></div>
              <div><b>{fichaLiga.xp}</b><small>XP na semana</small></div>
            </div>
          </div>
        </div>
      )}
      {aba === "liga" && !fichaLiga && (
        <section className="ch-tela">
          {topo}
          <header className="ch-liga-cab">
            <div>
              <span className="ch-data">Liga da semana</span>
              <h1>{sit.liga.nome}</h1>
            </div>
            <span className="ch-tempo">termina em {tempoLiga}</span>
          </header>
          <div className="ch-ligas-barra" aria-hidden="true">{painel.ligas.ligas.map((lg, i) => <i key={lg.id} className={i <= estado.liga.indice ? "on" : ""} />)}</div>
          <p className="ch-ligas-nomes">
            {painel.ligas.ligas.map((lg, i) => <span key={lg.id}>{i > 0 ? " · " : ""}{i === estado.liga.indice ? <b>{lg.nome}</b> : lg.nome}</span>)}
          </p>
          <p className="ch-suave" style={{ margin: 0 }}>
            Você está em {sit.posicao}º lugar{eu ? ` com ${eu.xp} XP` : ""}. {sit.liga.descricao ? `${sit.liga.descricao} ` : ""}{regraLiga ? `${regraLiga}.` : ""}
          </p>
          <Anuncio tela="liga" premium={premium} />
          {sit.modo === "real" && <p className="ch-liga-real">Ranking com membros de verdade da sua liga: aparecem só o primeiro nome e a foto.</p>}

          {sit.linhas.length >= 3 && (
            <section className="ch-podio" aria-label="Pódio">
              {[1, 0, 2].map((idx) => {
                const l = sit.linhas[idx];
                const tam = idx === 0 ? 68 : 56;
                return (
                  <button type="button" key={`${l.nome}-${l.posicao}`} className={`p${idx + 1} ch-liga-toque`} onClick={() => abrirFichaLiga(l)} aria-label={l.voce ? "Ver o seu perfil" : `Ver ${l.nome}`}>
                    <span className="avatar"><Avatar nome={l.nome} foto={l.voce ? l.foto ?? painel.perfil.foto : l.foto} anonimo={l.anonimo} tamanho={tam} /></span>
                    <span className="nome">{l.voce ? "Você" : l.nome}</span>
                    <div className="degrau"><b>{idx + 1}</b><small>{l.xp} XP</small></div>
                  </button>
                );
              })}
            </section>
          )}

          <section className="ch-tabela" aria-label="Classificação">
            {sit.linhas.slice(sit.linhas.length >= 3 ? 3 : 0).map((l, i, resto) => {
              const antes = i > 0 ? resto[i - 1].posicao : l.posicao - 1;
              return (
                <Fragment key={`${l.nome}-${l.posicao}`}>
                  {proximaLiga && antes === sit.limites.sobem && <div className="ch-div sobe">até o {sit.limites.sobem}º sobe para {proximaLiga.nome}</div>}
                  {estado.liga.indice > 0 && sit.limites.descem > 0 && l.posicao === sit.limites.tamanho - sit.limites.descem + 1 && <div className="ch-div desce">zona de descida</div>}
                  <button type="button" className={`ch-linha ch-liga-toque${l.voce ? " voce" : ""}`} onClick={() => abrirFichaLiga(l)} aria-label={l.voce ? "Ver o seu perfil" : `Ver ${l.nome}`}>
                    <span className="pos">{l.posicao}</span>
                    <Avatar nome={l.nome} foto={l.voce ? l.foto ?? painel.perfil.foto : l.foto} anonimo={l.anonimo} tamanho={36} />
                    <span className="nome">{l.voce ? "Você" : l.nome}</span>
                    <span className="xp">{l.xp} XP</span>
                  </button>
                </Fragment>
              );
            })}
          </section>
        </section>
      )}

      {aba === "biblia" && (<>{topo}<Biblia biblia={armazem.biblia} onAtivarPush={onAtivarPush} abrirEm={abrirEm} onVoltarDevocional={voltarAoDevocional} linkConvite={linkConvite} /></>)}

      <nav className="ch-nav" aria-label="Seções do app">
        <div className="ch-nav-barra">
          {ABAS.map((t) => (
            <button key={t.id} type="button" className={aba === t.id ? "on" : ""} aria-current={aba === t.id ? "page" : undefined} aria-label={t.nome} onClick={() => irAba(t.id)}>
              <IconeAba id={t.icone} />
              <span>{t.nome}</span>
              {t.id === "batepapo" && <Selo n={chatNaoLidas} />}
              {t.id === "comunidade" && <Selo n={painel.pedidosAmizade ?? 0} />}
            </button>
          ))}
        </div>
      </nav>
      {painel?.semNome && armazem.conta && (!mostrarTour || irNome) && !cartaoAvisos && (
        <PassoNome conta={armazem.conta} onSalvo={() => { setIrNome(false); void carregar(); pedirAvisos("pos-tour", true); }} />
      )}
      {cartaoAvisos && (
        <CartaoAvisos
          momento={cartaoAvisos.momento}
          variante={cartaoAvisos.variante}
          visao={cartaoAvisos.visao ?? (visaoInstalar === "nada" ? "ios" : visaoInstalar)}
          onDepois={() => setCartaoAvisos(null)}
          onAtivar={async () => {
            if (!onAtivarPush) throw new Error("Na bancada de testes os avisos não ligam; na versão instalada sim.");
            await onAtivarPush();
            setCartaoAvisos(null);
            setAvisosAtivos(true);
            toast("Avisos ligados. A chama vai te chamar.");
          }}
        />
      )}
      {mostrarTour && <Tour aba={aba === "comunidade" ? "irmaos" : aba === "batepapo" ? "irmaos" : aba} onAba={(a) => setAba(a === "irmaos" ? "comunidade" : a)} feitoHoje={feitoHoje} onFim={fimDoTour} visaoInstalar={visaoInstalar} />}
      {convidar && <ConviteSheet texto={textoConvite} link={linkConvite} onFechar={() => setConvidar(false)} chama={estado.chama} />}
      {popupAvisos && !convidar && (
        <PopupAvisos
          ativo={avisosAtivos}
          chama={estado.chama}
          horario={estado.lembrete}
          instalarForcar={instalarForcar}
          onFechar={() => { setPopupAvisos(false); setDestacadas([]); }}
          novidades={<>{painel?.semNome && <p className="ch-nota">Os irmãos ainda não sabem quem você é 🙏 <button type="button" className="ch-link" onClick={() => { setPopupAvisos(false); setIrNome(true); }}>Colocar meu nome</button></p>}<ListaNovidades itens={NOVIDADES_DA_PLATAFORMA} novas={destacadas} onAcao={irNovidade} /></>}
          onAtivar={async (horario) => {
            if (avisosAtivos) {
              if (horario !== estado.lembrete) await agir({ tipo: "lembrete", horario });
              setPopupAvisos(false);
              toast("Horário do lembrete salvo.");
              return;
            }
            if (!onAtivarPush) throw new Error("Na bancada de testes os avisos não ligam; na versão instalada sim.");
            try {
              await onAtivarPush();
            } catch (e) {
              if (horario !== estado.lembrete) await agir({ tipo: "lembrete", horario });
              throw e;
            }
            if (horario !== estado.lembrete) await agir({ tipo: "lembrete", horario });
            setPopupAvisos(false);
            toast("Avisos ligados. A chama vai te chamar.");
          }}
        />
      )}
      {xpPop && <div className="ch-xp-pop" key={xpPop.k} aria-live="polite">+{xpPop.n} XP</div>}
      {aviso && <p className="ch-toast" role="status">{aviso}</p>}
    </Raiz>
  );
}

/** "Terça, 24 de novembro" a partir de AAAA-MM-DD. */
function dataPorExtenso(data: string): string {
  try {
    const t = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${data}T12:00:00Z`)).replace("-feira", "");
    return t.charAt(0).toUpperCase() + t.slice(1);
  } catch {
    return data;
  }
}
/** "8 de agosto" a partir de AAAA-MM-DD. */
function dataCurta(data: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${data}T12:00:00Z`));
  } catch {
    return data;
  }
}

const ROTULO: Record<StatusDia, string> = { feito: "concluído", hoje: "aberto para hoje", amanha: "abre amanhã", bloqueado: "bloqueado", pago: "bloqueado até a compra" };
const ROTULO_CURTO: Record<StatusDia, string> = { feito: "feito", hoje: "hoje", amanha: "amanhã", bloqueado: "", pago: "" };

function Faixa({ tom, children, onFechar }: { tom: "brasa" | "apagou"; children: React.ReactNode; onFechar: () => void }) {
  return (
    <div className={`ch-faixa ${tom}`} role="status">
      <p>{children}</p>
      <button type="button" onClick={onFechar} aria-label="Fechar aviso">✕</button>
    </div>
  );
}

function Passo({ dia, passo, feito, onVoltar, onConcluir, onLerCapitulo, leitura, onAbrirLeitura, premium, onPremium }: { premium: boolean; onPremium: () => void; dia: Dia; passo: Check; feito: boolean; onVoltar: () => void; onConcluir: () => void; onLerCapitulo: () => void; leitura: LeituraDoDia | null; onAbrirLeitura: (l: LeituraDoDia) => void }) {
  const [resta, setResta] = useState(passo === "orou" && !feito ? SEGUNDOS_ORACAO : 0);
  useEffect(() => {
    if (resta <= 0) return;
    const t = window.setTimeout(() => setResta((r) => r - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resta]);
  const [som, setSom] = useState(lerSomLigado);
  const orando = passo === "orou";
  // Música só enquanto a oração está aberta: sai com fade ao fechar, marcar, trocar de aba ou ir para o segundo plano.
  useEffect(() => {
    if (!orando || !som) return;
    iniciarMusica();
    const fundo = () => {
      if (document.visibilityState === "hidden") pararMusica(0.2);
    };
    document.addEventListener("visibilitychange", fundo);
    window.addEventListener("pagehide", fundo);
    return () => {
      document.removeEventListener("visibilitychange", fundo);
      window.removeEventListener("pagehide", fundo);
      pararMusica();
    };
  }, [orando, som]);
  const alternarSom = () => {
    const novo = !som;
    if (novo) prepararAudio(); // dentro do toque
    salvarSomLigado(novo);
    setSom(novo);
  };
  const pct = passo === "orou" && !feito ? ((SEGUNDOS_ORACAO - resta) / SEGUNDOS_ORACAO) * 100 : 100;
  return (
    <div className="ch-cheia ch-passo">
      <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
      <span className="ch-etiqueta">Dia {dia.dia} · {passo === "leu" ? "Palavra" : passo === "orou" ? "Oração" : "Missão"}</span>
      {passo === "leu" && (
        <>
          <h1>{dia.titulo}</h1>
          <OuvirDevocional dia={dia.dia} premium={premium} onPremium={onPremium} />
          <blockquote className="ch-versiculo">“{dia.versiculo}”<cite>{dia.referencia}</cite></blockquote>
          {paragrafos(dia.reflexao).map((t, i) => <p key={i} className="ch-texto">{t}</p>)}
          <button type="button" className="ch-link" onClick={onLerCapitulo}>Quer ler mais? Abrir o capítulo na Bíblia</button>
          {leitura && (
            <button type="button" className="ch-leitura-plano" onClick={() => onAbrirLeitura(leitura)}>
              <span><small>Seu plano de leitura · {leitura.feito ? "lido hoje" : "hoje"}</small><b>{leitura.nome}</b></span>
              <i aria-hidden="true">{leitura.feito ? "✓" : "›"}</i>
            </button>
          )}
        </>
      )}
      {passo === "orou" && (
        <>
          <button type="button" className="ch-som" aria-pressed={som} onClick={alternarSom}>
            <span aria-hidden="true">{som ? "🔊" : "🔇"}</span>Música de fundo: {som ? "ligada" : "desligada"}
          </button>
          <h1>Hora de orar</h1>
          <p className="ch-oracao">{dia.oracao}</p>
          <p className="ch-suave">Fale com Deus com as suas palavras também. Sem pressa.</p>
        </>
      )}
      {passo === "missao" && (
        <>
          <h1>Sua missão de hoje</h1>
          <p className="ch-missao">{dia.missao}</p>
          <p className="ch-suave">Pequena e prática. Faça e depois marque.</p>
        </>
      )}
      <div className="ch-rodape">
        {feito ? (
          <button type="button" className="ch-btn ch-btn-grande" onClick={onVoltar}>Já concluído · voltar</button>
        ) : (
          <button type="button" className="ch-btn ch-btn-grande ch-progresso" style={{ ["--p" as string]: `${pct}%` }} disabled={resta > 0} onClick={() => { if (orando) pararMusica(); onConcluir(); }}>
            {resta > 0 ? `Continue orando… ${resta}s` : passo === "leu" ? "Li a Palavra" : passo === "orou" ? "Amém, orei" : "Cumpri a missão"}
          </button>
        )}
      </div>
    </div>
  );
}

function Estudo({ meta, feito, onVoltar, onConcluir }: { meta: Meta; feito: boolean; onVoltar: () => void; onConcluir: () => void | Promise<void> }) {
  const [enviando, setEnviando] = useState(false);
  const [resposta, setResposta] = useState("");
  return (
    <div className="ch-cheia ch-passo">
      <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
      <header className="ch-estudo-cab">
        <span className="ch-etiqueta">Meta alcançada · {diasTxt(meta.dia)}</span>
        <span className="num" aria-hidden="true">{meta.dia}</span>
        <h1>{meta.nome}</h1>
        {meta.referencia && <span className="ref">{meta.referencia}</span>}
      </header>
      {meta.versiculo && <blockquote className="ch-bloco-verso">{meta.versiculo}</blockquote>}
      {meta.estudo && (
        <section className="ch-estudo-corpo" aria-label="Estudo">
          <h2>Estudo</h2>
          {paragrafos(meta.estudo).map((t, i) => <p key={i}>{t}</p>)}
        </section>
      )}
      {meta.pergunta && (
        <section className="ch-pensar" aria-label="Para pensar">
          <span className="ch-rotulo">Para pensar</span>
          <p className="perg">{meta.pergunta}</p>
          <label htmlFor="ch-resposta-estudo">Sua resposta não é enviada a ninguém</label>
          <textarea id="ch-resposta-estudo" rows={3} placeholder="Escreva aqui…" value={resposta} onChange={(e) => setResposta(e.target.value)} />
        </section>
      )}
      {meta.oracao && (
        <section className="ch-oracao-cartao" aria-label="Oração">
          <span className="ch-rotulo">Oração</span>
          <p>{meta.oracao}</p>
        </section>
      )}
      <div className="ch-rodape">
        {feito ? (
          <button type="button" className="ch-btn ch-btn-grande" onClick={onVoltar}>Estudo concluído · voltar</button>
        ) : (
          <button type="button" className="ch-btn ch-btn-grande" disabled={enviando} onClick={() => { setEnviando(true); void Promise.resolve(onConcluir()).finally(() => setEnviando(false)); }}>
            Concluir estudo (+{XP.estudo} XP)
          </button>
        )}
      </div>
    </div>
  );
}

function Revisao({ dia, onVoltar, premium, onPremium }: { dia: Dia; onVoltar: () => void; premium: boolean; onPremium: () => void }) {
  return (
    <div className="ch-cheia ch-passo">
      <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
      <span className="ch-etiqueta">Dia {dia.dia} · concluído</span>
      <h1>{dia.titulo}</h1>
      <OuvirDevocional dia={dia.dia} premium={premium} onPremium={onPremium} />
      <blockquote className="ch-versiculo">“{dia.versiculo}”<cite>{dia.referencia}</cite></blockquote>
      {paragrafos(dia.reflexao).map((t, i) => <p key={i} className="ch-texto">{t}</p>)}
      <h2>Oração</h2>
      <p className="ch-oracao">{dia.oracao}</p>
      <h2>Missão</h2>
      <p className="ch-missao">{dia.missao}</p>
    </div>
  );
}

function Vazio({ onVoltar }: { onVoltar: () => void }) {
  return (
    <div className="ch-cheia ch-centro">
      <p>O conteúdo deste dia ainda não está disponível.</p>
      <button type="button" className="ch-btn" onClick={onVoltar}>Voltar</button>
    </div>
  );
}

function Acendeu({ chama, r, convitePremium, premium, onVerPremium, nomeMeta, onContinuar, onCompartilhar, onConvidar, extra }: { onConvidar: () => void; convitePremium: boolean; premium: boolean; onVerPremium: () => void; extra?: React.ReactNode; chama: number; r: Pick<RespostaAcao, "completouDia" | "novasMedalhas" | "ganhouBrasa" | "xpGanho">; nomeMeta: (id: string) => string; onContinuar: () => void; onCompartilhar: () => void }) {
  return (
    <div className="ch-cheia ch-acendeu">
      <Chama dias={chama} acendendo tamanho={130} />
      <h1>Chama acesa!</h1>
      <p className="ch-grande">{diasTxt(chama)} de chama</p>
      <p className="ch-suave">Dia {r.completouDia} concluído. Volte amanhã para alimentar o fogo.</p>
      {r.xpGanho > 0 && <div className="ch-pill">⚡ +{r.xpGanho} XP neste dia</div>}
      {r.ganhouBrasa && <div className="ch-ganho"><i className="ch-brasa-i" /><span className="ch-ganho-txt">Você ganhou uma <b>brasa guardada</b>. Ela salva a chama se você pular um dia.</span></div>}
      {r.novasMedalhas.map((m) => (m === "jornada"
        ? <div key={m} className="ch-ganho medalha">🏆 Nova medalha: <b>{NOME_JORNADA.nome}</b><small>{NOME_JORNADA.texto}</small></div>
        : <div key={m} className="ch-ganho medalha">🏅 Meta alcançada: <b>{nomeMeta(m)}</b><small>{diasTxt(Number(m.replace("meta", "")))} de chama</small></div>
      ))}
      <button type="button" className="ch-btn ch-btn-grande" onClick={onContinuar}>Continuar</button>
      {extra}
      <button type="button" className="ch-btn ch-btn-claro" onClick={onConvidar}>Convidar um irmão</button>
      <button type="button" className="ch-btn ch-btn-claro" onClick={onCompartilhar}>Compartilhar minha chama</button>
      {convitePremium && <ConvitePremium onVer={onVerPremium} />}
      <Anuncio tela="dia-concluido" premium={premium} />
    </div>
  );
}

function Lembrete({ chama, onSalvar, onDepois, semPush, instalarForcar }: { chama: number; onSalvar: (h: string) => Promise<void>; onDepois: () => void; semPush: boolean; instalarForcar: ForcarInstalacao }) {
  const [hora, setHora] = useState("07:00");
  const [enviando, setEnviando] = useState(false);
  const exemplo = useMemo(() => `🔥 Sua chama de ${chama} ${chama === 1 ? "dia" : "dias"} está te esperando`, [chama]);
  return (
    <div className="ch-cheia ch-lembrete">
      <div className="ch-mascote"><Chama dias={Math.max(chama, 1)} tamanho={70} /><small>A Brasinha</small></div>
      <h1>Quer um lembrete?</h1>
      <p className="ch-suave">Escolha a hora em que você quer lembrar de Deus todo dia. A gente avisa no seu celular.</p>
      <div className="ch-aviso-exemplo">{exemplo}</div>
      <InstalarApp forcar={instalarForcar} motivo="O lembrete só funciona com o app instalado na tela de início. Instale primeiro e depois ative o lembrete." />
      <label className="ch-hora">
        <span>Horário</span>
        <input type="time" value={hora} onChange={(e) => setHora(e.target.value || "07:00")} />
      </label>
      {semPush && <p className="ch-nota">Na bancada de testes o horário só é guardado; a notificação de verdade vem na versão instalada.</p>}
      <button type="button" className="ch-btn ch-btn-grande" disabled={enviando} onClick={() => { setEnviando(true); void onSalvar(hora).finally(() => setEnviando(false)); }}>
        Ativar o lembrete
      </button>
      <button type="button" className="ch-link" onClick={onDepois}>Agora não</button>
    </div>
  );
}

function IconeSino() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );
}

function PopupAvisos({ ativo, chama, horario, instalarForcar, onAtivar, onFechar, novidades }: { novidades?: React.ReactNode; ativo: boolean; chama: number; horario: string | null; instalarForcar: ForcarInstalacao; onAtivar: (h: string) => Promise<void>; onFechar: () => void }) {
  const [hora, setHora] = useState(horario ?? "07:00");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const negado = pushPermission() === "denied";
  return (
    <div className="ch-sheet" role="dialog" aria-modal="true" aria-label="Avisos e novidades" onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="ch-sheet-rolagem">
        {/* Voltar sempre à mão: antes só havia o "Fechar" lá no fim da lista. */}
        <div className="ch-sheet-topo">
          <button type="button" className="ch-sheet-voltar" onClick={onFechar} aria-label="Voltar"><IconeVoltar /> Voltar</button>
        </div>
        {novidades}
        <div className="ch-mascote"><Chama dias={Math.max(chama, 1)} tamanho={64} /><small>A Brasinha</small></div>
        <h2>{ativo ? "Seus avisos estão ligados ✅" : "Deixa a chama te chamar"}</h2>
        <p className="ch-suave">
          {ativo
            ? "Você recebe o lembrete na sua hora, um versículo ao meio-dia, os recados da liga e, à noite, o que vem no dia seguinte."
            : "Com os avisos ligados você recebe um versículo ao meio-dia, o lembrete na hora que escolher, os recados da liga (quando alguém passar você) e, à noite, o que vem no dia seguinte."}
        </p>
        {ativo ? null : negado ? (
          <p className="ch-nota">
            Os avisos estão bloqueados neste celular. <b>iPhone:</b> Ajustes › Notificações › Chama Acesa › Permitir. <b>Android:</b> segure o ícone do app › Informações › Notificações › Permitir. Depois toque em Ativar.
          </p>
        ) : (
          <InstalarApp forcar={instalarForcar} motivo="No iPhone os avisos só chegam com o app na tela de início. Instale, abra por lá e ative." />
        )}
        <label className="ch-hora">
          <span>Lembrete diário</span>
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value || "07:00")} />
        </label>
        <button
          type="button"
          className="ch-btn ch-btn-grande"
          disabled={enviando}
          onClick={() => {
            setEnviando(true);
            setErro("");
            void onAtivar(hora)
              .catch((e) => setErro(e instanceof Error ? e.message : "Não deu para ligar os avisos."))
              .finally(() => setEnviando(false));
          }}
        >
          {ativo ? "Salvar horário" : "Ativar os avisos"}
        </button>
        {erro && <p className="ch-nota" role="status">{erro}</p>}
        <button type="button" className="ch-link" onClick={onFechar}>{ativo ? "Fechar" : "Agora não"}</button>
      </div>
    </div>
  );
}

function ConviteSheet({ texto, link, onFechar, chama }: { texto: string; link: string; onFechar: () => void; chama: number }) {
  const [msg, setMsg] = useState("");
  const podeCompartilhar = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <div className="ch-sheet" role="dialog" aria-modal="true" aria-label="Convidar um amigo">
      <div>
        <div className="ch-mascote"><Chama dias={Math.max(chama, 1)} tamanho={64} /><small>A Brasinha</small></div>
        <h2>Convide um amigo</h2>
        <p className="ch-suave">{texto}</p>
        {podeCompartilhar && (
          <button type="button" className="ch-btn" onClick={() => void navigator.share({ text: texto }).catch(() => undefined)}>Compartilhar</button>
        )}
        <a className="ch-btn ch-btn-claro" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">Abrir no WhatsApp</a>
        <button
          type="button"
          className="ch-btn ch-btn-claro"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(texto);
              setMsg("Texto copiado.");
            } catch {
              setMsg(`Copie o link: ${link}`);
            }
          }}
        >
          Copiar o texto
        </button>
        {msg && <p className="ch-suave" role="status">{msg}</p>}
        <button type="button" className="ch-link" onClick={onFechar}>Fechar</button>
      </div>
    </div>
  );
}


/** Soma dos versículos lidos (dias da jornada + desafio + capítulos da Bíblia). */
function versosLidosDe(p: Painel, lidos: Record<string, number[]>): number {
  const diasJornada = Object.keys(p.estado.concluidos).map(Number).filter((d) => d <= TOTAL_DIAS);
  const refsDosDias = diasJornada.map((d) => p.dias.find((x) => x.dia === d)?.referencia ?? "").filter(Boolean);
  const diasContinuos = Math.max(0, diasConcluidos(p.estado) - diasJornada.length);
  return contarVersosLidos({ refsDosDias, diasContinuos, idsDesafio: Object.keys(p.estado.praticas ?? {}), lidos });
}
