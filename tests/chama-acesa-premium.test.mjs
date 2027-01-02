import test from "node:test";
import assert from "node:assert/strict";
import { estadoVazio, podeAbrir, statusDoDia } from "../lib/chama-acesa/regras.ts";
import { maxBrasasDoPlano } from "../lib/chama-acesa/talentos.ts";
import { ehPremium, audioLiberado, podeMostrarAnuncio, modoAnuncio, aplicarAssistaEGanha, podeConvidarPremium, opcoesGratidao, gratidaoDoEnv } from "../lib/chama-acesa/premium.ts";
import { comprar, restaurarCompras, googlePlayDisponivel, playBillingLigado, formatarPrecoPlay, precosParaMostrar } from "../lib/chama-acesa/compra.ts";
import { calcularAcesso } from "../lib/chama-acesa/acesso-regra.ts";
import { diasLiberados } from "../lib/chama-acesa/painel.ts";
import { detectarPlataforma, plataformaDoCookie, cookieDePlataforma } from "../lib/chama-acesa/plataforma.ts";
import { precosDe, textosVitalicio } from "../lib/chama-acesa/precos.ts";
import { novidadesDaPlataforma, NOVIDADES } from "../lib/chama-acesa/novidades.ts";
import { pulaCobrancaDia4 } from "../lib/chama-acesa/cobranca-regra.ts";
import { acessoDaAssinatura, acessoDoProduto, lerRtdn, processarRtdn, SKU_MENSAL, SKU_VITALICIO } from "../lib/chama-acesa/google-play.ts";

const e5 = { ...estadoVazio(), inicio: "2026-12-01", concluidos: { 1: "2026-12-01", 2: "2026-12-02", 3: "2026-12-03", 4: "2026-12-04" } };
const dias21 = Array.from({ length: 21 }, (_, i) => ({ dia: i + 1 }));
const env = { CHAMA_PRODUCT_SLUGS: "chama-acesa-21-dias,chama-acesa-mensal", CHAMA_CHECKOUT_VITALICIO_URL: "https://chk.eduzz.com/v", CHAMA_CHECKOUT_MENSAL_URL: "https://chk.eduzz.com/m", CHAMA_CHECKOUT_URL: "https://chk.eduzz.com/x", CHAMA_365_URL: "https://x.com/365" };

test("detecção de plataforma: parâmetro, referrer, gravada, cookie", () => {
  assert.equal(detectarPlataforma({ search: "?app=android" }), "android");
  assert.equal(detectarPlataforma({ referrer: "android-app://com.prumadigital.chamaacesa/" }), "android");
  assert.equal(detectarPlataforma({ referrer: "android-app://outro.app" }), "web");
  assert.equal(detectarPlataforma({ gravada: "android" }), "android");
  assert.equal(detectarPlataforma({ search: "?app=1", referrer: "https://google.com" }), "web");
  assert.equal(plataformaDoCookie("a=1; chama_plataforma=android; b=2"), "android");
  assert.equal(plataformaDoCookie("chama_plataforma=lixo"), "web");
  assert.equal(plataformaDoCookie(null), "web");
  assert.match(cookieDePlataforma("android"), /chama_plataforma=android; Max-Age=\d+; Path=\/; SameSite=Lax/);
});

test("WEB: núcleo grátis para sempre (sem paywall do dia 4); Premium R$ 9,90/79,90 cobrado pela Eduzz; 3 brasas no Premium", () => {
  assert.deepEqual(podeAbrir(e5, 5, "2026-12-10", false), { ok: true });
  assert.deepEqual(podeAbrir(e5, 5, "2026-12-10", false, "web"), { ok: true });
  assert.equal(statusDoDia(e5, 5, "2026-12-10", false), "hoje");
  assert.equal(diasLiberados(dias21, false).length, 21);
  assert.equal(diasLiberados(dias21, true).length, 21);
  assert.equal(maxBrasasDoPlano("gratis"), 2);
  assert.equal(maxBrasasDoPlano("mensal"), 3);
  assert.equal(maxBrasasDoPlano("vitalicio"), 3);
  assert.equal(precosDe("web").mensal, "R$ 9,90");
  assert.equal(precosDe("web").vitalicio, "R$ 79,90");
  assert.deepEqual(textosVitalicio("3x de R$ 26,63"), { grande: "3x de R$ 26,63", apoio: "ou R$ 79,90 à vista" });
  const g = calcularAcesso({ areaSlug: "chama-acesa", produtos: [], admin: false, env });
  assert.equal(g.plataforma, "web");
  assert.equal(g.pago, false); // não é Premium
  assert.equal(g.ofertas.vitalicioUrl, "https://chk.eduzz.com/v"); // sem as ofertas novas: cai nas atuais
  assert.equal(g.ofertas.mensalUrl, "https://chk.eduzz.com/m");
});

