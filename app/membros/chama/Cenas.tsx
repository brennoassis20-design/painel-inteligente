"use client";

// Telas de tela cheia da chama, inspiradas nas do Duolingo: a brasa guardou a chama (gelo quebrando), a chama está apagando
// (restaurar com talentos ou esforço) e meta batida. Só CSS/SVG/JS próprios: transform e opacity (60 fps no celular).
// Com "reduzir movimento" não há cacos voando: o gelo some com um fade simples. A lógica de quando aparecer fica em lib/chama-acesa/cenas.ts.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chama } from "./Chama";
import { MiniChama } from "./Icones";
import { Talento } from "./Tesouro";
import { PRECO } from "@/lib/chama-acesa/talentos";
import { oferecerBrasa, textoBrasaSalvou, textoBrasasRestantes, type DiaSemana } from "@/lib/chama-acesa/cenas";
import type { Restauravel, ResultadoLiga } from "@/lib/chama-acesa/regras";
import { prepararSons, tocarSom } from "@/lib/chama-acesa/sons";
import "./cenas.css";

const diasTxt = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

function menosMovimento(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Sequência do gelo: 0 congelada, 1 rachando, 2 quebrou (cacos voando), 3 fim.
 * `ativo` liga a contagem (depois de `atraso` ms); `pular` vai direto ao fim (toque na tela).
 * Com reduzir movimento: 0 → 3 com um fade, sem as fases 1 e 2.
 */
export function useSequenciaGelo(ativo: boolean, atraso = 600) {
  const [fase, setFase] = useState(0);
  const timers = useRef<number[]>([]);
  const limpar = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => {
    if (!ativo) return;
    const reduzido = menosMovimento();
    const agenda = (ms: number, f: number) => timers.current.push(window.setTimeout(() => setFase(f), ms));
    if (reduzido) agenda(Math.max(atraso, 400), 3);
    else {
      agenda(atraso, 1);
      agenda(atraso + 1000, 2);
      agenda(atraso + 2500, 3);
    }
    return limpar;
  }, [ativo, atraso]);
  const pular = useCallback(() => {
    limpar();
    setFase(3);
  }, []);
  return { fase, pular };
}

// ---------------------------------------------------------------- gelo

const RECORTES = [
  "polygon(8% 0, 100% 14%, 86% 100%, 0 84%)",
  "polygon(0 0, 100% 34%, 38% 100%)",
  "polygon(14% 6%, 100% 0, 90% 92%, 0 100%)",
  "polygon(0 100%, 52% 0, 100% 78%)",
  "polygon(0 12%, 84% 0, 100% 100%, 10% 90%)",
  "polygon(0 0, 100% 0, 62% 100%, 6% 70%)",
];

/** Cacos de gelo: 20 pedaços que sobem um pouco, caem com gravidade e giram. */
function Cacos() {
  const pecas = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => {
        const c = i % 4;
        const l = Math.floor(i / 4);
        const dx = (c - 1.5) * 78 + (((i * 37) % 50) - 25);
        return {
          i, c, l,
          dx,
          up: -(34 + ((i * 53) % 70)) - (l < 2 ? 24 : 0),
          fall: 420 + ((i * 29) % 180),
          rot: (i % 2 ? 1 : -1) * (220 + ((i * 71) % 420)),
          atraso: ((i * 13) % 7) * 0.014,
          recorte: RECORTES[i % RECORTES.length],
        };
      }),
    [],
  );
  return (
    <div className="ch-gelo-cacos" aria-hidden="true">
      {pecas.map((p) => (
        <i key={p.i} style={{ left: `${p.c * 25}%`, top: `${p.l * 20}%`, clipPath: p.recorte, ["--dx" as string]: `${p.dx}px`, ["--up" as string]: `${p.up}px`, ["--fall" as string]: `${p.fall}px`, ["--rot" as string]: `${p.rot}deg`, animationDelay: `${p.atraso}s` }} />
      ))}
    </div>
  );
}

