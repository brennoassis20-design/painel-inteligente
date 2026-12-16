// Abertura instantânea: o último painel da pessoa fica guardado no aparelho. Na próxima abertura o app aparece na hora
// com ele e atualiza com o servidor por trás. Só vale no mesmo dia (São Paulo) e para a mesma conta.
import type { Painel } from "@/lib/chama-acesa/painel";
import { dataSP } from "@/lib/chama-acesa/regras";

const CHAVE = "chama-painel-guardado";
type Guardado = { dono: string; em: number; painel: Painel };

export function lerPainelGuardado(dono: string): Painel | null {
  try {
    const raw = window.localStorage.getItem(CHAVE);
    if (!raw) return null;
    const g = JSON.parse(raw) as Guardado;
    if (g.dono !== dono || !g.painel?.estado || g.painel.hoje !== dataSP()) return null;
    return g.painel;
  } catch {
    return null;
  }
}

export function guardarPainel(dono: string, painel: Painel) {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify({ dono, em: Date.now(), painel } satisfies Guardado));
  } catch {
    /* aparelho sem espaço: só não abre instantâneo na próxima */
  }
}

export function apagarPainelGuardado() {
  try {
    window.localStorage.removeItem(CHAVE);
  } catch {
    /* segue */
  }
}
