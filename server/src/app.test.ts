import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { crearApp, type Almacen, type Registro } from "./app.js";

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

test("guardar un registro lo devuelve y aparece en la lista", async () => {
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

test("un texto vacío o demasiado largo se rechaza con 400", async () => {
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

test("sin base de datos la API responde 503 y no se cae", async () => {
  await conServidor(null, async (base) => {
    const r = await fetch(`${base}/api/registros`);
    assert.equal(r.status, 503);
    const salud = await (await fetch(`${base}/api/salud`)).json();
    assert.equal(salud.baseDeDatos, false);
  });
});