test("WEB: links do Premium vêm das envs novas (CHAMA_EDUZZ_PREMIUM_*) e só https; Android nunca recebe link", () => {
  const novo = { ...env, CHAMA_EDUZZ_PREMIUM_MENSAL_URL: "https://chk.eduzz.com/pm", CHAMA_EDUZZ_PREMIUM_VITALICIO_URL: "https://chk.eduzz.com/pv" };
  const w = calcularAcesso({ areaSlug: "chama-acesa", produtos: [], admin: false, env: novo });
  assert.equal(w.ofertas.mensalUrl, "https://chk.eduzz.com/pm");
  assert.equal(w.ofertas.vitalicioUrl, "https://chk.eduzz.com/pv");
  const inseguro = calcularAcesso({ areaSlug: "chama-acesa", produtos: [], admin: false, env: { CHAMA_EDUZZ_PREMIUM_MENSAL_URL: "http://x.com", CHAMA_CHECKOUT_MENSAL_URL: "https://chk.eduzz.com/m" } });
  assert.equal(inseguro.ofertas.mensalUrl, "https://chk.eduzz.com/m");
  const a = calcularAcesso({ areaSlug: "chama-acesa", produtos: [], admin: false, env: novo, plataforma: "android" });
  assert.deepEqual(a.ofertas, { vitalicioUrl: null, mensalUrl: null, parcelaVitalicio: null });
  assert.equal(JSON.stringify(a).includes("eduzz"), false);
});

test("WEB: quem já pagou conta como Premium (vitalício sem expiração, mensal ativo), mesmo sem CHAMA_PRODUCT_SLUGS definida", () => {
  const sem = { NODE_ENV: "production" };
  const vit = calcularAcesso({ areaSlug: "chama-acesa", produtos: [{ slug: "chama-acesa-21-dias", owned: true }], admin: false, env: sem });
  assert.equal(vit.pago, true);
  assert.equal(vit.plano, "vitalicio");
  assert.equal(ehPremium(vit.plano), true);
  const men = calcularAcesso({ areaSlug: "chama-acesa", produtos: [{ slug: "chama-acesa-mensal", owned: true }], admin: false, env: sem });
  assert.equal(men.plano, "mensal");
  const nada = calcularAcesso({ areaSlug: "chama-acesa", produtos: [{ slug: "chama-acesa-mensal", owned: false }], admin: false, env: sem });
  assert.equal(nada.pago, false);
  assert.equal(nada.plano, "gratis");
});

test("ANDROID: núcleo grátis, sem nenhum link Eduzz, preços novos, 3 brasas no Premium mensal", () => {
  assert.equal(podeAbrir(e5, 5, "2026-12-10", false, "android").ok, true);
  assert.notEqual(statusDoDia(e5, 5, "2026-12-10", false, "android"), "pago");
  assert.equal(diasLiberados(dias21, false, "android").length, 21);
  assert.equal(maxBrasasDoPlano("mensal", 2, "android"), 3);
  assert.equal(maxBrasasDoPlano("gratis", 2, "android"), 2);
  assert.equal(precosDe("android").mensal, "R$ 9,90");
  assert.equal(precosDe("android").vitalicio, "R$ 79,90");
  assert.deepEqual(textosVitalicio(null, "android"), { grande: "R$ 79,90 à vista ou parcelado", apoio: "pagamento único" });
  const a = calcularAcesso({ areaSlug: "chama-acesa", produtos: [], admin: false, env, plataforma: "android" });
  assert.equal(a.plataforma, "android");
  assert.deepEqual(a.ofertas, { vitalicioUrl: null, mensalUrl: null, parcelaVitalicio: null });
  assert.equal(a.checkoutUrl, null);
  assert.equal(a.oferta365Url, null);
  assert.equal(JSON.stringify(a).includes("eduzz"), false);
  const v = calcularAcesso({ areaSlug: "chama-acesa", produtos: [{ slug: "chama-acesa-21-dias", owned: true }], admin: false, env, plataforma: "android" });
  assert.equal(v.plano, "vitalicio");
});

