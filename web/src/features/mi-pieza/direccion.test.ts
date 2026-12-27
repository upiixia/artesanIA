import assert from "node:assert/strict";
import { test } from "node:test";
import { resolverDireccion } from "./direccion.js";

const CLAVE = "58f1c5137b132b5b88001f2dcd67d875";

test("con_clave_en_la_direccion_se_usa_esa_y_no_se_reescribe", () => {
  assert.deepEqual(resolverDireccion(`/mi-pieza/${CLAVE}`, "otraclave0000000000"), { clave: CLAVE, reescribir: false });
});

test("sin_clave_en_la_direccion_se_recupera_la_guardada_y_se_reescribe", () => {
  assert.deepEqual(resolverDireccion("/mi-pieza", CLAVE), { clave: CLAVE, reescribir: true });
  assert.deepEqual(resolverDireccion("/mi-pieza/", CLAVE), { clave: CLAVE, reescribir: true });
});

test("sin_clave_ni_guardada_no_hay_pieza_que_mostrar", () => {
  assert.deepEqual(resolverDireccion("/mi-pieza", null), { clave: null, reescribir: false });
  assert.deepEqual(resolverDireccion("/mi-pieza", "no es una clave"), { clave: null, reescribir: false });
});

test("la_raiz_y_otras_pantallas_no_usan_la_clave_guardada", () => {
  assert.deepEqual(resolverDireccion("/", CLAVE), { clave: null, reescribir: false });
  assert.deepEqual(resolverDireccion("/lote", CLAVE), { clave: null, reescribir: false });
});

test("una_clave_invalida_en_la_direccion_se_entrega_para_que_la_pantalla_diga_que_no_se_encontro", () => {
  assert.deepEqual(resolverDireccion("/mi-pieza/abc", CLAVE), { clave: "abc", reescribir: false });
});
