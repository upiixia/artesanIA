// El camino real contra MySQL 8, con el motor grabado y sin red. Sin DATABASE_URL se omite. Crea y borra su propio espacio.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { crearPool } from "../db/conexion.js";
import { migrar } from "../db/migrar.js";
import { sembrarBiblioteca } from "../db/sembrar-biblioteca.js";
import { crearMotorGrabado } from "../ia/fakes.js";
import { crearIa, registrarEnMysql } from "../ia/proveedor.js";
import { colaMysql } from "../trabajos/cola.js";
import { almacenProcesosMysql, bibliotecaMysql } from "./almacen-mysql.js";
import { almacenDibujosMysql } from "./dibujos-mysql.js";
import { crearDibujante } from "./dibujos.js";
import { crearProceso, generarYCompletar, leerProceso, type Dependencias } from "./servicio.js";

const relato = readFileSync(new URL("../../../demo/relato-jarra.txt", import.meta.url), "utf8").trim();
const url = process.env.DATABASE_URL;

test("dos_relatos_a_la_vez_dejan_un_solo_borrador_en_su_espacio", { skip: !url && "sin DATABASE_URL" }, async () => {
  const pool = crearPool(url)!;
  const espacios: number[] = [];
  const procesos: number[] = [];
  try {
    await migrar(pool);
    const c = await pool.getConnection();
    await sembrarBiblioteca(c).finally(() => c.release());
    const nuevaPieza = async () => {
      const [e] = await pool.query<ResultSetHeader>("INSERT INTO espacios (clave, tipo) VALUES (?, 'visita')", [randomBytes(16).toString("hex")]);
      espacios.push(e.insertId);
      const [t] = await pool.query<ResultSetHeader>("INSERT INTO talleres (espacio_id, nombre, oficio, localidad, clave_maestro) VALUES (?, 'Prueba', 'Alfarería', 'Prueba', ?)", [e.insertId, randomBytes(16).toString("hex")]);
      const [p] = await pool.query<ResultSetHeader>("INSERT INTO piezas (taller_id, nombre, color, precio, libre_por_pieza, altura_cm) VALUES (?, 'Jarra de prueba', 'azul', 350, 200, 24)", [t.insertId]);
      return p.insertId;
    };
    const motor = crearMotorGrabado();
    const ia = crearIa({ motor, registrar: registrarEnMysql(pool) });
    const almacen = almacenDibujosMysql(pool);
    const biblioteca = bibliotecaMysql(pool);
    const deps: Dependencias = {
      almacen: almacenProcesosMysql(pool), biblioteca, ia, grabada: true,
      dibujante: crearDibujante({ almacen, biblioteca, cola: colaMysql(pool), ia, grabada: true, topeDiario: 5 }),
    };
    const tinas = async (espacioId: number) =>
      (await pool.query<RowDataPacket[]>("SELECT id, origen, estado FROM componentes WHERE espacio_id = ? AND slug = 'tina-de-esmalte'", [espacioId]))[0];
    const contar = async (piezaId: number) => {
      const { id } = await crearProceso(deps, { piezaId, relato });
      procesos.push(id);
      await generarYCompletar(deps, id);
      return id;
    };

    const pieza = await nuevaPieza();
    const [uno] = await Promise.all([contar(pieza), contar(pieza)]);
    await deps.dibujante!.avanzar();
    const [tina, ...otras] = await tinas(espacios[0]);
    assert.deepEqual([tina.origen, tina.estado, otras.length], ["ia", "borrador", 0]);
    assert.equal(await deps.dibujante!.sinDibujar((await leerProceso(deps, uno))!), 0);
    // Un borrador no se ofrece para otras escenas: solo lo aprobado.
    assert.ok(!(await biblioteca.aprobados(pieza)).some((d) => d.slug === "tina-de-esmalte"));

    // Descartado: un relato nuevo no lo revive.
    await pool.query("UPDATE componentes SET estado = 'descartado' WHERE id = ?", [tina.id]);
    await contar(pieza);
    assert.deepEqual((await tinas(espacios[0])).map((f) => f.estado), ["descartado"]);

    // Otro taller tiene el suyo.
    await contar(await nuevaPieza());
    assert.deepEqual((await tinas(espacios[1])).map((f) => f.estado), ["borrador"]);

    // Las grabaciones no gastan el tope; una llamada de verdad sí.
    const antes = await almacen.galeria(espacios[0]).generacionesDeHoy();
    const [r] = await pool.query<ResultSetHeader>("INSERT INTO llamadas_ia (uso, modelo, ms, valido) VALUES ('dibujar-componente', 'modelo-de-prueba', 1, 0)");
    assert.equal(await almacen.galeria(espacios[0]).generacionesDeHoy(), antes + 1);
    await pool.query("DELETE FROM llamadas_ia WHERE id = ?", [r.insertId]);
  } finally {
    if (espacios.length) await pool.query("DELETE FROM espacios WHERE id IN (?)", [espacios]);
    for (const id of procesos) await pool.query("DELETE FROM trabajos WHERE llave_unica LIKE ?", [`dibujar:${id}:%`]);
    await pool.end();
  }
});
