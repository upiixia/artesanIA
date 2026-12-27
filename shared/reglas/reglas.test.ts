import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { citaExiste, cuentas, puntoActual, type EventoPaso } from "./reglas.js";

const RELATO =
  "Primero amaso el barro para sacarle el aire. Luego levanto la jarra en el torno. La dejo secar a la sombra como dos semanas. Después va la primera quema. Ya quemada la meto al esmalte blanco. Cuando seca el esmalte la pinto de azul con pincel. Y al final va la segunda quema, que es la que le saca el brillo.";
const PASOS = ["amasar", "tornear", "secar", "primera-quema", "esmaltar", "pintar", "segunda-quema"];
const dia = (n: number) => new Date(Date.UTC(2026, 11, n));
const ev = (id: number, pasoId: string, tipo: EventoPaso["tipo"], n: number, anulaId?: number): EventoPaso =>
  ({ id, pasoId, tipo, anulaId, ocurrioEn: dia(n) });

test("seis_jarras_pagan_el_lote_cinco_no_y_catorce_dejan_1600", () => {
  const jarras = (n: number) => Array.from({ length: n }, () => 200);
  assert.deepEqual(cuentas(1200, jarras(6)), { sePaga: true, libre: 0 });
  assert.deepEqual(cuentas(1200, jarras(5)), { sePaga: false, libre: -200 });
  assert.deepEqual(cuentas(1200, jarras(14)), { sePaga: true, libre: 1600 });
  assert.deepEqual(cuentas(1200, []), { sePaga: false, libre: -1200 });
});

test("sin_eventos_la_pieza_no_avanza_y_anular_regresa_un_paso", () => {
  assert.deepEqual(puntoActual(PASOS, []), { estado: "por-empezar", indice: -1, desde: null });

  const hastaSecar = [ev(1, "amasar", "empezo", 1), ev(2, "amasar", "termino", 2), ev(3, "tornear", "empezo", 3),
    ev(4, "tornear", "termino", 4), ev(5, "secar", "empezo", 12)];
  assert.deepEqual(puntoActual(PASOS, hastaSecar), { estado: "en-curso", indice: 2, desde: dia(12) });

  // El reloj no avanza nada: el mismo historial da el mismo punto, pase el tiempo que pase.
  assert.deepEqual(puntoActual(PASOS, hastaSecar), puntoActual(PASOS, [...hastaSecar]));

  // La maestra avisa la primera quema por error y lo anula: la pieza regresa a "secar" y el historial se conserva.
  const conError = [...hastaSecar, ev(6, "primera-quema", "empezo", 20)];
  assert.equal(puntoActual(PASOS, conError).indice, 3);
  const anulado = [...conError, ev(7, "primera-quema", "anulado", 21, 6)];
  assert.deepEqual(puntoActual(PASOS, anulado), { estado: "en-curso", indice: 2, desde: dia(12) });
  assert.equal(anulado.length, 7);

  assert.equal(puntoActual(PASOS, [ev(1, "amasar", "termino", 2)]).estado, "en-pausa");
  assert.equal(puntoActual(PASOS, [ev(1, "segunda-quema", "termino", 30)]).estado, "lista");
  assert.throws(() => puntoActual(PASOS, [ev(1, "tejer", "empezo", 1)]), /no es de este proceso/);
});

test("una_cita_que_no_esta_en_el_relato_no_existe", () => {
  const paso = JSON.parse(readFileSync(new URL("../../demo/paso-esmaltar.json", import.meta.url), "utf8"));
  assert.equal(citaExiste(paso.cita, RELATO), true); // sin mayúscula ni punto: es la misma frase
  assert.equal(citaExiste("DESPUÉS VA LA PRIMERA QUEMA", RELATO), true);
  assert.equal(citaExiste("despues va la primera quema", RELATO), true); // sin acento
  assert.equal(citaExiste("la dejo secar al sol", RELATO), false);
  assert.equal(citaExiste("la tercera quema", RELATO), false);
  assert.equal(citaExiste("quem", RELATO), false); // media palabra no cuenta
  assert.equal(citaExiste("", RELATO), false);
  assert.equal(citaExiste("...", RELATO), false);
});
