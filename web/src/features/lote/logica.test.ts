import assert from "node:assert/strict";
import { test } from "node:test";
import { colorDeJarra, debeConsultar, INTERVALO_MS, lugarRecien, leerIdLote, lugaresDelHorno, nombresQueApartaron, plural, resolverIdLote, textoDeLugares, type Cifras } from "./logica.js";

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

test("sin_id_en_la_direccion_usa_el_ultimo_lote", () => {
  assert.equal(resolverIdLote("/lote/7", "3"), 7);
  assert.equal(resolverIdLote("/lote", "3"), 3);
  assert.equal(resolverIdLote("/lote", null), null);
  assert.equal(resolverIdLote("/lote", "abc"), null);
});

test("el_texto_singular_y_plural_cuadra_con_la_cuenta", () => {
  assert.equal(plural(1, "pieza apartada", "piezas apartadas"), "1 pieza apartada");
  assert.equal(plural(0, "pieza apartada", "piezas apartadas"), "0 piezas apartadas");
  assert.equal(plural(5, "pieza apartada", "piezas apartadas"), "5 piezas apartadas");
});

test("los_nombres_muestran_los_ultimos_cuatro", () => {
  assert.equal(nombresQueApartaron([]), "");
  assert.equal(nombresQueApartaron(["Ana", "Beto"]), "Ana, Beto");
  assert.equal(nombresQueApartaron(["A", "B", "C", "D", "E", "F"]), "C, D, E, F y 2 más");
});

test("la_jarra_recien_apartada_es_la_ultima_que_se_lleno", () => {
  assert.equal(lugarRecien(undefined, 3), null);
  assert.equal(lugarRecien(3, 3), null);
  assert.equal(lugarRecien(3, 4), 3);
});
