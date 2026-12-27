import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { crearApp, esArchivoDeRuta, type Almacen, type Registro } from "./app.js";

// Fake en memoria: mismo contrato que el almacén de MySQL.
function almacenFake(): Almacen {
  const filas: Registro[] = [];
  return {
    async guardar(texto) {
      const fila = { id: filas.length + 1, texto, creadoEn: new Date().toISOString() };
      filas.unshift(fila);
      return fila;
    },
    async listar() {
      return filas;
    },
  };
}

async function conServidor(almacen: Almacen | null, usar: (base: string) => Promise<void>) {
  const servidor = crearApp({ almacen, dirWeb: null }).listen(0);
  try {
    await usar(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}`);
  } finally {
    servidor.close();
  }
}

test("guardar_un_registro_lo_devuelve_y_aparece_en_la_lista", async () => {
  await conServidor(almacenFake(), async (base) => {
    const creado = await fetch(`${base}/api/registros`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ texto: "hola" }),
    });
    assert.equal(creado.status, 201);
    assert.equal((await creado.json()).texto, "hola");

    const lista = await (await fetch(`${base}/api/registros`)).json();
    assert.equal(lista.length, 1);
    assert.equal(lista[0].texto, "hola");
  });
});

test("un_texto_vacio_o_demasiado_largo_se_rechaza_con_400", async () => {
  await conServidor(almacenFake(), async (base) => {
    for (const texto of ["", "   ", "x".repeat(201), 7]) {
      const r = await fetch(`${base}/api/registros`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texto }),
      });
      assert.equal(r.status, 400);
    }
  });
});

test("sin_base_de_datos_la_api_responde_503_y_no_se_cae", async () => {
  await conServidor(null, async (base) => {
    const r = await fetch(`${base}/api/registros`);
    assert.equal(r.status, 503);
    const salud = await (await fetch(`${base}/api/salud`)).json();
    assert.equal(salud.baseDeDatos, false);
  });
});

test("un_cuerpo_de_mas_de_100_kb_responde_413", async () => {
  await conServidor(almacenFake(), async (base) => {
    const r = await fetch(`${base}/api/registros`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ texto: "x".repeat(150_000) }),
    });
    assert.equal(r.status, 413);
    assert.equal((await r.json()).error.codigo, "cuerpo-demasiado-grande");
  });
});

test("el_cargador_de_rutas_no_monta_pruebas", () => {
  assert.equal(esArchivoDeRuta("lotes.js"), true);
  for (const nombre of ["vivo.test.js", "vivo.int.js", "apartados.int.test.js", "lotes.d.ts", "lotes.js.map", "notas.md"])
    assert.equal(esArchivoDeRuta(nombre), false, nombre);
});
