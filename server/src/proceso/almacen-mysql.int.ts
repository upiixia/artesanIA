// Prueba de integración contra MySQL 8 real. Solo corre con DATABASE_URL: sin ella se omite.
// No crea ni borra bases: usa la que le des en DATABASE_URL y deja solo sus propias filas.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import type { ResultSetHeader } from "mysql2/promise";
import { crearPool } from "../db/conexion.js";
import { migrar } from "../db/migrar.js";
import { sembrarBiblioteca } from "../db/sembrar-biblioteca.js";
import { crearMotorGrabado } from "../ia/fakes.js";
import { crearIa } from "../ia/proveedor.js";
import { almacenProcesosMysql, bibliotecaMysql } from "./almacen-mysql.js";
import { ErrorProceso } from "./errores.js";
import { aprobarProceso, crearProceso, editarPaso, generarProceso, leerProceso, type Dependencias } from "./servicio.js";

const relato = readFileSync(new URL("../../../demo/relato-jarra.txt", import.meta.url), "utf8").trim();
const url = process.env.DATABASE_URL;

test("el_almacen_de_mysql_guarda_versiones_pasos_y_aprobacion", { skip: !url && "sin DATABASE_URL" }, async () => {
  const pool = crearPool(url)!;
  try {
    await migrar(pool);
    const conexion = await pool.getConnection();
    try {
      await sembrarBiblioteca(conexion);
    } finally {
      conexion.release();
    }

    // Una pieza de prueba dentro de un espacio propio: al final se borra todo con el espacio (ON DELETE CASCADE).
    const [esp] = await pool.query<ResultSetHeader>(
      "INSERT INTO espacios (clave, tipo) VALUES (?, 'visita')", [randomBytes(16).toString("hex")],
    );
    const espacioId = esp.insertId;
    try {
      const [tal] = await pool.query<ResultSetHeader>("INSERT INTO talleres (espacio_id, nombre, oficio, localidad, clave_maestro) VALUES (?, 'Prueba', 'Alfarería', 'Prueba', ?)", [espacioId, randomBytes(16).toString("hex")]);
      const [pza] = await pool.query<ResultSetHeader>("INSERT INTO piezas (taller_id, nombre, color, precio, libre_por_pieza, altura_cm) VALUES (?, 'Jarra de prueba', 'azul', 350, 200, 24)", [tal.insertId]);
      const piezaId = pza.insertId;

      const deps: Dependencias = {
        almacen: almacenProcesosMysql(pool),
        biblioteca: bibliotecaMysql(pool),
        ia: crearIa({ motor: crearMotorGrabado() }),
      };
      const biblio = await deps.biblioteca.aprobados(piezaId);
      assert.ok(biblio.length >= 16, "la biblioteca base está sembrada");
      assert.equal(biblio.find((b) => b.slug === "taller-interior")?.tipo, "fondo");

      const primero = await crearProceso(deps, { piezaId, relato });
      const segundo = await crearProceso(deps, { piezaId, relato });
      assert.deepEqual([primero.version, segundo.version], [1, 2], "la versión sube por pieza");
      assert.equal(primero.estado, "generando");

      await generarProceso(deps, primero.id);
      const generado = await leerProceso(deps, primero.id);
      assert.equal(generado?.estado, "borrador");
      assert.equal(generado?.pasos.length, 7);
      assert.ok(generado!.pasos.every((p) => p.escena.version === 1 && Array.isArray(p.escena.capas)));

      await editarPaso(deps, primero.id, generado!.pasos[0].id, { reservado: true, orden: 6 });
      const editado = await leerProceso(deps, primero.id);
      assert.equal(editado?.pasos.at(-1)?.reservado, true);
      assert.deepEqual(editado?.pasos.map((p) => p.orden), [0, 1, 2, 3, 4, 5, 6]);

      await deps.almacen.guardar(editado!, ["Pregunta de prueba"]);
      const preguntas = await deps.almacen.preguntas(primero.id);
      assert.deepEqual(preguntas.map((p) => [p.texto, p.estado]), [["Pregunta de prueba", "pendiente"]]);

      await aprobarProceso(deps, primero.id);
      assert.equal((await leerProceso(deps, primero.id))?.estado, "aprobado");
      // Una escritura vieja que llega después de aprobar no puede volver a abrir el proceso.
      await assert.rejects(deps.almacen.guardar({ ...editado!, estado: "borrador" }), (e: unknown) =>
        e instanceof ErrorProceso && e.codigo === "proceso-aprobado");
      await assert.rejects(editarPaso(deps, primero.id, "tornear", { reservado: false }), (e: unknown) =>
        e instanceof ErrorProceso && e.codigo === "proceso-aprobado");

      await assert.rejects(crearProceso(deps, { piezaId: 2_000_000_000, relato }), (e: unknown) =>
        e instanceof ErrorProceso && e.codigo === "pieza-no-existe");
    } finally {
      await pool.query("DELETE FROM espacios WHERE id = ?", [espacioId]);
    }
  } finally {
    await pool.end();
  }
});
