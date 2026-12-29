// Telas da chama (brasa, apagando, meta) e áudios: node --test --experimental-strip-types tests/chama-acesa-cenas.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarAcao, atualizarParaHoje, estadoVazio, somarDias } from "../lib/chama-acesa/regras.ts";
import { PRECO } from "../lib/chama-acesa/talentos.ts";
import { DIAS_METAS_PADRAO } from "../lib/chama-acesa/marcos.ts";
import { audioDoDia, DIAS_COM_AUDIO, formatarTempo, temAudio } from "../lib/chama-acesa/audios.ts";
import { cenaDeAbertura, deveComemorarMeta, diasSalvosPelaBrasa, lerMetasVistas, oferecerBrasa, semanaDaTela, textoBrasasRestantes, textoBrasaSalvou } from "../lib/chama-acesa/cenas.ts";

const D0 = "2026-12-01"; // terça
function completar(e, dia, hoje) {
  for (const check of ["leu", "orou", "missao"]) e = aplicarAcao(e, { tipo: "check", dia, check }, hoje, true).estado;
  return e;
}
function chamaDe(n, brasas = 0) {
  let e = estadoVazio();
  for (let d = 1; d <= n; d += 1) e = completar(e, d, somarDias(D0, d - 1));
  return { ...e, brasas };
}

test("cena: sem aviso e sem restaurável não mostra nada", () => {
  assert.equal(cenaDeAbertura(estadoVazio(), D0, null), null);
});

test("cena brasa: aparece quando a brasa foi gasta (pulou 1 dia com brasa)", () => {
  const e = chamaDe(3, 1);
  const hoje = somarDias(D0, 3 + 1); // pulou o dia D0+3
  const r = atualizarParaHoje(e, hoje);
  assert.ok(r.avisos.includes("brasa_salvou"));
  assert.equal(r.brasas, 0);
  assert.equal(cenaDeAbertura(r, hoje, null), "brasa");
  assert.equal(diasSalvosPelaBrasa(r, hoje), 1);
});

test("cena brasa: dias salvos contam o intervalo e o texto muda", () => {
  const e = chamaDe(3, 2);
  const hoje = somarDias(D0, 3 + 2);
  const r = atualizarParaHoje(e, hoje);
  assert.equal(diasSalvosPelaBrasa(r, hoje), 2);
  assert.equal(textoBrasaSalvou(1), "Sua brasa guardou a chama de ontem, e o dia contou");
  assert.equal(textoBrasaSalvou(2), "Sua brasa guardou a chama dos últimos 2 dias, e eles contaram");
  assert.equal(textoBrasasRestantes(0), "Você não tem mais brasas guardadas");
  assert.equal(textoBrasasRestantes(1), "Resta 1 brasa");
  assert.equal(textoBrasasRestantes(2), "Restam 2 brasas");
});

test("cena brasa: depois de limpar o aviso não volta", () => {
  const e = chamaDe(3, 1);
  const hoje = somarDias(D0, 4);
  const r = atualizarParaHoje(e, hoje);
  const limpo = aplicarAcao(r, { tipo: "limparAvisos" }, hoje, true).estado;
  assert.equal(cenaDeAbertura(limpo, hoje, null), null);
});

test("cena apagando: chama apagou sem brasa e dá para restaurar; 'Agora não' esconde só no mesmo dia", () => {
  const e = chamaDe(3, 0);
  const hoje = somarDias(D0, 4);
  const r = atualizarParaHoje(e, hoje);
  assert.ok(r.restauravel);
  assert.equal(cenaDeAbertura(r, hoje, null), "apagando");
  assert.equal(cenaDeAbertura(r, hoje, hoje), null);
  // no dia seguinte, ainda dentro das 48 h, volta a perguntar
  const amanha = somarDias(hoje, 1);
  const r2 = atualizarParaHoje(r, amanha);
  assert.equal(cenaDeAbertura(r2, amanha, hoje), "apagando");
});

test("cena apagando: passou do prazo não mostra; restaurada não mostra", () => {
  const e = chamaDe(3, 0);
  const hoje = somarDias(D0, 4);
  const r = atualizarParaHoje(e, hoje);
  const tarde = somarDias(r.restauravel.ate, 1);
  assert.equal(cenaDeAbertura(atualizarParaHoje(r, tarde), tarde, null), null);
  const com = { ...r, talentos: PRECO.restaurar };
  const ok = aplicarAcao(com, { tipo: "restaurar", modo: "talentos" }, hoje, true);
  assert.equal(ok.erro, undefined);
  assert.equal(ok.estado.chama, 3);
  assert.equal(cenaDeAbertura(ok.estado, hoje, null), null);
});

