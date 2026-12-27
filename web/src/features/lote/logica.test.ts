import assert from "node:assert/strict";
import { test } from "node:test";
import { accionDeRespuesta, cabecerasDeSondeo, colorDeApartada, colorDeJarra, debeConsultar, esIdValido, esLoteVista, etiquetaTrasLeer, INTERVALO_MS, lugarRecien, leerIdLote, lugaresDelHorno, nombresQueApartaron, plural, recienVigente, recordadoTras404, resolverIdLote, sigueConsultando, textoDeLugares, ultimosApodos, type Cifras } from "./logica.js";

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

test("la_pieza_azul_usa_su_esmalte_y_no_el_color_de_los_botones", () => {
  assert.match(colorDeApartada("azul"), /^var\(--color-esmalte-azul/);
  assert.equal(colorDeApartada("crudo"), colorDeJarra("crudo"));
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

test("un_id_enorme_no_se_toma_como_lote", () => {
  assert.equal(leerIdLote("/lote/99999999999999999999"), null);
  assert.equal(esIdValido(99999999999999999999), false);
  assert.equal(esIdValido(12), true);
  assert.equal(esIdValido(0), false);
});

test("el_sondeo_trata_304_404_y_200_distinto", () => {
  assert.equal(accionDeRespuesta(304), "ignorar");
  assert.equal(accionDeRespuesta(404), "no-existe");
  assert.equal(accionDeRespuesta(200), "leer");
  assert.equal(accionDeRespuesta(500), "fallar");
  assert.deepEqual(cabecerasDeSondeo('W/"abc"'), { "If-None-Match": 'W/"abc"' });
  assert.deepEqual(cabecerasDeSondeo(null), {});
});

test("un_cuerpo_cortado_no_guarda_la_etiqueta", () => {
  assert.equal(etiquetaTrasLeer('W/"nueva"', true), 'W/"nueva"');
  assert.equal(etiquetaTrasLeer('W/"nueva"', false), null);
});

test("el_404_olvida_el_lote_recordado_solo_si_era_ese", () => {
  assert.equal(recordadoTras404(9, "9"), null);
  assert.equal(recordadoTras404(9, "3"), "3");
  assert.equal(recordadoTras404(9, null), null);
});

test("el_404_deja_de_consultar", () => {
  assert.equal(sigueConsultando("no-existe"), false);
  assert.equal(sigueConsultando("listo"), true);
  assert.equal(sigueConsultando("cargando"), true);
});

test("el_resaltado_solo_queda_en_un_lugar_apartado", () => {
  const lugares = lugaresDelHorno(demo);
  assert.equal(recienVigente(2, lugares), null);
  assert.equal(recienVigente(0, lugares), 0);
  assert.equal(recienVigente(null, lugares), null);
});

test("los_apodos_se_cortan_a_los_ultimos_cuatro", () => {
  assert.deepEqual(ultimosApodos(["A", "B"]), { lista: ["A", "B"], restantes: 0 });
  assert.deepEqual(ultimosApodos(["A", "B", "C", "D", "E"]), { lista: ["B", "C", "D", "E"], restantes: 1 });
});

test("solo_un_cuerpo_con_forma_de_lote_es_valido", () => {
  const bueno = { taller: { ficticio: true }, pieza: { nombre: "J", color: "azul" },
    lugares: demo, ocupados: [{ turno: 1, apodo: "A" }] };
  assert.equal(esLoteVista(bueno), true);
  assert.equal(esLoteVista({ ...bueno, lugares: { total: 40 } }), false);
  assert.equal(esLoteVista({ ...bueno, ocupados: "no" }), false);
  assert.equal(esLoteVista(null), false);
});

import { CLAVE_ESPACIO_PIEZA, elegirLote, leerSinFallar, loteDeLaDemo, textoDelPaso } from "./logica.js";

const demoGuardada = JSON.stringify({ piezaId: 5, loteId: 9 });

test("sin_id_en_la_direccion_abre_el_lote_de_la_demo_del_navegador", () => {
  assert.deepEqual(elegirLote("/lote", null, demoGuardada), { id: 9, origen: "demo" });
});

test("el_ultimo_recordado_en_la_pestana_gana_a_la_demo", () => {
  assert.deepEqual(elegirLote("/lote", "3", demoGuardada), { id: 3, origen: "ultimo" });
});

test("la_direccion_gana_a_lo_recordado_y_a_la_demo", () => {
  assert.deepEqual(elegirLote("/lote/12", "3", demoGuardada), { id: 12, origen: "direccion" });
});

test("sin_ninguna_via_no_hay_lote", () => {
  assert.equal(elegirLote("/lote", null, null), null);
});

test("la_demo_corrupta_o_con_ids_no_validos_no_da_lote", () => {
  const malos = ["{no es json", "null", "[]", '""', '{"piezaId":5}', '{"loteId":"9"}', '{"loteId":0}', '{"loteId":-2}', '{"loteId":1.5}', '{"loteId":99999999999999999999}'];
  for (const crudo of malos) assert.equal(loteDeLaDemo(crudo), null, crudo);
  assert.equal(loteDeLaDemo(null), null);
});

test("la_demo_valida_da_su_lote", () => {
  assert.equal(loteDeLaDemo(demoGuardada), 9);
});

test("un_almacen_bloqueado_no_rompe_la_lectura", () => {
  assert.equal(leerSinFallar(() => { throw new Error("bloqueado"); }), null);
  assert.equal(leerSinFallar(() => "dato"), "dato");
});

test("la_llave_de_la_demo_es_la_misma_que_la_de_la_pieza", () => {
  assert.equal(CLAVE_ESPACIO_PIEZA, "artesania.pieza.espacio");
});

test("el_texto_del_paso_dice_en_que_va_el_taller", () => {
  assert.equal(textoDelPaso({ estado: "en-curso", numero: 3, total: 7, titulo: "Secando a la sombra" }), "Paso 3 de 7 · Secando a la sombra");
  assert.equal(textoDelPaso({ estado: "en-curso", numero: 3, total: 7, titulo: null }), "Paso 3 de 7 · Un paso que el taller prefiere guardar");
  assert.equal(textoDelPaso({ estado: "en-pausa", numero: 2, total: 7, titulo: "Esmaltar" }), "Terminó el paso 2 de 7 · Esmaltar");
  assert.equal(textoDelPaso({ estado: "por-empezar", numero: 0, total: 7, titulo: null }), "Todavía no empieza. El taller avisará el primer paso.");
  assert.equal(textoDelPaso({ estado: "lista", numero: 7, total: 7, titulo: "Barnizar" }), "Todos los pasos están terminados: la pieza está lista.");
});
