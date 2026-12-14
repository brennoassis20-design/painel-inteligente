// Quando pedir as notificações (regra pura). node --test --experimental-strip-types tests/chama-acesa-avisos.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_PEDIDOS, decidirCartaoAvisos, dicaPermissaoNegada, estadoVazio, lerEstado, numeroDoBadge, registrarAbertura, registrarPedido } from "../lib/chama-acesa/avisos-regra.ts";

const S = (o = {}) => ({ momento: "pos-tour", permissao: "default", hoje: "2026-12-14", estado: estadoVazio(), visaoInstalar: "nada", sistema: "android", ...o });

test("permissão default: pede no pós-tour (Android e iPhone instalado)", () => {
  assert.deepEqual(decidirCartaoAvisos(S()), { mostrar: true, variante: "ativar" });
  assert.deepEqual(decidirCartaoAvisos(S({ sistema: "ios", visaoInstalar: "nada" })), { mostrar: true, variante: "ativar" }); // iPhone instalado
});
test("iPhone fora da tela de início: pede para instalar primeiro (Safari não permite push)", () => {
  assert.deepEqual(decidirCartaoAvisos(S({ sistema: "ios", visaoInstalar: "ios", permissao: "unsupported" })), { mostrar: true, variante: "instalar-primeiro" });
  assert.deepEqual(decidirCartaoAvisos(S({ sistema: "ios", visaoInstalar: "ios-outro", permissao: "default" })), { mostrar: true, variante: "instalar-primeiro" });
});
test("granted, denied e sem suporte (computador): nunca mostra", () => {
  assert.equal(decidirCartaoAvisos(S({ permissao: "granted" })).mostrar, false);
  assert.equal(decidirCartaoAvisos(S({ permissao: "denied" })).mostrar, false);
  assert.equal(decidirCartaoAvisos(S({ permissao: "unsupported", sistema: "desktop" })).mostrar, false);
  assert.equal(decidirCartaoAvisos(S({ permissao: "unsupported", sistema: "android" })).mostrar, false);
});
test("no máximo uma vez por dia e nunca em ciclo", () => {
  const e = registrarPedido(estadoVazio(), "2026-12-14", "pos-tour");
  assert.equal(decidirCartaoAvisos(S({ estado: e, momento: "dia-completo" })).mostrar, false); // mesmo dia
  assert.equal(decidirCartaoAvisos(S({ estado: e, momento: "dia-completo", hoje: "2026-12-15" })).mostrar, true); // outro dia
  let x = estadoVazio();
  for (let i = 0; i < 10; i++) x = registrarPedido(x, `2026-12-${10 + i}`, "dia-completo");
  assert.equal(x.total, MAX_PEDIDOS);
  assert.equal(decidirCartaoAvisos(S({ estado: x, momento: "dia-completo", hoje: "2027-01-01" })).mostrar, false);
});
test("2ª abertura em outro dia: só depois de abrir em 2 dias diferentes", () => {
  let e = registrarAbertura(estadoVazio(), "2026-12-14");
  assert.equal(decidirCartaoAvisos(S({ momento: "segunda-abertura", estado: e })).mostrar, false); // 1º dia
  e = registrarAbertura(e, "2026-12-14"); // reabrir no mesmo dia não conta
  assert.equal(e.dias.length, 1);
  e = registrarAbertura(e, "2026-12-15");
  assert.equal(decidirCartaoAvisos(S({ momento: "segunda-abertura", estado: e, hoje: "2026-12-15" })).mostrar, true);
});
test("primeiro chat: pergunta uma vez só", () => {
  assert.equal(decidirCartaoAvisos(S({ momento: "primeiro-chat" })).mostrar, true);
  const e = registrarPedido(estadoVazio(), "2026-12-14", "primeiro-chat");
  assert.equal(decidirCartaoAvisos(S({ momento: "primeiro-chat", estado: e, hoje: "2026-12-20" })).mostrar, false);
  assert.equal(decidirCartaoAvisos(S({ momento: "dia-completo", estado: e, hoje: "2026-12-20" })).mostrar, true); // outros momentos seguem
});
test("estado guardado: lixo vira vazio; dica de negado por sistema; badge", () => {
  assert.deepEqual(lerEstado("{{{"), estadoVazio());
  assert.deepEqual(lerEstado(null), estadoVazio());
  assert.equal(lerEstado(JSON.stringify({ ultimo: "2026-12-14", total: 2, dias: ["a", "b", "c", "d"], chat: true })).dias.length, 3);
  assert.match(dicaPermissaoNegada("ios"), /Ajustes › Notificações › Chama Acesa/);
  assert.match(dicaPermissaoNegada("android"), /Informações do app/);
  assert.equal(numeroDoBadge(150), 99);
  assert.equal(numeroDoBadge(-3), 0);
  assert.equal(numeroDoBadge(4), 4);
});
