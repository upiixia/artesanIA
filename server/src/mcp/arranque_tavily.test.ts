// Primer import: ./tavily.js. Mismo ciclo, otro punto de entrada.
import assert from "node:assert/strict";
import { test } from "node:test";
import { crearFuentesTavily } from "./tavily.js";

test("importar_tavily_primero_no_lanza_y_el_cliente_se_usa", async () => {
  const fuentes = crearFuentesTavily({
    apiKey: "tvly-prueba",
    crearCliente: async () => ({
      async llamarHerramienta() {
        return { content: [{ type: "text", text: JSON.stringify({ results: [] }) }] };
      },
      async cerrar() {},
    }),
  });
  const r = await fuentes.buscar({ oficio: "alfarería", tecnica: "quema", localidad: "Oaxaca" });
  assert.deepEqual(r.fuentes, []);
  assert.equal(r.grabada, false);
});