/** Bloco de gelo com rachaduras que se desenham (stroke animado). */
function BlocoGelo({ rachando }: { rachando: boolean }) {
  return (
    <svg className={`ch-gelo-bloco${rachando ? " racha" : ""}`} viewBox="0 0 220 260" focusable="false" aria-hidden="true">
      <defs>
        <linearGradient id="gelo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e6fbff" stopOpacity="0.92" />
          <stop offset="0.45" stopColor="#8fdcfb" stopOpacity="0.72" />
          <stop offset="1" stopColor="#3aa9e6" stopOpacity="0.78" />
        </linearGradient>
        <linearGradient id="gelo-b" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M26 20 L128 6 L196 30 L212 128 L196 230 L110 254 L30 236 L8 128 Z" fill="url(#gelo-g)" stroke="#d9f6ff" strokeWidth="3" strokeLinejoin="round" />
      <path d="M26 20 L128 6 L196 30 L150 70 L70 64 Z" fill="url(#gelo-b)" />
      <path d="M196 30 L212 128 L196 230 L170 150 Z" fill="#ffffff" fillOpacity="0.14" />
      <path d="M30 236 L8 128 L40 140 L70 220 Z" fill="#ffffff" fillOpacity="0.12" />
      <path d="M44 56 L72 44" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="5" strokeLinecap="round" />
      <g className="ch-gelo-rachas" fill="none" stroke="#f4feff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path pathLength={1} d="M110 120 L96 84 L112 58 L104 28" />
        <path pathLength={1} d="M110 120 L146 132 L166 112 L196 124" />
        <path pathLength={1} d="M110 120 L92 156 L60 168 L40 204" />
        <path pathLength={1} d="M110 120 L118 170 L104 202 L116 240" />
        <path pathLength={1} d="M96 84 L62 78 L40 92" />
        <path pathLength={1} d="M146 132 L152 168 L176 186" />
      </g>
    </svg>
  );
}

function Puf() {
  return (
    <div className="ch-gelo-puf" aria-hidden="true">
      <i className="aro" />
      <Faiscas n={12} raio={120} gravidade={40} duracao={0.9} />
    </div>
  );
}

const CORES_FOGO = ["#ffd36b", "#ff8a1f", "#ff5a1f", "#fff3c4", "#e5421a"];

/** Faíscas/confete em tons de fogo, saindo do centro (posições determinísticas: sem sorteio na hora de desenhar). */
export function Faiscas({ n = 28, raio = 170, gravidade = 120, duracao = 1.6, atraso = 0 }: { n?: number; raio?: number; gravidade?: number; duracao?: number; atraso?: number }) {
  const itens = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const ang = (i / n) * Math.PI * 2 + ((i * 17) % 10) * 0.05;
        const d = raio * (0.55 + (((i * 37) % 45) / 100));
        return { i, dx: Math.cos(ang) * d, dy: Math.sin(ang) * d, g: gravidade * (0.6 + ((i * 11) % 7) / 10), cor: CORES_FOGO[i % CORES_FOGO.length], tam: 5 + ((i * 7) % 6), rot: ((i * 53) % 540) - 270, ret: i % 3 === 0 };
      }),
    [n, raio, gravidade],
  );
  return (
    <span className="ch-faiscas" aria-hidden="true">
      {itens.map((f) => (
        <i key={f.i} className={f.ret ? "ret" : ""} style={{ width: f.tam, height: f.ret ? f.tam * 1.7 : f.tam, background: f.cor, animationDuration: `${duracao}s`, animationDelay: `${atraso + (f.i % 5) * 0.02}s`, ["--dx" as string]: `${f.dx}px`, ["--dy" as string]: `${f.dy}px`, ["--g" as string]: `${f.g}px`, ["--r" as string]: `${f.rot}deg` }} />
      ))}
    </span>
  );
}

/** Chama dentro do gelo; a sequência (fase 0 a 3) quebra o bloco e a chama volta laranja. */
export function GeloChama({ dias, fase, tom = "gelo" }: { dias: number; fase: number; tom?: "gelo" | "cinza" }) {
  const congelada = fase < 2;
  return (
    <div className={`ch-gelo f${fase} ${tom}`} aria-hidden="true">
      <div className="ch-gelo-brilho" />
      <div className={`ch-gelo-chama${congelada ? " frio" : ""}`}>
        <Chama dias={Math.max(dias, 1)} tamanho={92} acendendo={fase === 2} />
      </div>
      <div className={`ch-gelo-vao${fase < 2 ? "" : " some"}`}>{fase < 3 && <BlocoGelo rachando={fase === 1} />}</div>
      {fase === 2 && <Cacos />}
      {fase === 2 && <Puf />}
    </div>
  );
}

