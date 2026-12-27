// Prueba de integración contra MySQL 8 real. Solo corre con DATABASE_URL: sin ella se omite.
// No crea ni borra bases: usa la que le des en DATABASE_URL y deja solo sus propias filas.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import mysql, { type ResultSetHeader } from "mysql2/promise";
import { crearPool } from "../db/conexion.js";
import { migrar } from "../db/migrar.js";
import { sembrarBiblioteca } from "../db/sembrar-biblioteca.js";
import { crearMotorGrabado } from "../ia/fakes.js";
import { crearIa } from "../ia/proveedor.js";
import { almacenProcesosMysql, bibliotecaMysql } from "./almacen-mysql.js";
import { ErrorProceso } from "./errores.js";
import { agregarPaso, aprobarProceso, crearProceso, editarPaso, generarProceso, leerProceso, type Dependencias } from "./servicio.js";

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
        grabada: true,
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

      await deps.almacen.modificar(primero.id, (p) => ({ proceso: p, preguntasNuevas: ["Pregunta de prueba"] }));
      const preguntas = await deps.almacen.preguntas(primero.id);
      assert.deepEqual(preguntas.map((p) => [p.texto, p.estado]), [["Pregunta de prueba", "pendiente"]]);

      await aprobarProceso(deps, primero.id);
      assert.equal((await leerProceso(deps, primero.id))?.estado, "aprobado");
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

// La zona de la sesión no puede cambiar lo que dice el almacén: la edad se mide en la base con UTC.
// Cada caso abre su propio pool con la zona fijada en cada conexión (no usa crearPool, que fija UTC).
for (const zona of ["-06:00", "+02:00"]) {
  test(`la_zona_de_la_sesion_no_cambia_el_vencimiento_(${zona})`, { skip: !url && "sin DATABASE_URL" }, async () => {
    const pool = mysql.createPool({ uri: url, connectionLimit: 5, charset: "utf8mb4", timezone: "Z" });
    pool.pool.on("connection", (c) => c.query(`SET time_zone = '${zona}'`));
    try {
      await migrar(pool);
      const conexion = await pool.getConnection();
      try {
        await sembrarBiblioteca(conexion);
        const [[zonaReal]] = await conexion.query<RowDataPacket[]>("SELECT @@session.time_zone AS z");
        assert.equal(zonaReal.z, zona, "la sesión usa la zona del caso");
      } finally {
        conexion.release();
      }
      const [esp] = await pool.query<ResultSetHeader>("INSERT INTO espacios (clave, tipo) VALUES (?, 'visita')", [randomBytes(16).toString("hex")]);
      try {
        const [tal] = await pool.query<ResultSetHeader>("INSERT INTO talleres (espacio_id, nombre, oficio, localidad, clave_maestro) VALUES (?, 'Prueba', 'Alfarería', 'Prueba', ?)", [esp.insertId, randomBytes(16).toString("hex")]);
        const [pza] = await pool.query<ResultSetHeader>("INSERT INTO piezas (taller_id, nombre, color, precio, libre_por_pieza, altura_cm) VALUES (?, 'Jarra de prueba', 'azul', 350, 200, 24)", [tal.insertId]);
        const deps: Dependencias = {
          almacen: almacenProcesosMysql(pool),
          biblioteca: bibliotecaMysql(pool),
          ia: crearIa({ motor: crearMotorGrabado() }),
          grabada: true,
        };

        // Un proceso recién hecho se genera: 7 pasos, y cada escena grabada sale dibujada.
        const nuevo = await crearProceso(deps, { piezaId: pza.insertId, relato });
        await generarProceso(deps, nuevo.id);
        const generado = await leerProceso(deps, nuevo.id);
        assert.equal(generado?.estado, "borrador", "no se da por vencido por la zona");
        assert.equal(generado?.pasos.length, 7);
        assert.ok(generado!.pasos.every((p) => p.escena.capas.length > 0), "las escenas grabadas salen dibujadas");

        // Un proceso recién hecho que nadie genera sigue "generando" y no acepta pasos a mano.
        const enCurso = await crearProceso(deps, { piezaId: pza.insertId, relato });
        assert.equal((await leerProceso(deps, enCurso.id))?.estado, "generando");
        await assert.rejects(agregarPaso(deps, enCurso.id, { titulo: "Amasar", cita: "Primero amaso el barro" }), (e: unknown) =>
          e instanceof ErrorProceso && e.codigo === "todavia-generando");

        // Un proceso de hace tres minutos sí está vencido, en cualquier zona.
        const vencido = await crearProceso(deps, { piezaId: pza.insertId, relato });
        await pool.query("UPDATE procesos SET creado_en = UTC_TIMESTAMP(3) - INTERVAL 3 MINUTE WHERE id = ?", [vencido.id]);
        assert.equal((await leerProceso(deps, vencido.id))?.estado, "borrador");
        await agregarPaso(deps, vencido.id, { titulo: "Amasar", cita: "Primero amaso el barro" });
        assert.equal((await leerProceso(deps, vencido.id))?.pasos.length, 1);
      } finally {
        await pool.query("DELETE FROM espacios WHERE id = ?", [esp.insertId]);
      }
    } finally {
      await pool.end();
    }
  });
}
