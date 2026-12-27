import assert from "node:assert/strict";
import { test } from "node:test";
import { interpretarRespuesta } from "./consulta.js";

test("con_304_no_hay_cambios", () => {
  assert.deepEqual(interpretarRespuesta(304, undefined, 'W/"a"'), { tipo: "sin-cambios" });
});

test("con_200_entrega_los_datos_y_su_etag", () => {
  const cuerpo = { apodo: "Lupita", piezas: [], avisos: [] };
  assert.deepEqual(interpretarRespuesta(200, cuerpo, 'W/"b"'), { tipo: "datos", datos: cuerpo, etag: 'W/"b"' });
});

test("con_404_la_pieza_no_existe_y_se_dice_el_mensaje_de_la_api", () => {
  const cuerpo = { error: { codigo: "pieza-no-encontrada", mensaje: "No encontramos una pieza con ese enlace." } };
  assert.deepEqual(interpretarRespuesta(404, cuerpo, null), { tipo: "no-encontrada", mensaje: "No encontramos una pieza con ese enlace." });
});

test("un_error_o_una_respuesta_rota_es_fallo_transitorio", () => {
  assert.deepEqual(interpretarRespuesta(500, { error: {} }, null), { tipo: "fallo" });
  assert.deepEqual(interpretarRespuesta(200, { sin: "piezas" }, null), { tipo: "fallo" });
});
