// Integración contra MySQL real. Necesita DATABASE_URL (un usuario que pueda crear bases de datos).
// Cada corrida usa una base nueva y la borra al terminar: no toca los datos de nadie.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { Escena } from "../../../shared/contratos/proceso.js";
import { puntoActual, type EventoPaso } from "../../../shared/reglas/reglas.js";
import { migrar } from "./migrar.js";
import { sembrar } from "./sembrar.js";

const url = process.env.DATABASE_URL;
assert.ok(url, "Falta DATABASE_URL: esta prueba corre contra MySQL real.");
const base = `artesania_prueba_${randomBytes(5).toString("hex")}`;
const demo = (nombre: string) => readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8");
const PASOS = ["amasar", "tornear", "secar", "primera-quema", "esmaltar", "pintar", "segunda-quema"];
let raiz: Pool;
let pool: Pool;

before(async () => {
  raiz = mysql.createPool({ uri: url, connectionLimit: 2 });
  await raiz.query(`CREATE DATABASE \`${base}\` CHARACTER SET utf8mb4`);
  const destino = new URL(url);
  destino.pathname = `/${base}`;
  pool = mysql.createPool({ uri: destino.toString(), connectionLimit: 4, timezone: "Z" });
  await migrar(pool);
});

after(async () => {
  await pool?.end();
  await raiz?.query(`DROP DATABASE IF EXISTS \`${base}\``);
  await raiz?.end();
});

const filas = async (sql: string, valores: unknown[] = []) => (await pool.query<RowDataPacket[]>(sql, valores))[0];
const nuevoEspacio = async () =>
  (await pool.query<ResultSetHeader>("INSERT INTO espacios (clave) VALUES (?)", [randomBytes(16).toString("hex")]))[0].insertId;

/** Todo lo que cuelga de un espacio, tabla por tabla, tal como está guardado. */
async function copia(espacio: number) {
  const talleres = "SELECT id FROM talleres WHERE espacio_id = ?";
  const piezas = `SELECT id FROM piezas WHERE taller_id IN (${talleres})`;
  const procesos = `SELECT id FROM procesos WHERE pieza_id IN (${piezas})`;
  const lotes = `SELECT id FROM lotes WHERE taller_id IN (${talleres})`;
  return {
    talleres: await filas("SELECT * FROM talleres WHERE espacio_id = ? ORDER BY id", [espacio]),
    piezas: await filas(`SELECT * FROM piezas WHERE taller_id IN (${talleres}) ORDER BY id`, [espacio]),
    procesos: await filas(`SELECT * FROM procesos WHERE pieza_id IN (${piezas}) ORDER BY id`, [espacio]),
    pasos: await filas(`SELECT * FROM pasos WHERE proceso_id IN (${procesos}) ORDER BY orden`, [espacio]),
    lotes: await filas(`SELECT * FROM lotes WHERE taller_id IN (${talleres}) ORDER BY id`, [espacio]),
    eventos: await filas(`SELECT * FROM eventos_paso WHERE lote_id IN (${lotes}) ORDER BY id`, [espacio]),
    clientes: await filas("SELECT * FROM clientes WHERE espacio_id = ? ORDER BY id", [espacio]),
    apartados: await filas(`SELECT * FROM apartados WHERE lote_id IN (${lotes}) ORDER BY turno`, [espacio]),
  };
}
const cuantos = (c: Awaited<ReturnType<typeof copia>>) => Object.fromEntries(Object.entries(c).map(([t, f]) => [t, f.length]));
const COMPLETA = { talleres: 1, piezas: 1, procesos: 1, pasos: 7, lotes: 1, eventos: 5, clientes: 2, apartados: 2 };

