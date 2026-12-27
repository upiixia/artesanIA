// Integración contra MySQL real. Necesita DATABASE_URL (un usuario que pueda crear bases de datos).
// Cada corrida usa una base nueva y la borra al terminar: no toca los datos de nadie.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import { migrar } from "../db/migrar.js";
import { colaMysql, VENCIDO } from "./cola.js";
import { crearTrabajador } from "./trabajador.js";

const url = process.env.DATABASE_URL;
assert.ok(url, "Falta DATABASE_URL: esta prueba corre contra MySQL real.");
const base = `artesania_prueba_${randomBytes(5).toString("hex")}`;
let raiz: Pool, pool: Pool;

before(async () => {
  raiz = mysql.createPool({ uri: url, connectionLimit: 1 });
  await raiz.query(`CREATE DATABASE \`${base}\` CHARACTER SET utf8mb4`);
  const destino = new URL(url);
  destino.pathname = `/${base}`;
  pool = mysql.createPool({ uri: destino.toString(), connectionLimit: 5, timezone: "Z" });
  await migrar(pool);
});
after(async () => {
  await pool?.end();
  await raiz?.query(`DROP DATABASE IF EXISTS \`${base}\``);
  await raiz?.end();
});
beforeEach(() => pool.query("DELETE FROM trabajos"));

const TOMAR = { tipos: ["dibujar"], maximo: 50, venceMs: 60_000, maximoIntentos: 3 };
const filas = async () =>
  (await pool.query<RowDataPacket[]>("SELECT estado, intentos, error, tomado_hasta FROM trabajos ORDER BY id"))[0];
const encolar = (n: number) => colaMysql(pool).encolar({ tipo: "dibujar", entrada: { n }, llaveUnica: `d:${n}` });

test("dos_trabajadores_no_toman_el_mismo_trabajo", async () => {
  for (let n = 0; n < 10; n++) await encolar(n);
  const [a, b] = [colaMysql(pool), colaMysql(pool)];
  const tomados = await Promise.all(Array.from({ length: 12 }, (_, i) => (i % 2 ? a : b).tomar(TOMAR)));
  const ids = tomados.filter((t) => t !== null).map((t) => t.id);
  assert.equal(ids.length, 10);
  assert.equal(new Set(ids).size, 10);
});

test("el_maximo_vale_para_todos_los_que_toman", async () => {
  for (let n = 0; n < 6; n++) await encolar(n);
  const tomados = await Promise.all(Array.from({ length: 5 }, () => colaMysql(pool).tomar({ ...TOMAR, maximo: 2 })));
  assert.equal(tomados.filter(Boolean).length, 2);
});

test("la_misma_llave_no_encola_dos_veces_en_mysql", async () => {
  assert.deepEqual((await Promise.all([encolar(1), encolar(1)])).sort(), [false, true]);
  assert.equal((await filas()).length, 1);
});

test("un_trabajo_vencido_se_vuelve_a_tomar_en_mysql", async () => {
  await encolar(1);
  const cola = colaMysql(pool);
  const vencer = () => pool.query("UPDATE trabajos SET tomado_hasta = NOW(3) - INTERVAL 1 SECOND");
  const primero = await cola.tomar(TOMAR);
  assert.deepEqual([primero?.entrada, primero?.intentos], [{ n: 1 }, 1]);
  assert.equal(await cola.tomar(TOMAR), null);
  await vencer();
  const segundo = await cola.tomar(TOMAR);
  assert.equal(segundo?.intentos, 2);
  await cola.terminar(primero!); // llegó tarde: ya no es suyo
  assert.equal((await filas())[0].estado, "tomado");
  await vencer();
  await cola.tomar(TOMAR);
  await vencer();
  assert.equal(await cola.tomar(TOMAR), null);
  const [f] = await filas();
  assert.deepEqual([f.estado, f.intentos, f.error], ["fallido", 3, VENCIDO]);
});

test("el_trabajador_termina_y_guarda_los_errores_en_mysql", async () => {
  await encolar(1);
  await encolar(2);
  const dibujar = async ({ n }: { n: number }) => { if (n === 2) throw new Error("no se entendió"); };
  await crearTrabajador({ cola: colaMysql(pool), manejadores: { dibujar } }).avanzar();
  assert.deepEqual((await filas()).map((f) => [f.estado, f.intentos, f.error, f.tomado_hasta]), [
    ["hecho", 1, null, null], ["fallido", 3, "no se entendió", null],
  ]);
});

test("una_entrada_de_texto_no_bloquea_la_cola", async () => {
  const cola = colaMysql(pool);
  const entradas = ["tina-de-esmalte", "{no es json", "7", 7, null, { n: 1 }, [1]];
  for (const [i, entrada] of entradas.entries()) await cola.encolar({ tipo: "dibujar", entrada, llaveUnica: `e:${i}` });
  const tomadas = [];
  for (let t = await cola.tomar(TOMAR); t; t = await cola.tomar(TOMAR)) tomadas.push(t.entrada);
  assert.deepEqual(tomadas, entradas);
});

test("un_error_muy_largo_tambien_se_guarda", async () => {
  await encolar(1);
  const cola = colaMysql(pool);
  await cola.fallar((await cola.tomar(TOMAR))!, "ñ".repeat(100_000), false);
  assert.equal((await filas())[0].estado, "fallido");
});
