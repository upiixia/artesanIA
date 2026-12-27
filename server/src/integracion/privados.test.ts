import assert from "node:assert/strict";
import { test } from "node:test";
import { dondeSale } from "./privados.js";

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
