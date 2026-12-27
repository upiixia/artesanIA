// Integración contra MySQL real. Necesita DATABASE_URL (un usuario que pueda crear bases de datos).
// Cada corrida usa una base nueva y la borra al terminar: no toca los datos de nadie.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { crearApp } from "../app.js";
import { migrar } from "../db/migrar.js";
import { sembrar } from "../db/sembrar.js";
import { sembrarBiblioteca } from "../db/sembrar-biblioteca.js";
import { almacenEspaciosMysql } from "../db/consultas-espacios.js";
import rutaDeLotes from "./lotes.js";
import rutaDePermisos from "./permisos.js";

const url = process.env.DATABASE_URL;
assert.ok(url, "Falta DATABASE_URL: esta prueba corre contra MySQL real.");
const base = `artesania_prueba_${randomBytes(5).toString("hex")}`;
let raiz: Pool, pool: Pool, servidor: { close(): void }, api: string;

before(async () => {
  raiz = mysql.createPool({ uri: url, connectionLimit: 1 });
  await raiz.query(`CREATE DATABASE \`${base}\` CHARACTER SET utf8mb4`);
  const destino = new URL(url);
  destino.pathname = `/${base}`;
  pool = mysql.createPool({ uri: destino.toString(), connectionLimit: 5, timezone: "Z" });
  await migrar(pool);
  const conexion = await pool.getConnection();
  await sembrarBiblioteca(conexion);
  conexion.release();
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [rutaDePermisos({ pool }), rutaDeLotes({ pool })] }).listen(0);
  servidor = s;
  api = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/`;
});
after(async () => {
  servidor?.close();
  await pool?.end();
  await raiz?.query(`DROP DATABASE IF EXISTS \`${base}\``);
  await raiz?.end();
});

async function espacio(tipo: "visita" | "presentacion") {
  const [e] = await pool.query<ResultSetHeader>("INSERT INTO espacios (clave, tipo) VALUES (?, ?)", [randomBytes(16).toString("hex"), tipo]);
  return { ...(await sembrar(pool, e.insertId)), espacioId: e.insertId };
}
async function cambiar(id: number, clave: string, cuerpo: unknown) {
  const r = await fetch(`${api}procesos/${id}/permisos`, {
    method: "PATCH", headers: { "content-type": "application/json", "x-clave-maestro": clave }, body: JSON.stringify(cuerpo),
  });
  return { estado: r.status, json: await r.json() };
}
const publico = async (piezaId: number) =>
  (await almacenEspaciosMysql(pool, async () => undefined).pieza(piezaId))!.proceso?.version ?? null;
const tina = (espacioId: number) => pool.query(
  "INSERT INTO componentes (slug, tipo, etiquetas, datos, origen, estado, espacio_id) VALUES ('tina-de-esmalte', 'objeto', '[]', '{}', 'ia', 'aprobado', ?)", [espacioId]);
const comunes = async () => (await pool.query<RowDataPacket[]>(
  "SELECT slug FROM componentes WHERE espacio_id IS NULL AND origen = 'ia'"))[0].map((f) => f.slug);

test("retirar_el_relato_lo_quita_de_la_pieza_y_el_lote_conserva_su_version", async () => {
  const demo = await espacio("visita");
  assert.equal(await publico(demo.piezaId), 1); // la demo nace con permiso
  const lote = async () => (await fetch(`${api}lotes/${demo.loteId}`)).json();
  const antes = await lote();

  // Una versión nueva aprobada no se publica sola: se sigue viendo la que tiene permiso.
  const [v2] = await pool.query<ResultSetHeader>("INSERT INTO procesos (pieza_id, version, relato, estado) VALUES (?, 2, 'r', 'aprobado')", [demo.piezaId]);
  assert.equal(await publico(demo.piezaId), 1);
  assert.equal((await cambiar(v2.insertId, demo.claveMaestro, { publicar: true })).estado, 200);
  assert.equal(await publico(demo.piezaId), 2);

  assert.equal((await cambiar(v2.insertId, demo.claveMaestro, { publicar: false })).estado, 200);
  assert.equal(await publico(demo.piezaId), null);
  assert.deepEqual(await lote(), antes);
});

test("los_dibujos_solo_llegan_a_la_biblioteca_comun_con_permiso_y_fuera_de_una_visita", async () => {
  const [visita, taller] = [await espacio("visita"), await espacio("presentacion")];
  await tina(visita.espacioId);
  await tina(taller.espacioId);
  await cambiar(visita.procesoId, visita.claveMaestro, { biblioteca: true });
  await cambiar(taller.procesoId, taller.claveMaestro, { publicar: true });
  assert.deepEqual(await comunes(), []);
  // Dos toques a la vez dejan una sola copia.
  const dos = await Promise.all([1, 2].map(() => cambiar(taller.procesoId, taller.claveMaestro, { biblioteca: true })));
  assert.deepEqual(dos.map((r) => r.estado), [200, 200]);
  assert.deepEqual(await comunes(), ["tina-de-esmalte"]);
});

test("dos_permisos_dados_a_la_vez_se_guardan_los_dos", async () => {
  const demo = await espacio("visita");
  for (let i = 0; i < 10; i++) {
    await cambiar(demo.procesoId, demo.claveMaestro, { publicar: false, biblioteca: false });
    await Promise.all([{ publicar: true }, { biblioteca: true }].map((p) => cambiar(demo.procesoId, demo.claveMaestro, p)));
    const [[f]] = await pool.query<RowDataPacket[]>("SELECT permiso_publicar AS a, permiso_biblioteca AS b FROM procesos WHERE id = ?", [demo.procesoId]);
    assert.deepEqual([f.a, f.b], [1, 1], `vuelta ${i}`);
  }
});

test("lo_que_ya_era_publico_antes_de_pedir_permiso_lo_sigue_siendo", async () => {
  const demo = await espacio("visita");
  const [v2] = await pool.query<ResultSetHeader>("INSERT INTO procesos (pieza_id, version, relato, estado) VALUES (?, 2, 'r', 'borrador')", [demo.piezaId]);
  await pool.query("ALTER TABLE procesos DROP COLUMN permiso_publicar, DROP COLUMN permiso_biblioteca");
  await pool.query("DELETE FROM migraciones WHERE nombre = '004-permisos'");
  assert.deepEqual(await migrar(pool), ["004-permisos"]);
  const ver = async () => (await pool.query<RowDataPacket[]>(
    "SELECT permiso_publicar AS p FROM procesos WHERE id IN (?) ORDER BY id", [[demo.procesoId, v2.insertId]]))[0].map((f) => f.p);
  assert.deepEqual(await ver(), [1, 0]);
  // Correrla otra vez, como si se hubiera cortado, no le devuelve el permiso a quien lo retiró.
  await cambiar(demo.procesoId, demo.claveMaestro, { publicar: false });
  await pool.query("DELETE FROM migraciones WHERE nombre = '004-permisos'");
  await migrar(pool);
  assert.deepEqual(await ver(), [0, 0]);
});