test("la_semilla_deja_el_lote_en_el_paso_3_con_dos_apartados", async () => {
  const espacio = await nuevoEspacio();
  const sembrado = await sembrar(pool, espacio);
  const c = await copia(espacio);
  assert.deepEqual(cuantos(c), COMPLETA);

  assert.equal(c.talleres[0].nombre, "Taller Barro Vivo");
  assert.equal(c.talleres[0].ficticio, 1);
  assert.deepEqual([c.piezas[0].precio, c.piezas[0].libre_por_pieza, c.piezas[0].altura_cm], [350, 200, 24]);
  assert.equal(c.procesos[0].estado, "aprobado");
  assert.equal(c.procesos[0].relato, demo("relato-jarra.txt").trim());

  // Los 7 pasos en su orden, con la escena que valida el contrato y es la del archivo.
  assert.deepEqual(c.pasos.map((p) => p.slug), PASOS);
  assert.deepEqual(c.pasos.map((p) => p.orden), [1, 2, 3, 4, 5, 6, 7]);
  const { pasos } = JSON.parse(demo("proceso-jarra.json"));
  c.pasos.forEach((p, i) => {
    assert.deepEqual(Escena.parse(p.escena), pasos[i].escena);
    assert.deepEqual([p.cita, p.duracion_dicha, p.reservado], [pasos[i].cita, pasos[i].duracionDicha, 0]);
  });

  // El punto sale de los avisos guardados: secando a la sombra desde el 12 de diciembre a las 10:00 de México.
  const historial = c.eventos.map((e): EventoPaso => ({ id: e.id, pasoId: e.paso_id, tipo: e.tipo, ocurrioEn: e.ocurrio_en }));
  const punto = puntoActual(PASOS, historial);
  assert.deepEqual([punto.estado, punto.indice, punto.desde?.toISOString()], ["en-curso", 2, "2026-12-12T16:00:00.000Z"]);

  const { lugares, guardados_puesto, guardados_rotura, costo, paso_limite, estado, proceso_id } = c.lotes[0];
  assert.deepEqual([lugares, guardados_puesto, guardados_rotura, costo, paso_limite, estado], [40, 5, 3, 1200, "pintar", "abierto"]);
  assert.equal(proceso_id, c.procesos[0].id);
  assert.deepEqual(c.apartados.map((a) => [a.turno, a.estado, a.cliente_id]), c.clientes.map((k, i) => [i + 1, "apartado", k.id]));

  // Lo que devuelve sirve para abrir "Mi taller" y "Mi pieza" sin volver a consultar.
  assert.deepEqual(sembrado, {
    tallerId: c.talleres[0].id, piezaId: c.piezas[0].id, procesoId: c.procesos[0].id, loteId: c.lotes[0].id,
    claveMaestro: c.talleres[0].clave_maestro,
    clientes: c.clientes.map((k) => ({ id: k.id, apodo: k.apodo, clavePrivada: k.clave_privada })),
  });
});

test("sembrar_otro_espacio_no_toca_el_primero", async () => {
  const [a, b] = [await nuevoEspacio(), await nuevoEspacio()];
  await sembrar(pool, a);
  const antes = await copia(a);
  await sembrar(pool, b);
  assert.deepEqual(cuantos(antes), COMPLETA);
  assert.deepEqual(await copia(a), antes);

  // Cada copia tiene sus propias claves: ninguna abre la otra.
  const otra = await copia(b);
  assert.deepEqual(cuantos(otra), COMPLETA);
  const claves = [antes, otra].flatMap((c) => [c.talleres[0].clave_maestro, ...c.clientes.map((k) => k.clave_privada)]);
  assert.equal(new Set(claves).size, 6);
  for (const clave of claves) assert.match(clave, /^[0-9a-f]{32}$/);
});

test("borrar_un_espacio_borra_solo_lo_suyo", async () => {
  const [a, b] = [await nuevoEspacio(), await nuevoEspacio()];
  await sembrar(pool, a);
  await sembrar(pool, b);
  const antes = await copia(b);
  const total = async () => {
    const n: Record<string, number> = {};
    for (const t of ["talleres", "piezas", "procesos", "pasos", "lotes", "eventos_paso", "clientes", "apartados"])
      n[t] = (await filas(`SELECT COUNT(*) AS n FROM ${t}`))[0].n;
    return n;
  };
  const conLosDos = await total();
  await pool.query("DELETE FROM espacios WHERE id = ?", [a]);
  const { eventos, ...resto } = COMPLETA;
  const suyo: Record<string, number> = { ...resto, eventos_paso: eventos };
  // Se cuenta la tabla entera: así tampoco quedan renglones huérfanos.
  assert.deepEqual(await total(), Object.fromEntries(Object.entries(conLosDos).map(([t, n]) => [t, n - suyo[t]])));
  assert.deepEqual(cuantos(antes), COMPLETA);
  assert.deepEqual(await copia(b), antes);
});

test("si_algo_falla_no_queda_una_copia_a_medias", async () => {
  const cuenta = async () => (await filas("SELECT COUNT(*) AS n FROM talleres"))[0].n;
  const antes = await cuenta();
  await assert.rejects(sembrar(pool, 999_999_999), /foreign key/i); // ese espacio no existe
  assert.equal(await cuenta(), antes);

  // Falla al final, ya con taller, pieza, proceso y lote insertados: todo se deshace.
  const espacio = await nuevoEspacio();
  await pool.query("CREATE TRIGGER falla_apartados BEFORE INSERT ON apartados FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'falla de prueba'");
  try {
    await assert.rejects(sembrar(pool, espacio), /falla de prueba/);
  } finally {
    await pool.query("DROP TRIGGER falla_apartados");
  }
  assert.equal(await cuenta(), antes);
});
