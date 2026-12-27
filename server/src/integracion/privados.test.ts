import assert from "node:assert/strict";
import { test } from "node:test";
import { camposDe, dondeSale } from "./privados.js";

test("un_dato_privado_se_encuentra_aunque_cambie_de_nombre", () => {
  const respuesta = { pieza: { precio: 350, ganancia: 43219 }, notas: [{ texto: "le quedan 43219 pesos" }, null, true], abierto: false };
  assert.deepEqual(dondeSale(respuesta, [43219]), ["pieza.ganancia", "notas.0.texto"]);
  // Como texto o con el signo cambiado sigue siendo el mismo dato.
  assert.deepEqual(dondeSale({ a: "43219", b: -43219 }, [43219]), ["a", "b"]);
  assert.deepEqual(dondeSale({ clave: "abc123" }, ["abc123"]), ["clave"]);
});

test("un_numero_que_solo_se_parece_no_cuenta", () => {
  assert.deepEqual(dondeSale({ a: 432190, b: "1432190", c: 4321 }, [43219]), []);
  assert.deepEqual(dondeSale(null, [43219]), []);
});

test("un_numero_privado_con_separadores_o_decimales_tambien_se_encuentra", () => {
  const como = { coma: "le quedan 43,219 pesos", espacio: "43 219", fino: "43\u202f219", centavos: "$43,219.00", punto: "43.219" };
  assert.deepEqual(dondeSale(como, [43219]), Object.keys(como));
  assert.deepEqual(dondeSale({ a: "1,234,567" }, [1234567]), ["a"]);
  // Dos datos seguidos, una fecha o un número más grande no son ese dato.
  assert.deepEqual(dondeSale({ a: "43, 219", b: "43,2190", c: "143,219", d: "2026-12-12T16:00:00.219Z" }, [43219]), []);
});

test("los_campos_de_una_respuesta_se_listan_una_vez_cada_uno", () => {
  const respuesta = { taller: { id: 1 }, piezas: [{ id: 1 }, { id: 2, costo: 3 }], vacia: [], nada: null };
  assert.deepEqual(camposDe(respuesta), ["nada", "piezas[].costo", "piezas[].id", "taller.id", "vacia"]);
});
