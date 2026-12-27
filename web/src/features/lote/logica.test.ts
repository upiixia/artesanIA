import assert from "node:assert/strict";
import { test } from "node:test";
import { colorDeJarra, debeConsultar, INTERVALO_MS, leerIdLote, lugaresDelHorno, textoDeLugares, type Cifras } from "./logica.js";

// Cifras de la demo: 40 lugares, 8 guardados (5 para el puesto y 3 por rotura), 32 para apartar, 2 apartados, 30 libres.
const demo: Cifras = { total: 40, guardados: 8, paraApartar: 32, apartados: 2, disponibles: 30 };

test("el_horno_muestra_apartados_guardados_y_libres", () => {
  const lugares = lugaresDelHorno(demo);
  assert.equal(lugares.length, 40);
  assert.equal(lugares.filter((l) => l === "apartado").length, 2);
  assert.equal(lugares.filter((l) => l === "libre").length, 30);
  assert.equal(lugares.filter((l) => l === "guardado").length, 8);
  assert.deepEqual(lugares.slice(0, 3), ["apartado", "apartado", "libre"]);
  assert.equal(lugares[39], "guardado");
});

test("un_apartado_nuevo_ocupa_el_siguiente_lugar", () => {
  const antes = lugaresDelHorno(demo);
  const despues = lugaresDelHorno({ ...demo, apartados: 3, disponibles: 29 });
  assert.equal(antes[2], "libre");
  assert.equal(despues[2], "apartado");
  assert.deepEqual(despues.filter((_, i) => i !== 2), antes.filter((_, i) => i !== 2));
});

test("con_el_lote_lleno_no_quedan_libres", () => {
  const lleno = lugaresDelHorno({ total: 40, guardados: 8, paraApartar: 32, apartados: 32, disponibles: 0 });
  assert.equal(lleno.filter((l) => l === "libre").length, 0);
  assert.equal(lleno.filter((l) => l === "apartado").length, 32);
  assert.equal(lleno.filter((l) => l === "guardado").length, 8);
});

test("el_texto_de_los_lugares_usa_las_cifras_de_la_api", () => {
  assert.equal(textoDeLugares(demo), "Quedan 30 de 32 lugares. 2 piezas apartadas.");
  assert.equal(textoDeLugares({ ...demo, apartados: 32, disponibles: 0 }), "Ya no quedan lugares. 32 piezas apartadas en esta quema.");
});

test("solo_se_consulta_con_la_pestana_visible", () => {
  assert.equal(debeConsultar(true), true);
  assert.equal(debeConsultar(false), false);
  assert.equal(INTERVALO_MS, 3000);
});

test("el_numero_de_lote_sale_de_la_direccion", () => {
  assert.equal(leerIdLote("/lote/12"), 12);
  assert.equal(leerIdLote("/lote/12/"), 12);
  assert.equal(leerIdLote("/lote"), null);
  assert.equal(leerIdLote("/lote/abc"), null);
  assert.equal(leerIdLote("/lote/0"), null);
});

test("la_jarra_azul_sale_en_cobalto_y_lo_demas_en_barro", () => {
  assert.equal(colorDeJarra("azul"), "var(--color-accent)");
  assert.equal(colorDeJarra("crudo"), "var(--color-clay)");
});
