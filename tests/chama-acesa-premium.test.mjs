import test from "node:test";
import assert from "node:assert/strict";
import { estadoVazio, podeAbrir, statusDoDia, somarDias } from "../lib/chama-acesa/regras.ts";
import { maxBrasasDoPlano } from "../lib/chama-acesa/talentos.ts";
import { ehPremium, audioLiberado, podeMostrarAnuncio, modoAnuncio, aplicarAssistaEGanha, podeConvidarPremium, opcoesGratidao, gratidaoDoEnv } from "../lib/chama-acesa/premium.ts";
import { comprar, googlePlayDisponivel } from "../lib/chama-acesa/compra.ts";
import { calcularAcesso } from "../lib/chama-acesa/acesso-regra.ts";
import { diasLiberados } from "../lib/chama-acesa/painel.ts";

test("plano gratis não bloqueia mais o dia 4 em diante", () => {
  const e = { ...estadoVazio(), inicio: "2026-12-01", concluidos: { 1: "2026-12-01", 2: "2026-12-02", 3: "2026-12-03", 4: "2026-12-04" } };
  const hoje = "2026-12-10";
  assert.equal(podeAbrir(e, 5, hoje, false).ok, true);
  assert.notEqual(statusDoDia(e, 5, hoje, false), "pago");
  const dias = Array.from({ length: 21 }, (_, i) => ({ dia: i + 1 }));
  assert.equal(diasLiberados(dias, false).length, 21);
});

test("Premium (mensal e vitalício) libera áudio e 3 brasas; grátis não", () => {
  for (const p of ["mensal", "vitalicio", "admin"]) { assert.equal(ehPremium(p), true); assert.equal(audioLiberado(p), true); assert.equal(maxBrasasDoPlano(p), 3); }
  assert.equal(audioLiberado("gratis"), false);
  assert.equal(maxBrasasDoPlano("gratis"), 2);
  const env = { CHAMA_PRODUCT_SLUGS: "chama-acesa-21-dias,chama-acesa-mensal" };
  const v = calcularAcesso({ areaSlug: "chama-acesa", produtos: [{ slug: "chama-acesa-21-dias", owned: true }], admin: false, env });
  assert.equal(v.plano, "vitalicio");
  const g = calcularAcesso({ areaSlug: "chama-acesa", produtos: [], admin: false, env });
  assert.equal(g.plano, "gratis");
  assert.equal(g.app, true);
});

test("anúncio: nunca para Premium, nunca fora das telas permitidas, off não renderiza", () => {
  assert.equal(modoAnuncio(undefined), "off");
  assert.equal(modoAnuncio("adsense"), "adsense");
  for (const tela of ["dia-concluido", "liga", "feed"]) {
    assert.equal(podeMostrarAnuncio({ premium: false, tela, modo: "adsense" }), true);
    assert.equal(podeMostrarAnuncio({ premium: true, tela, modo: "adsense" }), false);
    assert.equal(podeMostrarAnuncio({ premium: false, tela, modo: "off" }), false);
  }
  for (const tela of ["devocional", "oracao", "palavra", "tour", "brasa", "meta", "hoje"]) assert.equal(podeMostrarAnuncio({ premium: false, tela, modo: "adsense" }), false);
});

test("assista e ganhe: 1 por dia, +1 brasa ou +20 talentos", () => {
  const s = { brasas: 0, talentos: 5 };
  const a = aplicarAssistaEGanha(s, null, "2026-12-12", "talentos", 2);
  assert.equal(a.ok, true); assert.equal(a.talentos, 25); assert.equal(a.ultimaData, "2026-12-12");
  const b = aplicarAssistaEGanha({ brasas: 0, talentos: 25 }, a.ultimaData, "2026-12-12", "brasa", 2);
  assert.equal(b.ok, false); assert.equal(b.motivo, "ja-ganhou-hoje");
  const c = aplicarAssistaEGanha({ brasas: 0, talentos: 0 }, "2026-12-11", "2026-12-12", "brasa", 2);
  assert.equal(c.ok, true); assert.equal(c.brasas, 1);
  assert.equal(aplicarAssistaEGanha({ brasas: 2, talentos: 0 }, null, "2026-12-12", "brasa", 2).motivo, "brasas-cheias");
});

test("convite ao Premium: 1x a cada 3 dias e nunca para Premium", () => {
  assert.equal(podeConvidarPremium(false, null, "2026-12-12"), true);
  assert.equal(podeConvidarPremium(false, "2026-12-11", "2026-12-12"), false);
  assert.equal(podeConvidarPremium(false, "2026-12-09", "2026-12-12"), true);
  assert.equal(podeConvidarPremium(true, null, "2026-12-12"), false);
});

test("gratidão some sem link", () => {
  assert.deepEqual(opcoesGratidao(gratidaoDoEnv({})), []);
  assert.deepEqual(opcoesGratidao(gratidaoDoEnv({ CHAMA_GRATIDAO_10_URL: "http://inseguro" })), []);
  assert.deepEqual(opcoesGratidao(gratidaoDoEnv({ CHAMA_GRATIDAO_10_URL: "https://x.com/10" })).map((o) => o.valor), [10]);
});

test("compra: abre o checkout web; Google Play só com a API e desligado", async () => {
  let aberto = "";
  const r = await comprar("mensal", { urls: { mensal: "https://x.com/m" }, abrir: (u) => { aberto = u; }, janela: { getDigitalGoodsService() {} } });
  assert.equal(r.via, "web"); assert.equal(aberto, "https://x.com/m");
  assert.equal(googlePlayDisponivel({ getDigitalGoodsService() {} }), true);
  assert.equal(googlePlayDisponivel({}), false);
  assert.equal((await comprar("vitalicio", { urls: {}, abrir: () => {} })).via, "indisponivel");
});
