import assert from "node:assert/strict";
import test from "node:test";
import { limparComentario, tamanhoComentario, validarComentario } from "../lib/chama-acesa/comentario-livre.ts";

test("comentário livre: o que a Comunidade escreve de verdade passa", () => {
  for (const t of ["Que bênção, irmã! Deus é fiel 🙌", "Salmos 119:105-112 falou comigo hoje", "Li 1 Coríntios 13 inteiro!!!", "Amém!!!", "Deus.Obrigado por tudo", "O computador caiu, mas não desisti", "Disputa boa na liga, hein? kkkk", "Culto abençoado, cuide-se", "A pedra rolou e Ele ressuscitou", "Balaão e a jumenta, amei", "30 dias, 7 semanas, 365 leituras", "Rm 8.28 é meu versículo", "👏👏👏", "Vá em paz e curta o domingo", "Aarão e Isaac, aa que lindo", "Reputação não é tudo", "Deus te cubra", "Hoje é 26/12/2026!", "Escutai a voz do Senhor", "Deputado ou pastor, todos precisam", "A e o Z, o princípio e o fim"]) assert.deepEqual(validarComentario(t), { ok: true, texto: t }, t);
});
test("comentário livre: link, contato e ofensa não passam", () => {
  for (const [t, re] of [["veja https://x.io/a", /Links/], ["entra em loja.com.br", /Links/], ["wa.me/55", /Links/], ["site ponto com", /Links/], ["segue lá @fulano", /@/], ["me chama a@b.co", /@/], ["(55) 9 9999-1234", /telefone/], ["9 9 9 9 1 2 3 4 5", /telefone/], ["que porra é essa", /palavra/], ["PORRRRA", /palavra/], ["p0rra", /palavra/], ["p u t a", /palavra/], ["p.u.t.a", /palavra/], ["Seu otário", /palavra/], ["c@ralho", /palavra/], ["m​erda", /palavra/], ["idiotaaaa", /palavra/], ["", /Escreva/], ["  \n ", /Escreva/], ["...", /Escreva/], [null, /Escreva/], ["a".repeat(121), /120/]]) {
    const r = validarComentario(t);
    assert.ok(!r.ok && re.test(r.erro), `${t} → ${JSON.stringify(r)}`);
  }
});
test("limpeza: uma linha, sem invisíveis, emoji inteiro e tamanho contado por caractere", () => {
  assert.equal(limparComentario(" a\n\n b\u202E c "), "a b c");
  assert.equal(limparComentario("👨‍👩‍👧"), "👨‍👩‍👧");
  assert.equal(tamanhoComentario("🙌🙌"), 2);
  assert.ok(validarComentario("🙌".repeat(120)).ok);
});
