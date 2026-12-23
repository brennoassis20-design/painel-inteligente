// Avatar 3D (22/12): camadas existem para toda combinação, avatar antigo migra sem perder a roupa comprada, pintura troca o chroma.
// node --test --experimental-strip-types tests/chama-acesa-avatar3d.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { BARBAS3, CABELOS3, camadas, compor, CORES_CABELO3, migrarAvatar, normalizarAvatar3, PADRAO3, PELES3, pintar, ROSTOS3, serializarAvatar3 } from "../lib/chama-acesa/avatar3d.ts";
import { ROUPAS } from "../lib/chama-acesa/avatar.ts";
import { aplicarAcao, estadoVazio } from "../lib/chama-acesa/regras.ts";

const PUB = new URL("../public", import.meta.url).pathname;

test("avatar 3D: toda peça de cada sexo tem a sua camada no /public", () => {
  for (const sexo of ["m", "f"]) {
    const base = PADRAO3[sexo];
    const roupas = Object.entries(ROUPAS).filter(([, r]) => !r.sexo || r.sexo === sexo).map(([k]) => k);
    const casos = [
      ...roupas.map((roupa) => ({ ...base, roupa })),
      ...Object.keys(ROSTOS3[sexo]).map((rosto) => ({ ...base, rosto })),
      ...Object.keys(CABELOS3[sexo]).map((cabelo) => ({ ...base, cabelo })),
      ...(sexo === "m" ? Object.keys(BARBAS3).map((barba) => ({ ...base, barba })) : []),
    ];
    for (const a of casos) for (const p of camadas(a)) assert.ok(existsSync(PUB + p), `falta ${p}`);
  }
});

test("avatar 3D: avatar antigo migra mantendo a roupa (compras valem igual)", () => {
  const a = migrarAvatar({ sexo: "f", roupa: "tecela", pele: "escura", cabelo: "tranca", corCabelo: "ruivo", idade: "idoso" });
  assert.deepEqual([a.v, a.sexo, a.roupa, a.pele, a.cabelo, a.corCabelo, a.rosto, a.barba], [3, "f", "tecela", "escura", "tranca", "ruivo", "idosa", "nenhuma"]);
  const m = migrarAvatar({ sexo: "m", roupa: "semCostura", barba: "fechada", cabelo: "careca" });
  assert.deepEqual([m.roupa, m.barba, m.cabelo], ["semCostura", "cheia", "careca"]);
  // roupa do outro sexo ou inventada volta para a grátis
  assert.equal(migrarAvatar({ sexo: "m", roupa: "maria" }).roupa, "linho");
  // serializado (texto) volta igual
  const s = serializarAvatar3(m);
  assert.equal(s.v, "3");
  assert.deepEqual(normalizarAvatar3(s), m);
  // peça inválida no formato novo volta ao padrão
  assert.equal(normalizarAvatar3({ ...s, cabelo: "xyz", pele: "azul" }).cabelo, PADRAO3.m.cabelo);
  assert.equal(normalizarAvatar3({ ...s, sexo: "f", barba: "cheia" }).barba, "nenhuma");
});

test("avatar 3D: salvar grava no formato novo e respeita a loja", () => {
  const e = { ...estadoVazio(), talentos: 0 };
  const r = aplicarAcao(e, { tipo: "salvarAvatar", avatar: { v: "3", sexo: "m", roupa: "linho", cabelo: "crespo", barba: "longa", rosto: "idoso", pele: "retinta", corCabelo: "branco" } }, "2026-12-22");
  assert.equal(r.erro, undefined);
  assert.equal(r.estado.extras.avatar.v, "3");
  assert.equal(r.estado.extras.avatar.barba, "longa");
  assert.match(aplicarAcao(e, { tipo: "salvarAvatar", avatar: { v: "3", sexo: "m", roupa: "sacerdote" } }, "2026-12-22").erro, /Compre antes/);
});

test("avatar 3D: pinta o verde de pele e o magenta/ciano de cabelo; roupa não muda de cor", () => {
  const px = () => new Uint8Array([40, 180, 30, 255, 255, 0, 255, 255, 0, 255, 255, 255, 120, 40, 160, 255]);
  const corpo = pintar(px(), PELES3.retinta.cor, CORES_CABELO3.loiro.cor, false);
  assert.ok(corpo[1] < 120 && corpo[0] > corpo[2], "pele pintada");
  assert.deepEqual([...corpo.slice(12, 16)], [120, 40, 160, 255]); // roxo da roupa fica
  const cab = pintar(px(), PELES3.clara.cor, CORES_CABELO3.loiro.cor, true);
  for (const i of [4, 8]) assert.ok(cab[i] > cab[i + 2] && cab[i + 1] > cab[i + 2], "cabelo loiro");
  const empilhado = compor([new Uint8Array([0, 0, 0, 255]), new Uint8Array([40, 180, 30, 0])], "#ffffff", "#000000");
  assert.deepEqual([...empilhado], [0, 0, 0, 255]); // camada transparente não cobre
});
