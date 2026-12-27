// Integración contra MySQL real. Necesita DATABASE_URL (un usuario que pueda crear bases de datos).
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { migrar } from "../db/migrar.js";
import { sembrar } from "../db/sembrar.js";
import { almacenProcesosMysql } from "../proceso/almacen-mysql.js";
import { aprobarProceso, type Dependencias } from "../proceso/servicio.js";
import { almacenAudiosMysql } from "./audio-paso.js";

const url = process.env.DATABASE_URL;
assert.ok(url, "Falta DATABASE_URL: esta prueba corre contra MySQL real.");
const base = `artesania_prueba_${randomBytes(5).toString("hex")}`;
let raiz: Pool;
let pool: Pool;

before(async () => {
  raiz = mysql.createPool(url);
  await raiz.query(`CREATE DATABASE \`${base}\` CHARACTER SET utf8mb4`);
  const destino = new URL(url);
  destino.pathname = `/${base}`;
  pool = mysql.createPool(destino.toString());
  await migrar(pool);
});

after(async () => {
  await pool?.end();
  await raiz?.query(`DROP DATABASE IF EXISTS \`${base}\``);
  await raiz?.end();
});

async function copia() {
  const [r] = await pool.query<ResultSetHeader>("INSERT INTO espacios SET ?", [{ clave: randomBytes(16).toString("hex") }]);
  return { espacioId: r.insertId, ...(await sembrar(pool, r.insertId)) };
}

test("el_audio_vuelve_identico_y_no_toca_otra_copia_de_la_demo", async () => {
  const almacen = almacenAudiosMysql(pool);
  const [a, b] = [await copia(), await copia()];
  const lote = await almacen.lote(a.loteId);
  assert.ok(lote);
  const paso = lote.pasos.find((p) => !p.reservado)!.id;

  // Todos los valores de un byte, y un tamaño que ya no cabe en un BLOB de 64 KB.
  const bytes = Buffer.concat([Buffer.from(Array.from({ length: 256 }, (_, i) => i)), randomBytes(300_000)]);
  await almacen.guardar(a.loteId, paso, { bytes, mime: "audio/webm" });
  const leido = await almacen.leer(a.loteId, paso);
  assert.ok(leido?.bytes.equals(bytes));
  assert.equal(leido.mime, "audio/webm");

  const subidos = await almacen.subidos(a.loteId);
  assert.deepEqual(subidos.map((s) => s.pasoId), [paso]);
  assert.ok(Math.abs(subidos[0].subidoEn.getTime() - Date.now()) < 60_000, "la fecha se guarda en UTC");
  assert.deepEqual(await almacen.subidos(b.loteId), []);
  assert.equal(await almacen.leer(b.loteId, paso), null);
});

test("cambiar_deja_uno_y_quitar_lo_borra_de_la_base", async () => {
  const almacen = almacenAudiosMysql(pool);
  const { loteId, procesoId } = await copia();
  const paso = (await almacen.lote(loteId))!.pasos.find((p) => !p.reservado)!.id;
  await almacen.guardar(loteId, paso, { bytes: Buffer.from("uno"), mime: "audio/webm" });
  await almacen.guardar(loteId, paso, { bytes: Buffer.from("dos"), mime: "audio/mp4" });
  assert.equal((await almacen.leer(loteId, paso))?.bytes.toString(), "dos");
  assert.equal((await almacen.subidos(loteId)).length, 1);

  assert.equal(await almacen.quitar(loteId, paso), true);
  assert.equal(await almacen.quitar(loteId, paso), false);
  const [filas] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS n FROM pasos WHERE proceso_id = ? AND (audio_datos IS NOT NULL OR audio_mime IS NOT NULL OR audio_subido_en IS NOT NULL)", [procesoId]);
  assert.equal(Number(filas[0].n), 0);
});

test("un_audio_de_10_mb_cabe", async () => {
  const almacen = almacenAudiosMysql(pool);
  const { loteId } = await copia();
  const paso = (await almacen.lote(loteId))!.pasos.find((p) => !p.reservado)!.id;
  const bytes = randomBytes(10 * 1024 * 1024);
  await almacen.guardar(loteId, paso, { bytes, mime: "audio/webm" });
  assert.ok((await almacen.leer(loteId, paso))?.bytes.equals(bytes));
});

test("volver_a_aprobar_el_proceso_conserva_la_voz", async () => {
  const almacen = almacenAudiosMysql(pool);
  const { loteId, procesoId } = await copia();
  const paso = (await almacen.lote(loteId))!.pasos.find((p) => !p.reservado)!.id;
  await almacen.guardar(loteId, paso, { bytes: Buffer.from("mi voz"), mime: "audio/webm" });
  await aprobarProceso({ almacen: almacenProcesosMysql(pool) } as Dependencias, procesoId);
  assert.equal((await almacen.leer(loteId, paso))?.bytes.toString(), "mi voz");
});
