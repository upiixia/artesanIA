import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { format } from "node:util";
import { crearApp, esArchivoDeRuta, type Almacen, type Registro } from "./app.js";
import { crearPool } from "./db/conexion.js";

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

test("un_error_de_la_base_no_deja_claves_en_el_registro", async (t) => {
  const lineas: string[] = [];
  t.mock.method(console, "error", (...partes: unknown[]) => void lineas.push(format(...partes)));
  const clave = "c1a5e".padEnd(32, "0");
  const fallar = async () => {
    throw Object.assign(new Error(`Duplicate entry '${clave}' for key 'clientes_clave_privada'`), {
      code: "ER_DUP_ENTRY", errno: 1062, sqlState: "23000",
      sql: `INSERT INTO clientes (clave_privada) VALUES ('${clave}')`, sqlMessage: `Duplicate entry '${clave}'`,
    });
  };
  await conServidor({ guardar: fallar, listar: fallar }, async (base) => {
    assert.equal((await fetch(`${base}/api/registros`)).status, 500);
  });
  const registro = lineas.join("\n");
  assert.ok(!registro.includes(clave), registro);
  // Lo que sirve para encontrar la falla sí queda: qué fue y dónde.
  assert.match(registro, /ER_DUP_ENTRY/);
  assert.match(registro, /app\.test\.ts/);
});

test("un_error_nuestro_conserva_su_mensaje_en_el_registro", async (t) => {
  const lineas: string[] = [];
  t.mock.method(console, "error", (...partes: unknown[]) => void lineas.push(format(...partes)));
  const fallar = async () => { throw new Error("la copia quedó sin taller"); };
  await conServidor({ guardar: fallar, listar: fallar }, async (base) => void (await fetch(`${base}/api/registros`)));
  assert.match(lineas.join("\n"), /la copia quedó sin taller/);
});

test("cada_conexion_trabaja_en_hora_utc", async () => {
  const pool = crearPool("mysql://nadie@127.0.0.1:1/x")!;
  const consultas: string[] = [];
  // Lo que hace el pool al abrir una conexión, sin abrirla.
  (pool.pool as unknown as { emit(e: string, c: unknown): void }).emit("connection", { query: (sql: string) => void consultas.push(sql) });
  await pool.end();
  assert.deepEqual(consultas, ["SET time_zone = '+00:00'"]);
});

test("la_pagina_se_compila_en_produccion_aunque_el_entorno_diga_desarrollo", async () => {
  const antes = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "development";
    const { default: config } = await import("../../web/vite.config.js");
    const leer = async (command: "build" | "serve") =>
      typeof config === "function" ? await config({ command, mode: "development" }) : await config;
    // El servidor de desarrollo no recibe el cambio de rutas: ahí deja la página en blanco.
    assert.equal((await leer("serve")).define, undefined);
    assert.equal(process.env.NODE_ENV, "development");
    assert.ok((await leer("build")).define?.["window.location.pathname"]);
    assert.equal(process.env.NODE_ENV, "production");
  } finally {
    if (antes === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = antes;
  }
});