test("Premium libera áudio; novidade 'agora é grátis' aparece na web e no android; ninguém recebe cobrança do dia 4", () => {
  for (const p of ["mensal", "vitalicio", "admin"]) { assert.equal(ehPremium(p), true); assert.equal(audioLiberado(p), true); }
  assert.equal(audioLiberado("gratis"), false);
  assert.equal(novidadesDaPlataforma(NOVIDADES, "android").some((n) => n.id === "2026-12-12-gratis"), true);
  assert.equal(novidadesDaPlataforma(NOVIDADES, "web").some((n) => n.id === "2026-12-12-gratis"), true);
  assert.equal(novidadesDaPlataforma(NOVIDADES, "web")[0].id, "2027-01-01-duelo"); // item novo no topo, para todos
  assert.equal(novidadesDaPlataforma(NOVIDADES, "android")[0].id, "2027-01-01-duelo");
  assert.equal(novidadesDaPlataforma(NOVIDADES, "web")[1].id, "2026-12-23-avatar-3d");
  assert.equal(novidadesDaPlataforma(NOVIDADES, "web")[2].id, "2026-12-19-personagem");
  assert.equal(novidadesDaPlataforma(NOVIDADES, "web")[3].id, "2026-12-19-devocional-juntos");
  assert.equal(novidadesDaPlataforma(NOVIDADES, "web")[4].id, "2026-12-14-chat-midia");
  assert.equal(novidadesDaPlataforma(NOVIDADES, "web")[5].id, "2026-12-14-mensagens");
  assert.equal(pulaCobrancaDia4({ plataforma: "android" }), true);
  assert.equal(pulaCobrancaDia4({}), true);
  assert.equal(pulaCobrancaDia4(null), true);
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

test("assista e ganhe: 1 por dia, +1 brasa ou +5 talentos", () => {
  const s = { brasas: 0, talentos: 5 };
  const a = aplicarAssistaEGanha(s, null, "2026-12-12", "talentos", 2);
  assert.equal(a.ok, true); assert.equal(a.talentos, 10); assert.equal(a.ultimaData, "2026-12-12");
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

test("compra Google Play: fluxo completo, cancelamento, erro e sem API", async () => {
  const chamadas = [];
  const janela = (token, falha) => ({
    getDigitalGoodsService: async () => ({ getDetails: async () => [{ itemId: SKU_MENSAL, price: { currency: "BRL", value: "9.90" } }], listPurchases: async () => [{ itemId: SKU_VITALICIO, purchaseToken: "t".repeat(30) }, { itemId: "outro", purchaseToken: "x" }] }),
    PaymentRequest: class { constructor(m) { chamadas.push(m); } async show() { if (falha) { const e = new Error("x"); e.name = falha; throw e; } return { details: { purchaseToken: token }, complete: async (r) => chamadas.push(r) }; } },
  });
  const ok = await comprar("mensal", { janela: janela("a".repeat(30)), enviar: async () => ({ ok: true }) });
  assert.deepEqual(ok, { estado: "ok", sku: "premium_mensal" });
  assert.deepEqual(chamadas[0], [{ supportedMethods: "https://play.google.com/billing", data: { sku: "premium_mensal" } }]);
  assert.equal(chamadas.at(-1), "success");
  assert.equal((await comprar("vitalicio", { janela: janela("a".repeat(30), "AbortError"), enviar: async () => ({ ok: true }) })).estado, "cancelado");
  const rec = await comprar("vitalicio", { janela: janela("a".repeat(30)), enviar: async () => ({ ok: false, erro: "Recusada" }) });
  assert.deepEqual(rec, { estado: "erro", mensagem: "Recusada" });
  assert.equal(chamadas.at(-1), "fail");
  const sem = await comprar("mensal", { janela: {}, enviar: async () => ({ ok: true }) });
  assert.equal(sem.estado, "indisponivel");
  assert.equal(googlePlayDisponivel({}), false);
  assert.deepEqual(await restaurarCompras({ janela: janela("z"), enviar: async () => ({ ok: true }) }), { estado: "ok", recuperadas: 1 });
  const p = await precosParaMostrar(janela("z"));
  assert.deepEqual(p, { mensal: "R$ 9,90", vitalicio: "R$ 79,90", origem: "google" });
  assert.equal((await precosParaMostrar({})).origem, "padrao");
  assert.equal(formatarPrecoPlay({ currency: "BRL", value: "79.90" }), "R$ 79,90");
  assert.equal(formatarPrecoPlay({ currency: "BRL", value: "x" }), null);
  assert.equal(playBillingLigado("on"), true);
  assert.equal(playBillingLigado(undefined), false);
  assert.equal(playBillingLigado("off"), false);
});

test("resposta do Google: assinatura e vitalício viram acesso", () => {
  const agora = Date.parse("2026-12-12T12:00:00Z");
  const sub = (estado, exp, extra = {}) => ({ subscriptionState: estado, latestOrderId: "GPA.1", acknowledgementState: "ACKNOWLEDGEMENT_STATE_PENDING", lineItems: [{ productId: SKU_MENSAL, expiryTime: exp }], ...extra });
  const a = acessoDaAssinatura(sub("SUBSCRIPTION_STATE_ACTIVE", "2027-01-12T12:00:00Z"), agora);
  assert.equal(a.valido, true); assert.equal(a.status, "active"); assert.equal(a.expiraEm, "2027-01-12T12:00:00.000Z"); assert.equal(a.orderId, "GPA.1"); assert.equal(a.confirmar, true); assert.equal(a.slug, "chama-acesa-mensal");
  assert.equal(acessoDaAssinatura(sub("SUBSCRIPTION_STATE_CANCELED", "2027-01-12T12:00:00Z"), agora).valido, true); // cancelada: vale até o fim do período
  assert.equal(acessoDaAssinatura(sub("SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "2026-12-14T12:00:00Z"), agora).valido, true);
  assert.equal(acessoDaAssinatura(sub("SUBSCRIPTION_STATE_EXPIRED", "2026-12-01T12:00:00Z"), agora).valido, false);
  assert.equal(acessoDaAssinatura(sub("SUBSCRIPTION_STATE_ON_HOLD", "2027-01-12T12:00:00Z"), agora).valido, false);
  assert.equal(acessoDaAssinatura(sub("SUBSCRIPTION_STATE_ACTIVE", "2026-12-01T12:00:00Z"), agora).valido, false); // vencida de fato
  assert.equal(acessoDaAssinatura({ ...sub("SUBSCRIPTION_STATE_ACTIVE", "2027-01-12T12:00:00Z"), lineItems: [{ productId: "outro", expiryTime: "2027-01-12T12:00:00Z" }] }, agora).valido, false);
  assert.equal(acessoDaAssinatura(null).valido, false);
  const v = acessoDoProduto({ purchaseState: 0, acknowledgementState: 0, orderId: "GPA.2" });
  assert.equal(v.valido, true); assert.equal(v.expiraEm, null); assert.equal(v.slug, "chama-acesa-21-dias"); assert.equal(v.confirmar, true);
  assert.equal(acessoDoProduto({ purchaseState: 0, acknowledgementState: 1 }).confirmar, false);
  assert.equal(acessoDoProduto({ purchaseState: 1 }).status, "refunded");
  assert.equal(acessoDoProduto({ purchaseState: 2 }).valido, false);
});

const rtdn = (m) => ({ message: { data: Buffer.from(JSON.stringify({ packageName: "com.prumadigital.chamaacesa", ...m })).toString("base64") } });
test("RTDN: renovação atualiza a expiração; token desconhecido e outros pacotes são ignorados", async () => {
  const ev = rtdn({ subscriptionNotification: { notificationType: 2, purchaseToken: "tok-1", subscriptionId: SKU_MENSAL } });
  assert.deepEqual(lerRtdn(ev), { tipo: "assinatura", token: "tok-1", sku: SKU_MENSAL });
  assert.equal(lerRtdn(rtdn({ testNotification: { version: "1.0" } })).tipo, "ignorar");
  assert.equal(lerRtdn({ message: { data: Buffer.from(JSON.stringify({ packageName: "outro" })).toString("base64") } }).tipo, "ignorar");
  assert.equal(lerRtdn({}).tipo, "ignorar");
  const gravados = [];
  const deps = {
    consultar: async () => acessoDaAssinatura({ subscriptionState: "SUBSCRIPTION_STATE_ACTIVE", latestOrderId: "GPA.3", lineItems: [{ productId: SKU_MENSAL, expiryTime: "2099-02-12T12:00:00Z" }] }),
    vinculo: async (t) => (t === "tok-1" ? { email: "a@b.com", areaId: 7 } : null),
    gravar: async (v) => { gravados.push(v); },
  };
  const r = await processarRtdn(ev, deps);
  assert.equal(r.atualizado, true); assert.equal(r.expiraEm, "2099-02-12T12:00:00.000Z");
  assert.equal(gravados[0].email, "a@b.com"); assert.equal(gravados[0].acesso.orderId, "GPA.3");
  assert.equal((await processarRtdn(rtdn({ subscriptionNotification: { purchaseToken: "desconhecido", subscriptionId: SKU_MENSAL } }), deps)).atualizado, false);
  // cancelamento/vencimento: status deixa de ser active
  const vencida = { ...deps, consultar: async () => acessoDaAssinatura({ subscriptionState: "SUBSCRIPTION_STATE_EXPIRED", lineItems: [{ productId: SKU_MENSAL, expiryTime: "2026-01-01T00:00:00Z" }] }) };
  assert.equal((await processarRtdn(ev, vencida)).status, "expired");
});

