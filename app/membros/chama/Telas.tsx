"use client";

// Telas do app no novo jeito de navegar (Opção B): topo com avatar, Hoje estilo Duolingo, Perfil, Metas e Jornada.
import { useState } from "react";
import type { Dia } from "@/lib/chama-acesa/dias";
import type { DiaContinuo } from "@/lib/chama-acesa/continuo";
import { codigoBonito, membroDesde, type MetaSemana } from "@/lib/chama-acesa/meta-semana";
import { temAudio } from "@/lib/chama-acesa/audios";
import { inicioSemana, NOME_JORNADA, somarDias, TOTAL_DIAS, type Check, type Estado, type StatusDia } from "@/lib/chama-acesa/regras";
import { Avatar } from "./Avatar";
import { Chama } from "./Chama";
import { Anel, IconeCheck, IconeCoracao, IconeEnvio, IconeLivro, IconeSeta, IconeVoltar, MiniChama } from "./Icones";
import { PalavraNoCoracao } from "./Mana";
import { Talento } from "./Tesouro";
import "./telas-b.css";

const diasTxt = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

const Svg = ({ children, tam = 20 }: { children: React.ReactNode; tam?: number }) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
);
export const IconeSino = () => <Svg tam={22}><path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4l2-2z" /><path d="M10 20a2 2 0 0 0 4 0" /></Svg>;
const IconeTroféu = () => <Svg tam={18}><path d="M8 4h8v5a4 4 0 0 1-8 0V4z" /><path d="M8 6H5a3 3 0 0 0 3 4" /><path d="M16 6h3a3 3 0 0 1-3 4" /><path d="M12 13v4" /><path d="M8 20h8" /></Svg>;
const IconeFones = () => <Svg tam={19}><path d="M4 15v-3a8 8 0 0 1 16 0v3" /><rect x="3" y="14" width="4" height="6" rx="1" /><rect x="17" y="14" width="4" height="6" rx="1" /></Svg>;
const IconeAlvo = () => <Svg><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /></Svg>;
const IconePessoas = () => <Svg><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.5 3-6 6-6s6 2.5 6 6" /><circle cx="17" cy="9" r="2.5" /><path d="M16.5 14c2.5 0 4.5 2 4.5 5" /></Svg>;
const IconeMarcador = () => <Svg><path d="M6 4h12v17l-6-4-6 4V4z" /></Svg>;
const IconeCofre = () => <Svg><rect x="4" y="9" width="16" height="11" rx="2" /><path d="M8 9V7a4 4 0 0 1 8 0v2" /><path d="M12 13v3" /></Svg>;
const IconeConta = () => <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></Svg>;
const IconeMapa = () => <Svg><path d="M4 19h4l3-8 3 5 2-3 4 6" /></Svg>;
const IconeLink = () => <Svg tam={18}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></Svg>;
const IconeConvidar = () => <Svg tam={18}><path d="M4 12l16-8-6 16-2-6-8-2z" /></Svg>;

// ---------------------------------------------------------------- topo

/** Topo de todas as abas: avatar (abre o perfil) + chama, talentos e liga + sininho de novidades. */
export function Topo({ nome, foto, chama, talentos, liga, sinoN, onPerfil, onSino }: { nome: string; foto: string | null; chama: number; talentos: number; liga: string; sinoN: number; onPerfil: () => void; onSino: () => void }) {
  return (
    <header className="ch-barra-topo">
      <button type="button" className="ch-topo-avatar" aria-label="Abrir meu perfil" onClick={onPerfil}>
        <Avatar nome={nome} foto={foto} tamanho={40} />
      </button>
      <span className="ch-topo-cont chama" aria-label={`${diasTxt(chama)} de chama`}><MiniChama tam={18} />{chama}</span>
      <span className="ch-topo-cont talento" aria-label={`${talentos} talentos`}><Talento tam={16} />{talentos}</span>
      <span className="ch-topo-cont liga" aria-label={`Liga ${liga}`}><IconeTroféu />{liga}</span>
      <span className="ch-topo-folga" />
      <button type="button" className="ch-sino" aria-label={sinoN === 0 ? "Avisos e novidades" : `Avisos e novidades: ${sinoN} ${sinoN === 1 ? "novo" : "novos"}`} onClick={onSino}>
        <IconeSino />
        {sinoN > 0 && <span className="ch-sino-n" aria-hidden="true">{sinoN}</span>}
      </button>
    </header>
  );
}