test("cena apagando: faltando talentos a ação restaurar recusa (a tela mostra o caminho por esforço)", () => {
  const r = atualizarParaHoje(chamaDe(3, 0), somarDias(D0, 4));
  const f = aplicarAcao({ ...r, talentos: PRECO.restaurar - 1 }, { tipo: "restaurar", modo: "talentos" }, somarDias(D0, 4), true);
  assert.ok(f.erro);
});

test("oferta de brasa depois de restaurar: só com talentos e abaixo do máximo", () => {
  assert.equal(oferecerBrasa({ talentos: PRECO.brasa, brasas: 0 }, PRECO.brasa, 2), true);
  assert.equal(oferecerBrasa({ talentos: PRECO.brasa - 1, brasas: 0 }, PRECO.brasa, 2), false);
  assert.equal(oferecerBrasa({ talentos: 999, brasas: 2 }, PRECO.brasa, 2), false);
});

test("semana: domingo a sábado com feitos, dia salvo e hoje", () => {
  // quinta 2026-12-10; feitos seg 7 e ter 8; qua 9 salvo pela brasa; hoje quinta
  const concluidos = { 1: "2026-12-07", 2: "2026-12-08" };
  const s = semanaDaTela({ concluidos }, "2026-12-10", 1);
  assert.deepEqual(s.map((d) => d.letra), ["D", "S", "T", "Q", "Q", "S", "S"]);
  assert.equal(s[0].data, "2026-12-06");
  assert.deepEqual(s.map((d) => d.situacao), ["vazio", "feito", "feito", "salvo", "hoje", "vazio", "vazio"]);
});

test("semana: hoje é domingo e o dia salvo foi sábado: mostra a semana do sábado", () => {
  const concluidos = { 1: "2026-12-09", 2: "2026-12-10", 3: "2026-12-11" };
  const s = semanaDaTela({ concluidos }, "2026-12-13", 1);
  assert.equal(s[0].data, "2026-12-06");
  assert.deepEqual(s.map((d) => d.situacao), ["vazio", "vazio", "vazio", "feito", "feito", "feito", "salvo"]);
});

test("meta: comemora uma vez por meta", () => {
  assert.equal(deveComemorarMeta(7, DIAS_METAS_PADRAO, []), true);
  assert.equal(deveComemorarMeta(7, DIAS_METAS_PADRAO, [7]), false);
  assert.equal(deveComemorarMeta(8, DIAS_METAS_PADRAO, []), false);
  assert.equal(deveComemorarMeta(3, DIAS_METAS_PADRAO, [7]), true);
  assert.equal(deveComemorarMeta(401, DIAS_METAS_PADRAO, []), false);
  assert.equal(deveComemorarMeta(500, DIAS_METAS_PADRAO, []), true);
});

test("meta: completar o dia 7 devolve a medalha da meta; leitura tolerante das metas vistas", () => {
  const e = chamaDe(6, 0);
  const r = aplicarAcao(aplicarAcao(aplicarAcao(e, { tipo: "check", dia: 7, check: "leu" }, somarDias(D0, 6), true).estado, { tipo: "check", dia: 7, check: "orou" }, somarDias(D0, 6), true).estado, { tipo: "check", dia: 7, check: "missao" }, somarDias(D0, 6), true);
  assert.deepEqual(r.novasMedalhas, ["meta7"]);
  assert.deepEqual(lerMetasVistas(null), []);
  assert.deepEqual(lerMetasVistas("lixo"), []);
  assert.deepEqual(lerMetasVistas("[3,7,\"x\"]"), [3, 7]);
});

test("áudios: dias 1 a 10 têm, 11 em diante não", () => {
  assert.deepEqual([...DIAS_COM_AUDIO], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(audioDoDia(1), "/chama-acesa/audio/dia-01.mp3");
  assert.equal(audioDoDia(10), "/chama-acesa/audio/dia-10.mp3");
  assert.equal(audioDoDia(11), null);
  assert.equal(audioDoDia(22), null);
  assert.equal(temAudio(0), false);
  assert.equal(temAudio(2.5), false);
});

test("áudios: todo dia da lista tem o arquivo em public", async () => {
  const { existsSync } = await import("node:fs");
  for (const d of DIAS_COM_AUDIO) assert.ok(existsSync(new URL(`../public${audioDoDia(d)}`, import.meta.url)), `falta o áudio do dia ${d}`);
});

test("tempo formatado", () => {
  assert.equal(formatarTempo(65), "1:05");
  assert.equal(formatarTempo(NaN), "0:00");
});
