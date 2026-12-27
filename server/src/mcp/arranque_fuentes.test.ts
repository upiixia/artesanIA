// Primer import: ./fuentes.js. Con el ciclo fuentes <-> cache esto lanzaba ReferenceError.
import assert from "node:assert/strict";
import { test } from "node:test";
import { crearFuentes } from "./fuentes.js";

test("importar_fuentes_primero_no_lanza_y_el_fake_responde", async () => {
  const r = await crearFuentes({}).buscar({ oficio: "alfarería", tecnica: "quema", localidad: "Oaxaca" });
  assert.equal(r.grabada, true);
  assert.equal(r.fuentes.length, 1);
});