// ---------------------------------------------------------------- Hoje

/** Chama grande com "12 dias" e uma frase curta. */
export function ChamaHero({ chama, feitoHoje, restauravel }: { chama: number; feitoHoje: boolean; restauravel: boolean }) {
  const frase = restauravel
    ? "A chama apagou, mas ainda dá para trazê-la de volta"
    : feitoHoje
      ? "Chama acesa hoje. Volte amanhã!"
      : chama === 0
        ? "Comece hoje e acenda a sua chama"
        : "Falta só hoje para manter a chama";
  return (
    <section className="ch-chama-hero" aria-label="Sua chama">
      <div className="ch-chama-hero-ico"><Chama dias={chama} tamanho={46} /></div>
      <div>
        <div className="ch-chama-hero-n">{diasTxt(chama)}</div>
        <div className="ch-chama-hero-frase">{frase}</div>
      </div>
    </section>
  );
}

type Passo = { id: Check | "ouvir"; nome: string; dica: string; icone: React.ReactNode; check: Check };

/** Missão de hoje: os passos reais do dia e o botão "Começar" que leva ao primeiro passo pendente. */
export function MissaoCard(p: {
  atual: number; dia?: Dia | DiaContinuo; status: StatusDia; checks?: Partial<Record<Check, boolean>>; jejum: boolean;
  onPasso: (c: Check) => void; onJejum: (v: boolean) => void;
}) {
  if (p.status === "amanha") {
    return (
      <section className="ch-missao feita" aria-label="Missão de hoje">
        <div className="ch-missao-et">MISSÃO CUMPRIDA · DIA {p.atual - 1}</div>
        <div className="ch-missao-vazio">
          <h2>Volte amanhã</h2>
          <p className="ch-suave">O dia {p.atual} abre amanhã. O fogo se alimenta um pouco por dia, e você já fez a sua parte hoje.</p>
        </div>
      </section>
    );
  }
  const c = p.checks ?? {};
  const itens: Passo[] = [
    { id: "leu", check: "leu", nome: p.dia?.referencia ? `Ler ${p.dia.referencia}` : "Ler a Palavra", dica: p.dia?.titulo || "versículo e reflexão", icone: <IconeLivro tam={19} /> },
    ...(temAudio(p.atual) ? [{ id: "ouvir" as const, check: "leu" as Check, nome: "Ouvir o devocional", dica: "a Palavra narrada", icone: <IconeFones /> }] : []),
    { id: "orou", check: "orou", nome: "Orar", dica: "ore pelo que leu", icone: <IconeCoracao tam={19} /> },
    { id: "missao", check: "missao", nome: "Missão do dia", dica: p.dia?.missao || "uma tarefa pequena", icone: <IconeEnvio tam={19} /> },
  ];
  const feito = (it: Passo) => Boolean(c[it.check]);
  const pendente = itens.find((it) => !feito(it));
  const todos = !pendente;
  return (
    <section className={`ch-missao${todos ? " feita" : ""}`} aria-label="Missão de hoje">
      <div className="ch-missao-et">{todos ? "MISSÃO CUMPRIDA" : "MISSÃO DE HOJE"} · {p.atual > TOTAL_DIAS ? `DIA ${p.atual}` : `DIA ${p.atual}`}</div>
      {/* O botão fica logo abaixo do cabeçalho: visível sem rolar, mesmo com muitos passos. */}
      {!todos && (
        <div className="ch-missao-acao topo">
          <button type="button" className="ch-btn-duo" onClick={() => p.onPasso(pendente!.check)}>{itens.some(feito) ? "Continuar" : "Começar"}</button>
        </div>
      )}
      <ul className="ch-missao-lista">
        {itens.map((it) => {
          const ok = feito(it);
          const eProx = it === pendente;
          return (
            <li key={it.id}>
              <button type="button" className={`ch-missao-passo${ok ? " feito" : ""}${eProx ? " proximo" : ""}`} onClick={() => p.onPasso(it.check)}>
                <span className="ico" aria-hidden="true">{ok ? <IconeCheck tam={19} /> : it.icone}</span>
                <span className="tx"><b>{it.nome}{ok ? <span className="sr-so"> (feito)</span> : null}</b><small>{it.dica}</small></span>
              </button>
            </li>
          );
        })}
      </ul>
      {p.dia?.jejum && (
        <label className="ch-jejum ch-missao-jejum" aria-label="Jejum opcional">
          <input type="checkbox" checked={p.jejum} onChange={(e) => p.onJejum(e.target.checked)} />
          <span><b>Jejum (opcional)</b><small>{p.dia.jejum}</small></span>
        </label>
      )}
      {todos && (
        <div className="ch-missao-acao">
          <button type="button" className="ch-btn-duo feito" disabled>Dia cumprido ✓</button>
        </div>
      )}
    </section>
  );
}

