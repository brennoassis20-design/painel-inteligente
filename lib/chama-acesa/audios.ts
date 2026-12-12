// Dias do devocional que já têm áudio narrado. Para acrescentar um dia depois: gerar /public/chama-acesa/audio/dia-NN.mp3
// e incluir o número aqui (nada mais muda). Dias fora da lista (11 a 21 sem áudio e a chama infinita) não mostram o player.
export const DIAS_COM_AUDIO: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Este dia tem áudio? */
export function temAudio(dia: number): boolean {
  return Number.isInteger(dia) && DIAS_COM_AUDIO.includes(dia);
}

/** Caminho do áudio do dia (/chama-acesa/audio/dia-NN.mp3) ou null se o dia não tem. */
export function audioDoDia(dia: number): string | null {
  return temAudio(dia) ? `/chama-acesa/audio/dia-${String(dia).padStart(2, "0")}.mp3` : null;
}

/** "1:05" a partir de segundos. */
export function formatarTempo(s: number): string {
  const t = Math.max(0, Math.floor(Number.isFinite(s) ? s : 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}
