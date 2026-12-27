import assert from "node:assert/strict";
import { test } from "node:test";
import { crearFuentes } from "./fuentes.js";

const entrada = { oficio: "cerámica", tecnica: "esmaltado", localidad: "Dolores Hidalgo" };

/** Con llave puesta. Si alguien intenta conectarse, la prueba lo cuenta. */
async function buscarCon(DEMO_MODE: string | undefined) {
  let conexiones = 0;
  const crearCliente = async (): Promise<never> => {
    conexiones++;
    throw new Error("sin red en las pruebas");
  };
  const fuentes = crearFuentes({ TAVILY_API_KEY: "llave-de-prueba", DEMO_MODE }, { crearCliente });
  const grabada = await fuentes.buscar(entrada).then((r) => r.grabada, () => false);
  return { conexiones, grabada };
}

test("demo_mode_con_espacios_tampoco_usa_la_red", async () => {
  // Un panel de variables puede guardar un espacio de más. La IA ya lo ignora; las fuentes deben hacer lo mismo.
  for (const valor of ["1", "1 ", " 1", "1\n"])
    assert.deepEqual(await buscarCon(valor), { conexiones: 0, grabada: true }, JSON.stringify(valor));
});

test("sin_demo_mode_las_fuentes_si_se_buscan", async () => {
  for (const valor of [undefined, "", "0"]) {
    const { conexiones, grabada } = await buscarCon(valor);
    assert.ok(conexiones > 0, String(valor));
    assert.equal(grabada, false, String(valor));
  }
});
