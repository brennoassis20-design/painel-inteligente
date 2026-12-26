// Avatar 3D (22/12): camadas existem para toda combinação, avatar antigo migra sem perder a roupa comprada, pintura troca o chroma.
// node --test --experimental-strip-types tests/chama-acesa-avatar3d.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import sharp from "sharp";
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
    for (const a of casos) for (const p of camadas(a)) assert.ok(existsSync(PUB + p.split("?")[0]), `falta ${p}`);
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
  const empilhado = compor([new Uint8Array([0, 0, 0, 255]), new Uint8Array([40, 180, 30, 0])], PADRAO3.m);
  assert.deepEqual([...empilhado], [0, 0, 0, 255]); // camada transparente não cobre
});

// 26/12: o Manto de viajante masculino foi ao ar com dois bonecos pequenos na mesma imagem.
test("avatar 3D: toda roupa tem um boneco só, no tamanho e na posição das outras", async () => {
  for (const sexo of ["m", "f"]) for (const roupa of Object.keys(ROUPAS).filter((k) => !ROUPAS[k].sexo || ROUPAS[k].sexo === sexo)) {
    const { data } = await sharp(`${PUB}/chama-acesa/avatar/${sexo}/roupa-${roupa}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const cheia = (y) => { let n = 0; for (let x = 0; x < 512; x++) if (data[(y * 512 + x) * 4 + 3] > 128) n++; return n; };
    const linhas = Array.from({ length: 768 }, (_, y) => y).filter((y) => cheia(y) > 0);
    assert.ok(linhas[0] < 15 && linhas.at(-1) > 720, `${sexo}/${roupa}: altura ${linhas[0]} a ${linhas.at(-1)}`);
    assert.ok(data[(60 * 512 + 255) * 4 + 3] > 200, `${sexo}/${roupa}: cabeça fora do centro`);
  }
});

import { comporPartes, empilhar as empilhar3 } from "../lib/chama-acesa/avatar3d.ts";
test("corpo e cabeça separados: juntos dão o mesmo personagem", () => {
  for (const cabelo of ["cacheado", "liso", "careca"]) {
    const a = { ...PADRAO3.m, cabelo };
    const n = camadas(a).length;
    const ls = () => Array.from({ length: n }, (_, i) => Uint8ClampedArray.from([40 * i, 200 - 20 * i, 60, i === 0 ? 255 : 90 * (i % 3), 200, 40, 200, 255 - 50 * i]));
    const { corpo, cabeca } = comporPartes(ls(), a);
    const junto = empilhar3(corpo, cabeca), inteiro = compor(ls(), a);
    junto.forEach((v, i) => assert.ok(Math.abs(v - inteiro[i]) <= 3, `${cabelo} ${i}: ${v} ${inteiro[i]}`));
  }
});
