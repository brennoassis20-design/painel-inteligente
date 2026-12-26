// Sons das animações (baú, maná, passo, chama, conquista, desafio, compra): arquivos curtos em public/chama-acesa/sons,
// mixados a partir de gravações reais de domínio público (CC0; fontes e receita em scripts/chama-sons). Quem não quer desliga em Minha conta.
import { contextoDeAudio } from "./musica-oracao.ts";

export const CHAVE_SONS = "chama-sons";
export const VOLUME_SONS = 0.7;
export const PASTA_SONS = "/chama-acesa/sons";
export const SONS = ["passo", "bauToque1", "bauToque2", "bauAbre", "premio", "premioRaro", "mana", "chama", "conquista", "certo", "errado", "compra", "toque", "principal", "aba", "voltar"] as const;
export type NomeSom = (typeof SONS)[number];

/** Som que chega depois disto do toque é pior do que nenhum. */
const ATRASO_MAX_MS = 500;

export function lerSonsLigados(): boolean {
  try { return window.localStorage.getItem(CHAVE_SONS) !== "0"; } catch { return true; }
}
export function salvarSonsLigados(v: boolean): void {
  try { window.localStorage.setItem(CHAVE_SONS, v ? "1" : "0"); } catch { /* vale só nesta sessão */ }
}

/** Quantos sons já foram pedidos: o toque genérico se cala quando o botão tem som próprio. */
let pedidos = 0;
const prontos = new Map<NomeSom, Promise<AudioBuffer>>();

function carregar(c: BaseAudioContext, som: NomeSom): Promise<AudioBuffer> {
  let p = prontos.get(som);
  if (!p) {
    p = fetch(`${PASTA_SONS}/${som}.mp3`).then((r) => {
      if (!r.ok) throw new Error(`som ${som}: ${r.status}`);
      return r.arrayBuffer();
    }).then((b) => c.decodeAudioData(b));
    prontos.set(som, p);
    p.catch(() => prontos.delete(som)); // sem internet agora: tenta de novo na próxima
  }
  return p;
}

/** Baixa e deixa prontos os sons, para tocarem junto com o toque. Sem nomes, prepara todos. */
export function prepararSons(sons: readonly NomeSom[] = SONS): void {
  if (typeof window === "undefined" || !lerSonsLigados()) return;
  try {
    const c = contextoDeAudio();
    if (c) for (const s of sons) carregar(c, s).catch(() => undefined);
  } catch { /* sem áudio: segue em silêncio */ }
}

/** Toca o som se a pessoa não desligou. Nunca lança erro nem atrasa a tela. */
export function tocarSom(som: NomeSom): void {
  pedidos += 1;
  if (typeof window === "undefined" || !lerSonsLigados()) return;
  try {
    const c = contextoDeAudio();
    if (!c) return;
    const pedido = Date.now();
    // Áudio ainda travado (regra do iPhone): o resume precisa ser pedido aqui, dentro do toque.
    const destravado = c.state === "running" ? null : c.resume();
    void Promise.all([carregar(c, som), destravado]).then(([buffer]) => {
      if (Date.now() - pedido > ATRASO_MAX_MS) return;
      const fonte = c.createBufferSource();
      const g = c.createGain();
      fonte.buffer = buffer;
      if (som === "toque" || som === "aba") fonte.playbackRate.value = 0.97 + Math.random() * 0.06; // muitos toques seguidos não soam iguais
      g.gain.value = VOLUME_SONS;
      fonte.connect(g).connect(c.destination);
      fonte.onended = () => g.disconnect();
      fonte.start();
    }).catch(() => undefined);
  } catch { /* sem áudio: segue em silêncio */ }
}

/** Onde o toque atrapalha: gravação de voz, áudio tocando e o que já marca com data-sem-som. */
const SEM_TOQUE = '[data-sem-som], .ch-grav, [aria-label="Gravar áudio"], .ch-player, .ch-ouvir';
const TOCAVEL = 'button, a[href], summary, [role="button"], input[type="checkbox"]';

/** Qual som combina com o que foi tocado (null = nenhum). */
export function somDoToque(alvo: Pick<Element, "closest"> | null): NomeSom | null {
  const el = alvo?.closest(TOCAVEL);
  if (!el || el.closest(SEM_TOQUE) || (el as HTMLButtonElement).disabled) return null;
  if (el.closest('.ch-nav, [role="tab"], [role="radio"], [role="switch"]')) return "aba";
  if (el.closest('.ch-voltar, .ch-voltar-txt, .voltar, .ch-sheet-voltar, .ch-tour-voltar, .ch-cab-voltar, [aria-label^="Fechar"], [aria-label^="Cancelar"], [aria-label="Voltar"]')) return "voltar";
  return el.closest(".ch-btn-grande") ? "principal" : "toque";
}

/** Som em todos os botões do app, num ouvinte só. Devolve a função que desliga. */
export function ligarSomDosBotoes(): () => void {
  const ouvir = (e: MouseEvent) => {
    const som = somDoToque(e.target as Element | null);
    if (!som) return;
    if (som === "aba" || som === "voltar") return tocarSom(som); // nunca têm som próprio: toca antes de a tela nova montar
    const antes = pedidos;
    if (lerSonsLigados()) void contextoDeAudio()?.resume().catch(() => undefined); // destrava dentro do toque (iPhone)
    // Depois de o botão agir: se ele tocou o próprio som (baú, desafio, compra), este não entra.
    window.setTimeout(() => { if (pedidos === antes) tocarSom(som); }, 0);
  };
  document.addEventListener("click", ouvir, true);
  return () => document.removeEventListener("click", ouvir, true);
}