/** "Meta da semana: 5 dias com Deus · 3 de 5". Conta sozinha. Toque abre as metas da chama. */
export function MetaSemanaCard({ meta, proxima, onAbrir }: { meta: MetaSemana; proxima: string; onAbrir: () => void }) {
  return (
    <button type="button" className="ch-meta-semana" onClick={onAbrir} aria-label={`Meta da semana: ${meta.feitos} de ${meta.meta} dias. Ver as metas`}>
      <span className="ico" aria-hidden="true"><IconeAlvo /></span>
      <span className="tx">
        <b>{meta.batida ? "Meta da semana cumprida ✓" : `Meta da semana: ${meta.meta} dias com Deus`}</b>
        <span className="ch-meta-trilho" aria-hidden="true"><i style={{ width: `${meta.pct}%` }} /></span>
        <small>{meta.batida ? `Próxima meta da chama: ${proxima}` : `${meta.feitos} de ${meta.meta} · conta sozinha, é só cumprir o dia`}</small>
      </span>
    </button>
  );
}

// ---------------------------------------------------------------- tela cheia com voltar

function CabVoltar({ titulo, onVoltar }: { titulo: string; onVoltar: () => void }) {
  return (
    <header className="ch-conta-cab ch-cab-voltar">
      <button type="button" className="ch-voltar" aria-label="Voltar" onClick={onVoltar}><IconeVoltar /></button>
      <h1>{titulo}</h1>
    </header>
  );
}

// ---------------------------------------------------------------- Perfil

function Linha({ icone, titulo, sub, valor, onClick, id }: { icone: React.ReactNode; titulo: string; sub: string; valor?: string; onClick: () => void; id?: string }) {
  return (
    <button type="button" className="ch-perfil-linha" onClick={onClick} data-tour={id}>
      <span className="ico" aria-hidden="true">{icone}</span>
      <span className="tx"><b>{titulo}</b><small>{sub}</small></span>
      <span className="v">{valor}<IconeSeta tam={16} /></span>
    </button>
  );
}

