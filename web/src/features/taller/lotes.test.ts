import assert from "node:assert/strict";
import { test } from "node:test";
import { consultaDeLotes, decidirLotes, lotesDeTexto, lotesGuardados, loteDeLaDemo, textoDeLotesAbiertos } from "./lotes.js";

test("la_direccion_gana_a_lo_guardado_y_a_la_demo", () => {
  const d = decidirLotes({
    direccion: "5,6",
    sesion: JSON.stringify([9]),
    demo: JSON.stringify({ piezaId: 2, loteId: 3 }),
  });
  assert.deepEqual(d, { ids: [5, 6], origen: "direccion" });
});

test("sin_direccion_abre_lo_de_esta_pestana_y_luego_la_demo", () => {
  const conSesion = decidirLotes({
    direccion: null,
    sesion: JSON.stringify([9]),
    demo: JSON.stringify({ piezaId: 2, loteId: 3 }),
  });
  assert.deepEqual(conSesion, { ids: [9], origen: "sesion" });

  const soloDemo = decidirLotes({ direccion: null, sesion: "no es json", demo: JSON.stringify({ piezaId: 2, loteId: 3 }) });
  assert.deepEqual(soloDemo, { ids: [3], origen: "demo" });
});

test("la_demo_solo_cuenta_con_piezaId_y_loteId_enteros_positivos", () => {
  assert.deepEqual(loteDeLaDemo(null), []);
  assert.deepEqual(loteDeLaDemo("{corrupto"), []);
  assert.deepEqual(loteDeLaDemo("null"), []);
  assert.deepEqual(loteDeLaDemo(JSON.stringify({ piezaId: 2 })), []);
  assert.deepEqual(loteDeLaDemo(JSON.stringify({ piezaId: 2, loteId: "3" })), []);
  assert.deepEqual(loteDeLaDemo(JSON.stringify({ piezaId: 0, loteId: 3 })), []);
  assert.deepEqual(loteDeLaDemo(JSON.stringify({ piezaId: -2, loteId: 3 })), []);
  assert.deepEqual(loteDeLaDemo(JSON.stringify({ piezaId: 2, loteId: 1.5 })), []);
  assert.deepEqual(loteDeLaDemo(JSON.stringify({ piezaId: 2, loteId: Number.MAX_SAFE_INTEGER + 2 })), []);
  assert.deepEqual(loteDeLaDemo(JSON.stringify({ piezaId: 2, loteId: 3 })), [3]);
});

test("lo_guardado_de_la_pestana_tolera_basura", () => {
  assert.deepEqual(lotesGuardados(null), []);
  assert.deepEqual(lotesGuardados("[1,"), []);
  assert.deepEqual(lotesGuardados(JSON.stringify({ a: 1 })), []);
  assert.deepEqual(lotesGuardados(JSON.stringify([1, "x", -4, 2.5, 7])), [1, 7]);
  assert.equal(textoDeLotesAbiertos([4, 8]), JSON.stringify([4, 8]));
});

test("sin_lote_por_ninguna_via_no_hay_ids", () => {
  assert.deepEqual(decidirLotes({ direccion: null, sesion: null, demo: null }), { ids: [], origen: "ninguno" });
  assert.deepEqual(decidirLotes({ direccion: "abc,-1", sesion: "[]", demo: "{}" }), { ids: [], origen: "ninguno" });
});

test("la_direccion_solo_acepta_ids_enteros_seguros_positivos", () => {
  assert.deepEqual(lotesDeTexto("1,abc,-2,0,3.5,1e3,4"), [1, 4]);
  assert.deepEqual(lotesDeTexto(" 7 , 8 "), [7, 8]);
  assert.deepEqual(lotesDeTexto(""), []);
  assert.deepEqual(lotesDeTexto(null), []);
});

test("la_consulta_reescrita_lleva_los_ids_de_lote", () => {
  assert.equal(consultaDeLotes([3]), "?lotes=3");
  assert.equal(consultaDeLotes([1, 2]), "?lotes=1,2");
});
