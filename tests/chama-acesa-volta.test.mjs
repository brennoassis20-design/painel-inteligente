// E-mails de volta: node --test --experimental-strip-types tests/chama-acesa-volta.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EMAILS_VOLTA, montarEmailVolta, proximoEmailVolta } from "../lib/chama-acesa/volta.ts";
import { diffDias, somarDias } from "../lib/chama-acesa/regras.ts";

/** Simula dia a dia e devolve os envios. */
function simular(acesso, de, dias, envios = []) {
  const out = [...envios];
  for (let i = 0; i < dias; i += 1) {
    const hoje = somarDias(de, i);
    const x = proximoEmailVolta({ ultimoAcesso: acesso, envios: out, saiu: false }, hoje);
    if (x) out.push({ ...x, dia: hoje, acesso });
  }
  return out;
}

test("recente: nada até o 3º dia; e-mails no 4º, 11º e 18º", () => {
  const A = "2026-12-01";
  assert.deepEqual(simular(A, A, 31).map((e) => [e.trilha, diffDias(A, e.dia)]), [["recente", 4], ["recente", 11], ["recente", 18]]);
});

test("frio: 10 e-mails, 2 por semana, por mais de um mês, e depois para", () => {
  const l = simular("2026-10-01", "2026-12-29", 120);
  assert.equal(l.length, 10);
  assert.ok(diffDias(l[0].dia, l[9].dia) >= 30);
  assert.deepEqual(l.map((e) => e.n), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (let i = 1; i < 10; i += 1) assert.ok([3, 4].includes(diffDias(l[i - 1].dia, l[i].dia)));
});

test("de recente para frio: segue sem dois e-mails juntos", () => {
  const l = simular("2026-12-01", "2026-12-01", 120);
  assert.equal(l.filter((e) => e.trilha === "recente").length, 3);
  assert.equal(l.filter((e) => e.trilha === "frio").length, 10);
  for (let i = 1; i < l.length; i += 1) assert.ok(diffDias(l[i - 1].dia, l[i].dia) >= 3);
});

test("voltou: para; sumiu de novo: recomeça. Saiu da lista: nunca mais", () => {
  const antes = simular("2026-10-01", "2026-12-29", 10);
  const volta = "2027-01-08";
  assert.equal(proximoEmailVolta({ ultimoAcesso: volta, envios: antes, saiu: false }, somarDias(volta, 1)), null);
  assert.deepEqual(proximoEmailVolta({ ultimoAcesso: volta, envios: antes, saiu: false }, somarDias(volta, 4)), { trilha: "recente", n: 0 });
  assert.equal(proximoEmailVolta({ ultimoAcesso: "2026-10-01", envios: [], saiu: true }, "2026-12-29"), null);
  assert.equal(proximoEmailVolta({ ultimoAcesso: null, envios: [], saiu: false }, "2026-12-29"), null);
});

test("e-mail: nome protegido, link de saída, sem marcador sobrando e sem prometer dias a quem não fez", () => {
  for (const e of [...EMAILS_VOLTA.recente, ...EMAILS_VOLTA.frio]) for (const diasFeitos of [0, 1, 9]) {
    const m = montarEmailVolta(e, { nome: "<b>Ana</b>", diasFeitos, link: "https://x/?a=1&b=2", sair: "https://x/sair", logo: "https://x/l.png" });
    assert.ok(!/[{}]/.test(m.texto));
    assert.ok(!m.html.includes("<b>Ana</b>"));
    assert.ok(m.html.includes("https://x/sair") && m.texto.includes("https://x/sair"));
    if (diasFeitos === 0) assert.ok(!/continuam? guardado/.test(m.texto));
  }
  assert.equal(EMAILS_VOLTA.frio[0].titulo, "Jesus te chama de volta! Reacenda sua chama");
});

test("versículos: cada trecho existe na Bíblia do app", () => {
  const livro = { Malaquias: "mal", Lucas: "luk", "Lamentações": "lam", "Isaías": "isa", Mateus: "mat", Jeremias: "jer", Apocalipse: "rev", Tiago: "jam" };
  const limpa = (s) => s.toLowerCase().replace(/[^\p{L}]+/gu, " ").trim();
  for (const { versiculo: v } of [...EMAILS_VOLTA.recente, ...EMAILS_VOLTA.frio]) {
    const [, l, c, a, b] = /^(.+) (\d+):(\d+)(?:-(\d+))?$/.exec(v.referencia);
    const cap = JSON.parse(readFileSync(`public/chama-acesa/biblia/${livro[l]}.json`, "utf8")).capitulos[c - 1];
    const fonte = limpa(cap.slice(a - 1, b ?? a).join(" "));
    for (const parte of v.texto.split(". ")) assert.ok(fonte.includes(limpa(parte)), `${v.referencia}: ${parte}`);
  }
});