/** Tela cheia "Meu perfil" (abre ao tocar no avatar). Reúne o que ficava nas abas Metas e Jornada e o menu da conta. */
export function PerfilTela(p: {
  nome: string; foto: string | null; desde: string | null; chama: number; talentos: number; metas: number;
  brasas: number; maxBrasas: number; amigosN: number | null; guardados: number;
  codigo: string; linkConvite: string; textoConvite: string; semana: MetaSemana;
  onVoltar: () => void; onAmigos: () => void; onGuardados: () => void; onTesouro: () => void; onMetas: () => void; onJornada: () => void; onConta: () => void;
  onPapel: () => void; onTour: () => void; instalar?: React.ReactNode;
  /** Abre o editor "Meu personagem". */
  onPersonagem?: () => void;
}) {
  const [msg, setMsg] = useState("");
  const dizer = (t: string) => { setMsg(t); window.setTimeout(() => setMsg(""), 3000); };
  const copiar = async () => {
    try { await navigator.clipboard.writeText(p.linkConvite); dizer("Link copiado."); } catch { dizer(`Copie o link: ${p.linkConvite}`); }
  };
  const convidar = async () => {
    try {
      const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> };
      if (nav.share) await nav.share({ text: p.textoConvite });
      else { await navigator.clipboard.writeText(p.textoConvite); dizer("Convite copiado. É só colar na conversa."); }
    } catch { /* a pessoa cancelou */ }
  };
  return (
    <div className="ch-perfil-b">
      <CabVoltar titulo="Meu perfil" onVoltar={p.onVoltar} />
      <section className="ch-perfil-topo">
        {p.onPersonagem ? (
          <button type="button" className="ch-perfil-avatar-btn" onClick={p.onPersonagem} aria-label="Editar meu personagem">
            <Avatar nome={p.nome} foto={p.foto} tamanho={84} />
            <span className="lapis" aria-hidden="true">✎</span>
          </button>
        ) : <Avatar nome={p.nome} foto={p.foto} tamanho={84} />}
        <h2>{p.nome}</h2>
        {p.onPersonagem && <button type="button" className="ch-btn ch-perfil-editar" onClick={p.onPersonagem}><span aria-hidden="true">✎</span> Editar meu personagem</button>}
        <small>{membroDesde(p.desde)}{p.amigosN !== null ? ` · ${p.amigosN} ${p.amigosN === 1 ? "amigo" : "amigos"}` : ""}</small>
      </section>
      <section className="ch-perfil-numeros" aria-label="Números">
        <div><b className="n-chama">{p.chama}</b><small>dias de chama</small></div>
        <div><b className="n-talento">{p.talentos}</b><small>talentos</small></div>
        <div><b>{p.metas}</b><small>metas feitas</small></div>
      </section>
      <section className="ch-perfil-convite" aria-label="Convidar">
        <div>
          <div className="t">Seu código: <span>{codigoBonito(p.codigo)}</span></div>
          <small>Quem entrar pelo seu link vira seu amigo na hora</small>
        </div>
        <div className="bt">
          <button type="button" onClick={() => void copiar()}><IconeLink />Copiar link</button>
          <button type="button" onClick={() => void convidar()}><IconeConvidar />Convidar</button>
        </div>
        {msg && <small role="status" className="msg">{msg}</small>}
      </section>
      <section className="ch-perfil-lista" aria-label="Menu do perfil">
        <Linha icone={<IconePessoas />} titulo="Amigos" sub="Adicionar, ver e remover" valor={p.amigosN === null ? "" : String(p.amigosN)} onClick={p.onAmigos} id="amigos" />
        <Linha icone={<IconeMarcador />} titulo="Guardados" sub="Versículos guardados no coração" valor={String(p.guardados)} onClick={p.onGuardados} id="guardados" />
        <Linha icone={<IconeCofre />} titulo="Tesouro" sub="Brasas e talentos" valor={`${p.brasas} de ${p.maxBrasas} brasas`} onClick={p.onTesouro} />
        <Linha icone={<IconeAlvo />} titulo="Metas" sub="Contam sozinhas ao cumprir o dia" valor={`${p.semana.feitos}/${p.semana.meta}`} onClick={p.onMetas} />
        <Linha icone={<IconeMapa />} titulo="Jornada" sub="Os 21 dias e o mapa da chama" onClick={p.onJornada} />
        <Linha icone={<IconeConta />} titulo="Conta" sub="E-mail, plano, avisos, excluir e sair" onClick={p.onConta} />
      </section>
      {p.instalar}
      <div className="ch-perfil-mais">
        <button type="button" className="ch-btn ch-btn-claro" onClick={p.onPapel}>Papel de parede da chama</button>
        <button type="button" className="ch-btn ch-btn-claro" onClick={p.onTour}>Ver o tour de novo</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Metas (era a aba Metas)

export function MetasTela(p: {
  estado: Estado; proxima: number; nomeMeta: (dia: number) => string; diasMetas: readonly number[]; alcancadas: { dia: number; estudo?: unknown }[];
  maxBrasas: number; semana: MetaSemana; hoje: string; onVoltar: () => void; onEstudo: (dia: number) => void; onTesouro: () => void;
}) {
  const { estado, proxima, alcancadas } = p;
  const todas = [...new Set([...p.diasMetas, ...alcancadas.map((m) => m.dia), proxima])].sort((x, y) => x - y);
  return (
    <div className="ch-perfil-b">
      <CabVoltar titulo="Metas" onVoltar={p.onVoltar} />
      <section className="ch-meta-semana estatica" aria-label="Meta da semana">
        <span className="ico" aria-hidden="true"><IconeAlvo /></span>
        <span className="tx">
          <b>{p.semana.batida ? "Meta da semana cumprida ✓" : `Meta da semana: ${p.semana.meta} dias com Deus`}</b>
          <span className="ch-meta-trilho" aria-hidden="true"><i style={{ width: `${p.semana.pct}%` }} /></span>
          <small>{p.semana.feitos} de {p.semana.meta} · conta sozinha, é só cumprir o dia</small>
        </span>
      </section>
      <section className="ch-prox-meta" aria-label="Próxima meta">
        <Anel pct={(estado.chama / proxima) * 100} tam={84} espessura={8} texto={String(proxima)} tamTexto={proxima >= 1000 ? 17 : 22} rotulo={`${estado.chama} de ${proxima} dias`} />
        <div className="tx">
          <span className="et">Próxima meta · {proxima - estado.chama === 1 ? "falta 1 dia" : `faltam ${proxima - estado.chama} dias`}</span>
          <b>{p.nomeMeta(proxima)}</b>
          <small>O estudo desta meta abre no dia {proxima}</small>
        </div>
      </section>
      <ul className="ch-medalhas-grade" aria-label="Todas as metas da chama">
        {todas.map((n) => {
          const ok = alcancadas.some((m) => m.dia === n);
          const eProx = !ok && n === proxima;
          const tam = n >= 1000 ? " maior2" : n >= 100 ? " maior" : "";
          const m = alcancadas.find((x) => x.dia === n);
          return (
            <li key={n}>
              <button type="button" disabled={!ok} aria-label={`Meta de ${diasTxt(n)}: ${ok ? "alcançada, abrir o estudo" : eProx ? "próxima" : "bloqueada"}`} onClick={() => ok && p.onEstudo(n)}>
                <span className={`ch-losango${tam}${ok ? " acesa" : eProx ? " proxima" : ""}`}><span>{n}</span></span>
                <small>{ok ? (m?.estudo ? "estudo" : "alcançada") : eProx ? "próxima" : "bloqueada"}</small>
              </button>
            </li>
          );
        })}
      </ul>
      {estado.medalhas.includes("jornada") && (
        <div className="ch-ganho medalha">🏆 <b>{NOME_JORNADA.nome}</b><small>{NOME_JORNADA.texto}</small></div>
      )}
      <div className="ch-card">
        <h2>Seu desempenho</h2>
        <p className="ch-suave">{estado.xp} XP no total · {estado.xpSemana[inicioSemana(p.hoje)] ?? 0} XP nesta semana. Maior sequência: {diasTxt(estado.maior)}.</p>
      </div>
      <div className="ch-card">
        <h2>Brasas e talentos</h2>
        <p className="ch-suave">Você ganha 1 brasa a cada 14 dias de chama (no máximo {p.maxBrasas}). Se pular um dia, a brasa é usada sozinha e a chama não apaga. Você tem {estado.talentos ?? 0} talentos para gastar no Tesouro.</p>
        <div className="ch-brasas grande">{Array.from({ length: p.maxBrasas }, (_, i) => <i key={i} className={i < estado.brasas ? "" : "vazia"} />)}</div>
        <button type="button" className="ch-btn" onClick={p.onTesouro}>Abrir o Tesouro</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Jornada (era a aba Jornada)

const ROTULO: Record<StatusDia, string> = { feito: "concluído", hoje: "aberto para hoje", amanha: "abre amanhã", bloqueado: "bloqueado", pago: "bloqueado" };
const ROTULO_CURTO: Record<StatusDia, string> = { feito: "feito", hoje: "hoje", amanha: "amanhã", bloqueado: "", pago: "" };
const dataCurta = (d: string) => d.split("-").reverse().slice(0, 2).join("/");

export function JornadaTela(p: {
  estado: Estado; hoje: string; feitoHoje: boolean; atual: number; proxima: number; concl: number; alcancadas: number;
  capitulos: number | null; totalVersos: number | null; statusDe: (dia: number) => StatusDia; onDia: (dia: number, st: StatusDia) => void; onVoltar: () => void;
}) {
  const { estado, hoje, concl } = p;
  const feitos = new Set(Object.values(estado.concluidos));
  return (
    <div className="ch-perfil-b">
      <CabVoltar titulo="Jornada" onVoltar={p.onVoltar} />
      <div className="ch-tres">
        <div><b>{estado.chama}</b><span>{estado.chama === 1 ? "dia seguido" : "dias seguidos"}</span></div>
        <div><b>{p.alcancadas}</b><span>{p.alcancadas === 1 ? "meta alcançada" : "metas alcançadas"}</span></div>
        {p.capitulos !== null ? <div><b>{p.capitulos}</b><span>{p.capitulos === 1 ? "capítulo lido" : "capítulos lidos"}</span></div> : <div><b>{estado.xp}</b><span>XP no total</span></div>}
      </div>
      <PalavraNoCoracao total={p.totalVersos ?? 0} desde={estado.inicio} carregando={p.totalVersos === null} />

      <section className="ch-mapa" aria-label="Mapa da chama">
        <div className="ch-mapa-cab"><h2>Últimas 5 semanas</h2><span>cada quadrado = 1 dia</span></div>
        <div className="ch-mapa-grade">
          {["S", "T", "Q", "Q", "S", "S", "D"].map((l, i) => <span key={i} className="l" aria-hidden="true">{l}</span>)}
          {Array.from({ length: 35 }, (_, i) => {
            const data = somarDias(inicioSemana(somarDias(inicioSemana(hoje), -28)), i);
            const feito = feitos.has(data) || (data === hoje && p.feitoHoje);
            const cls = feito ? "f" : data === hoje ? "h" : data > hoje ? "x" : "";
            return <i key={data} className={cls} role="img" aria-label={`${dataCurta(data)}: ${feito ? "dia completo" : data > hoje ? "ainda não chegou" : "sem registro"}`} />;
          })}
        </div>
        <div className="ch-legenda"><span>sem registro</span><i /><i className="f" /><span>dia completo</span></div>
      </section>

      <section className="ch-etapas" aria-label="Etapas">
        <h2>Etapas</h2>
        <div className="ch-etapa">
          <div className="eixo"><div className={`bola ${concl >= TOTAL_DIAS ? "feita" : "agora"}`}>{concl >= TOTAL_DIAS ? <IconeCheck tam={16} largura={2.6} /> : <i />}</div><div className={`fio${concl >= TOTAL_DIAS ? " feito" : ""}`} /></div>
          <div className="tx"><b>Jornada de {TOTAL_DIAS} dias</b><small>{concl >= TOTAL_DIAS ? (estado.concluidos[TOTAL_DIAS] ? `Concluída em ${dataCurta(estado.concluidos[TOTAL_DIAS])}` : "Concluída") : `${Math.min(concl, TOTAL_DIAS)} de ${TOTAL_DIAS} dias concluídos`}</small></div>
        </div>
        <div className="ch-etapa">
          <div className="eixo"><div className={`bola ${concl >= TOTAL_DIAS ? "agora" : "depois"}`}>{concl >= TOTAL_DIAS && <i />}</div><div className="fio" /></div>
          <div className="tx"><b>Dias contínuos</b><small>{concl >= TOTAL_DIAS ? `Palavra do plano + oração + missão · dia ${p.atual}` : `Começam depois do dia ${TOTAL_DIAS}`}</small></div>
        </div>
        <div className="ch-etapa">
          <div className="eixo"><div className="bola depois" /></div>
          <div className="tx"><b>Próxima meta · {diasTxt(p.proxima)}</b><small>{p.proxima - estado.chama === 1 ? "Falta 1 dia de chama" : `Faltam ${p.proxima - estado.chama} dias de chama`}</small></div>
        </div>
      </section>

      <section aria-label={`Os ${TOTAL_DIAS} dias da jornada`}>
        <h2>Os {TOTAL_DIAS} dias</h2>
        <ol className="ch-dias21">
          {Array.from({ length: TOTAL_DIAS }, (_, i) => i + 1).map((n) => {
            const st = p.statusDe(n);
            return (
              <li key={n}>
                <button type="button" className={`ch-dia21 ${st}${n === p.atual ? " atual" : ""}`} onClick={() => p.onDia(n, st)} aria-label={`Dia ${n}: ${ROTULO[st]}`}>
                  {st === "feito" ? <IconeCheck tam={18} largura={2.6} /> : n}
                </button>
                <small>{ROTULO_CURTO[st]}</small>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
