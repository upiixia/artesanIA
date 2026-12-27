import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLAVE_PIEZA,
  decidirDemoGuardada,
  demoDesdeRespuesta,
  enlacesDemo,
  espacioParaPieza,
  leerDemo,
  type Demo,
  type RespuestaEspacio,
} from "./logica.ts";

const respuesta = (): RespuestaEspacio => ({
  espacio: { clave: "a".repeat(32), venceEn: "2026-12-29T10:00:00.000Z" },
  taller: { id: 7, nombre: "Taller Barro Vivo", claveMaestro: "clave-maestro-demo" },
  piezas: [
    { id: 11, nombre: "Jarra azul" },
    { id: 12, nombre: "Plato" },
  ],
  lotes: [
    { id: 21, piezaId: 12 },
    { id: 22, piezaId: 11 },
  ],
  clientes: [
    { apodo: "Lupita", clave: "b".repeat(32) },
    { apodo: "Beto", clave: "c".repeat(32) },
  ],
});

const demo = (): Demo => demoDesdeRespuesta(respuesta())!;

test("la demo toma la primera pieza, su lote y el primer cliente (Lupita)", () => {
  const d = demo();
  assert.equal(d.piezaId, 11);
  assert.equal(d.loteId, 22, "el lote es el de la pieza 11, no el de otra");
  assert.equal(d.apodo, "Lupita");
  assert.equal(d.clienteClave, "b".repeat(32));
  assert.equal(d.claveTaller, "clave-maestro-demo");
  assert.equal(d.tallerNombre, "Taller Barro Vivo");
});

test("sin lote para la pieza, o sin clientes, la demo es nula", () => {
  const sinLote = respuesta();
  sinLote.lotes = [{ id: 21, piezaId: 12 }];
  assert.equal(demoDesdeRespuesta(sinLote), null);

  const sinClientes = respuesta();
  sinClientes.clientes = [];
  assert.equal(demoDesdeRespuesta(sinClientes), null);

  const sinPiezas = respuesta();
  sinPiezas.piezas = [];
  assert.equal(demoDesdeRespuesta(sinPiezas), null);
});

test("los enlaces salen de la respuesta con el formato de cada pantalla", () => {
  const e = enlacesDemo(demo());
  assert.equal(e.pieza, "/pieza");
  assert.equal(e.taller, "/taller?lotes=22");
  assert.equal(e.lote, "/lote/22");
  assert.equal(e.miPieza, `/mi-pieza/${"b".repeat(32)}`);
});

test("la pieza guarda {piezaId, loteId} bajo la misma llave que La pieza", () => {
  assert.equal(CLAVE_PIEZA, "artesania.pieza.espacio");
  assert.deepEqual(JSON.parse(espacioParaPieza(demo())), { piezaId: 11, loteId: 22 });
});

test("leerDemo ida y vuelta, y rechaza texto roto o campos que faltan", () => {
  const d = demo();
  assert.deepEqual(leerDemo(JSON.stringify(d)), d);
  assert.equal(leerDemo(null), null);
  assert.equal(leerDemo("{no es json"), null);
  assert.equal(leerDemo(JSON.stringify({ piezaId: 11 })), null);
  assert.equal(leerDemo(JSON.stringify({ ...d, loteId: 0 })), null);
  assert.equal(leerDemo(JSON.stringify({ ...d, claveTaller: "" })), null);
});

test("una demo guardada solo se reutiliza si el servidor todavía la tiene", () => {
  const d = demo();
  assert.deepEqual(decidirDemoGuardada(d, true), d);
  assert.equal(decidirDemoGuardada(d, false), null, "si ya no existe, se crea otra");
  assert.equal(decidirDemoGuardada(null, true), null);
});