/** Número que rola (o antigo sobe e some, o novo entra por baixo). `ativo` dispara a troca. */
export function NumeroRolando({ de, para, ativo }: { de: number; para: number; ativo: boolean }) {
  if (de === para) return <span className="ch-rola"><span className="atual">{para}</span></span>;
  return (
    <span className={`ch-rola${ativo ? " ativo" : ""}`} aria-label={String(ativo ? para : de)}>
      <span className="velho" aria-hidden="true">{de}</span>
      <span className="novo" aria-hidden="true">{para}</span>
    </span>
  );
}

function SemanaDaTela({ semana, fase }: { semana: DiaSemana[]; fase: number }) {
  return (
    <div className="ch-cena-semana" aria-label="Sua semana">
      {semana.map((d) => {
        const sit = d.situacao === "salvo" && fase < 2 ? "vazio" : d.situacao;
        return (
          <div key={d.data}>
            <span aria-hidden="true">{d.letra}</span>
            <div className={`ch-cena-bola ${sit}`} role="img" aria-label={`${d.data.split("-").reverse().slice(0, 2).join("/")}: ${sit === "feito" ? "dia feito" : sit === "salvo" ? "salvo pela brasa" : sit === "hoje" ? "hoje" : "sem registro"}`}>
              {sit === "feito" && <MiniChama tam={18} />}
              {sit === "salvo" && <i className="gota" aria-hidden="true" />}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- 1. a brasa guardou a chama

export function CenaBrasa({ chama, salvos, brasas, semana, onContinuar }: { chama: number; salvos: number; brasas: number; semana: DiaSemana[]; onContinuar: () => void }) {
  const { fase, pular } = useSequenciaGelo(true, 600);
  return (
    <div className="ch-cheia ch-cena brasa" data-fase={fase} role="presentation" onClick={() => fase < 3 && pular()}>
      <GeloChama dias={chama} fase={fase} />
      <div className={`ch-cena-num${fase >= 2 ? " ver" : ""}`}><b>{chama}</b><span>{chama === 1 ? "dia seguido" : "dias seguidos"}</span></div>
      <h1 aria-live="polite">{textoBrasaSalvou(salvos)}</h1>
      <SemanaDaTela semana={semana} fase={fase} />
      <p className={`ch-cena-resta${fase >= 3 ? " ver" : ""}`}><i className="ch-brasa-i" aria-hidden="true" /> {textoBrasasRestantes(brasas)}</p>
      <div className={`ch-cena-rodape${fase >= 3 ? " ver" : ""}`}>
        <button type="button" className="ch-btn ch-btn-grande" disabled={fase < 3} onClick={onContinuar}>Continuar</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 2. sua chama está apagando

export interface PropsCenaApagando {
  r: Restauravel;
  hoje: string;
  talentos: number;
  /** Chama atual (depois de restaurar, vira a restaurada). */
  chamaAtual: number;
  brasas: number;
  maxBrasas: number;
  /** Dispara a ação restaurar; true = deu certo. */
  onRestaurar: () => Promise<boolean>;
  onComprarBrasa: () => Promise<boolean>;
  onAgoraNao: () => void;
  onContinuar: () => void;
  onLeitura: () => void;
  onPratica: () => void;
  onFazerDia: () => void;
}

function prazoTxt(ate: string, hoje: string): string {
  if (ate === hoje) return "até hoje, meia-noite";
  const [, m, d] = ate.split("-");
  return ate === hoje ? "" : `até ${d}/${m}`;
}

export function CenaApagando(p: PropsCenaApagando) {
  const [restaurou, setRestaurou] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [brasaOk, setBrasaOk] = useState(false);
  const { fase, pular } = useSequenciaGelo(restaurou, 450);
  const podePagar = p.talentos >= PRECO.restaurar;
  const [antes] = useState(p.r.chama);
  const salvar = async () => {
    if (ocupado) return;
    setOcupado(true);
    const ok = await p.onRestaurar();
    setOcupado(false);
    if (ok) setRestaurou(true);
  };
  const passos = [
    { id: "leitura", nome: "Ler “A volta” (Lucas 15)", feito: Boolean(p.r.passos.leitura), acao: p.onLeitura, botao: "Ler" },
    { id: "dia", nome: "Fazer o dia de hoje", feito: Boolean(p.r.passos.dia), acao: p.onFazerDia, botao: "Fazer" },
    { id: "pratica", nome: "Fazer o Desafio da Palavra", feito: Boolean(p.r.passos.pratica), acao: p.onPratica, botao: "Fazer" },
  ];
  if (restaurou) {
    return (
      <div className="ch-cheia ch-cena apagando restaurada" data-fase={fase} role="presentation" onClick={() => fase < 3 && pular()}>
        <GeloChama dias={p.chamaAtual} fase={fase} tom="cinza" />
        <div className="ch-cena-num ver"><b><NumeroRolando de={antes} para={p.chamaAtual} ativo={fase >= 2} /></b><span>{p.chamaAtual === 1 ? "dia seguido" : "dias seguidos"}</span></div>
        <h1 aria-live="polite">{fase >= 2 ? "Sua chama voltou!" : "Salvando a sua chama…"}</h1>
        <p className={`ch-suave ch-cena-resta${fase >= 3 ? " ver" : ""}`}>“Tinha-se perdido, e foi achado.” Agora é só continuar, um dia de cada vez.</p>
        <div className={`ch-cena-rodape${fase >= 3 ? " ver" : ""}`}>
          {!brasaOk && oferecerBrasa({ talentos: p.talentos, brasas: p.brasas }, PRECO.brasa, p.maxBrasas) && (
            <button type="button" className="ch-btn ch-btn-claro" disabled={fase < 3} onClick={async () => { if (await p.onComprarBrasa()) setBrasaOk(true); }}>
              Garanta uma brasa para a próxima vez · {PRECO.brasa} talentos
            </button>
          )}
          {brasaOk && <p className="ch-ok" role="status">Brasa guardada. Sua chama está mais protegida.</p>}
          <button type="button" className="ch-btn ch-btn-grande" disabled={fase < 3} onClick={p.onContinuar}>Continuar</button>
        </div>
      </div>
    );
  }
  return (
    <div className="ch-cheia ch-cena apagando">
      <GeloChama dias={antes} fase={0} tom="cinza" />
      <div className="ch-cena-num ver apagada"><b>{antes}</b><span>{antes === 1 ? "dia seguido" : "dias seguidos"}</span></div>
      <h1>Sua chama está apagando</h1>
      <p className="ch-suave">Você pode trazer a chama de {diasTxt(antes)} de volta {prazoTxt(p.r.ate, p.hoje)}.</p>
      <p className="ch-cena-saldo"><Talento tam={16} /> Você tem <b>{p.talentos}</b> {p.talentos === 1 ? "talento" : "talentos"}</p>
      {podePagar ? (
        <div className="ch-cena-rodape ver">
          <button type="button" className="ch-btn ch-btn-grande" disabled={ocupado} onClick={() => void salvar()}>Salvar minha chama · {PRECO.restaurar} talentos</button>
        </div>
      ) : (
        <section className="ch-cena-esforco" aria-label="Trazer a chama de volta pelo esforço">
          <p className="ch-nota">Faltam {PRECO.restaurar - p.talentos} talentos para salvar agora ({PRECO.restaurar} no total). Mas dá para trazer a chama de volta pelo esforço, com os três passos:</p>
          <ol className="ch-passos-volta">
            {passos.map((s) => (
              <li key={s.id} className={s.feito ? "feito" : ""}>
                <span className="marca" aria-hidden="true">{s.feito ? "✓" : ""}</span>
                <span className="nome">{s.nome}</span>
                {!s.feito && <button type="button" className="ch-btn ch-btn-claro ch-btn-mini" onClick={s.acao}>{s.botao}</button>}
              </li>
            ))}
          </ol>
          <p className="ch-nota">{passos.filter((s) => s.feito).length} de 3 passos. Com os três, a chama volta com os {antes} dias e mais o de hoje.</p>
        </section>
      )}
      <button type="button" className="ch-link" onClick={p.onAgoraNao}>Agora não</button>
    </div>
  );
}

// ---------------------------------------------------------------- 3. meta batida

export function CenaMeta({ dia, nome, temEstudo, onEstudo, onCompartilhar, onContinuar }: { dia: number; nome?: string; temEstudo: boolean; onEstudo: () => void; onCompartilhar: () => void; onContinuar: () => void }) {
  const [fase, setFase] = useState(0);
  useEffect(() => {
    const reduzido = menosMovimento();
    const t1 = window.setTimeout(() => setFase(1), reduzido ? 300 : 900);
    const t2 = window.setTimeout(() => setFase(2), reduzido ? 600 : 2000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);
  return (
    <div className="ch-cheia ch-cena meta" data-fase={fase} role="presentation" onClick={() => fase < 2 && setFase(2)}>
      <div className="ch-meta-palco" aria-hidden="true">
        <i className="anel" />
        <i className="anel dois" />
        <div className="ch-meta-chama"><Chama dias={dia} tamanho={104} acendendo /></div>
        {fase >= 1 && <Faiscas n={32} raio={190} gravidade={150} duracao={1.7} />}
      </div>
      <div className="ch-cena-num ver grande"><b><NumeroRolando de={Math.max(0, dia - 1)} para={dia} ativo={fase >= 1} /></b><span>{dia === 1 ? "dia seguido" : "dias seguidos"}</span></div>
      <h1 className={`ch-cena-surge${fase >= 1 ? " ver" : ""}`} aria-live="polite">Meta de {diasTxt(dia)}!</h1>
      {nome ? <p className={`ch-grande ch-cena-surge${fase >= 1 ? " ver" : ""}`}>{nome}</p> : null}
      {temEstudo && <p className={`ch-suave ch-cena-surge${fase >= 1 ? " ver" : ""}`}>Tem um estudo bíblico esperando por você: ele é sobre este número.</p>}
      <div className={`ch-cena-rodape${fase >= 2 ? " ver" : ""}`}>
        <button type="button" className="ch-btn ch-btn-grande" disabled={fase < 2} onClick={onContinuar}>Continuar</button>
        {temEstudo && <button type="button" className="ch-btn ch-btn-claro" disabled={fase < 2} onClick={onEstudo}>Abrir o estudo de hoje</button>}
        <button type="button" className="ch-btn ch-btn-claro" disabled={fase < 2} onClick={onCompartilhar}>Compartilhar minha chama</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- virada da liga

const VIRADA = {
  subiu: { som: "ligaSubiu", titulo: "Você subiu de liga!", texto: "A disputa agora é mais forte. Vamos!" },
  desceu: { som: "ligaDesceu", titulo: "Você desceu de liga", texto: "Semana nova, chance nova: volte a ganhar XP todo dia." },
  ficou: { som: "ligaFicou", titulo: "Você ficou na liga", texto: "Mais uma semana para tentar subir." },
} as const;

/** Resultado da semana em dois tempos: o toque em "Ver meu resultado" libera o som (celular bloqueia áudio antes do primeiro toque). */
export function CenaLiga({ chama, res, de, para, onContinuar }: { chama: number; res: ResultadoLiga; de: string; para: string; onContinuar: () => void }) {
  const [aberto, setAberto] = useState(false);
  const v = VIRADA[res.resultado];
  useEffect(() => prepararSons([v.som]), [v.som]);
  return (
    <div className="ch-cheia">
      <Chama key={aberto ? "depois" : "antes"} dias={Math.max(chama, 1)} tamanho={96} acendendo={aberto && res.resultado === "subiu"} />
      <h1 aria-live="polite">{aberto ? v.titulo : "A semana terminou!"}</h1>
      <p className="ch-grande">{!aberto || res.resultado === "ficou" ? `Liga ${de}` : `${de} → ${para}`}</p>
      <p className="ch-suave">{aberto ? `Você terminou a semana em ${res.posicao}º lugar com ${res.xp} XP. ${v.texto}` : "Veja como você ficou na disputa."}</p>
      {aberto ? (
        <button key="continuar" type="button" className="ch-btn ch-btn-grande" onClick={onContinuar}>Começar a nova semana</button>
      ) : (
        <button key="ver" type="button" className="ch-btn ch-btn-grande" onClick={() => { tocarSom(v.som); setAberto(true); }}>Ver meu resultado</button>
      )}
    </div>
  );
}
