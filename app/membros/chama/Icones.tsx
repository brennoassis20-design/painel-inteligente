// Ícones de traço do Chama Acesa (SVG, herdam a cor do texto) e o anel de progresso.
export const CAMINHOS_ABAS = {
  hoje: "M12 3c.6 3 4 4.8 4 9.2a4 4 0 0 1-8 0c0-1.8.8-3 1.7-3.9.3 1.4 1 2.2 2.1 2.6-.4-2.6 0-5.4.2-7.9z",
  jornada: "M4 19h4l3-8 3 5 2-3 4 6M6 5h.01M10 5h.01M14 5h.01",
  liga: "M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6",
  biblia: "M6 4h10a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2V4zM6 18a2 2 0 0 1 2-2h10M12 7v5M10 9h4",
  conquistas: "M9 3l2 6M15 3l-2 6M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 13v4",
  comunidade: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.5 3-6 6-6s6 2.5 6 6M17 10a2.5 2.5 0 1 0 0-5M16.5 14c2.5 0 4.5 2 4.5 5",
  batepapo: "M4 5h16v11H9l-5 4V5zM8 9h8M8 12h5",
  irmaos: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.5 3-6 6-6s6 2.5 6 6M17 10a2.5 2.5 0 1 0 0-5M16.5 14c2.5 0 4.5 2 4.5 5",
} as const;

export type IdAba = keyof typeof CAMINHOS_ABAS;

type P = { tam?: number; largura?: number };
const base = (tam: number, largura: number) => ({ width: tam, height: tam, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: largura, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const, focusable: "false" as const });

export const IconeAba = ({ id, tam = 22 }: { id: IdAba; tam?: number }) => <svg {...base(tam, 1.8)}><path d={CAMINHOS_ABAS[id]} /></svg>;
export const IconeCheck = ({ tam = 22, largura = 2.4 }: P) => <svg {...base(tam, largura)}><path d="M5 12l5 5 9-10" /></svg>;
export const IconeCoracao = ({ tam = 22, largura = 2 }: P) => <svg {...base(tam, largura)}><path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z" /></svg>;
export const IconeEnvio = ({ tam = 22, largura = 2 }: P) => <svg {...base(tam, largura)}><path d="M4 12l16-8-6 16-2-6-8-2z" /></svg>;
export const IconeLivro = ({ tam = 22, largura = 2 }: P) => <svg {...base(tam, largura)}><path d={CAMINHOS_ABAS.biblia} /></svg>;
export const IconeSeta = ({ tam = 20, largura = 2 }: P) => <svg {...base(tam, largura)}><path d="M9 5l7 7-7 7" /></svg>;
export const IconeVoltar = ({ tam = 20, largura = 2 }: P) => <svg {...base(tam, largura)}><path d="M15 5l-7 7 7 7" /></svg>;
export const IconeBusca = ({ tam = 20, largura = 2 }: P) => <svg {...base(tam, largura)}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>;
export const IconeConvidar = ({ tam = 22, largura = 2 }: P) => <svg {...base(tam, largura)}><circle cx="9.5" cy="8" r="4" /><path d="M2.5 20c.6-4 3.4-6 7-6s6.4 2 7 6M19 7v6M16 10h6" /></svg>;
export const IconeCamera = ({ tam = 20, largura = 2 }: P) => <svg {...base(tam, largura)}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
export const IconeMicrofone = ({ tam = 20, largura = 2 }: P) => <svg {...base(tam, largura)}><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>;
export const IconePlay = ({ tam = 20 }: P) => <svg width={tam} height={tam} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7z" /></svg>;
export const IconePause = ({ tam = 20 }: P) => <svg width={tam} height={tam} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>;
export const IconeFechar = ({ tam = 20, largura = 2 }: P) => <svg {...base(tam, largura)}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const IconeLixeira = ({ tam = 20, largura = 2 }: P) => <svg {...base(tam, largura)}><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" /></svg>;
export const IconeCadeado = ({ tam = 18, largura = 2 }: P) => <svg {...base(tam, largura)}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;

/** Chamazinha de uma linha só (quadradinho do dia na semana). */
export const MiniChama = ({ tam = 16 }: P) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M12 3c.6 3 4 4.8 4 9.2a4 4 0 0 1-8 0c0-1.8.8-3 1.7-3.9.3 1.4 1 2.2 2.1 2.6-.4-2.6 0-5.4.2-7.9z" /></svg>
);

/** Anel de progresso: `pct` de 0 a 100; `texto` no centro (ex.: o número da meta). */
export function Anel({ pct, tam = 56, espessura = 6, texto, rotulo, tamTexto }: { pct: number; tam?: number; espessura?: number; texto?: string; rotulo: string; tamTexto?: number }) {
  const r = (tam - espessura) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <svg className="ch-anel" width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} role="img" aria-label={rotulo} style={{ flex: "none" }}>
      <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="var(--ch-trilho)" strokeWidth={espessura} />
      <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="var(--ch-ouro)" strokeWidth={espessura} strokeLinecap="round" strokeDasharray={`${(c * p) / 100} ${c}`} transform={`rotate(-90 ${tam / 2} ${tam / 2})`} />
      {texto !== undefined && <text x={tam / 2} y={tam / 2} dy="0.35em" textAnchor="middle" fontSize={tamTexto ?? Math.round(tam * 0.26)} fontWeight={800} fill="var(--ch-fg)">{texto}</text>}
    </svg>
  );
}
export const IconeBalao = ({ tam = 22, largura = 2 }: P) => <svg {...base(tam, largura)}><path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" /></svg>;
export const IconeMais = ({ tam = 22, largura = 2 }: P) => <svg {...base(tam, largura)}><path d="M12 5v14M5 12h14" /></svg>;
export const IconeMais3 = ({ tam = 22, largura = 2 }: P) => <svg {...base(tam, largura)}><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></svg>;
