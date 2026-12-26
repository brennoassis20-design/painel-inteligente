/**
 * Volta ao topo na hora. O site usa `scroll-behavior: smooth` (globals.css): um scrollTo comum vira animação e, no iPhone,
 * o toque ou a troca de tela interrompe no meio, deixando a tela nova puxada para cima.
 * Não devolve nada de propósito: no Chrome novo scrollTo devolve uma Promise, que o React trataria como limpeza de efeito.
 */
export function aoTopo(): void {
  window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
}
