// Integración contra MySQL real. Necesita DATABASE_URL (un usuario que pueda crear bases de datos).
// Cada corrida usa una base nueva y la borra al terminar: no toca los datos de nadie.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import { migrar } from "./migrar.js";

const TABLAS = ["apartados", "avisos", "avisos_pedidos", "clientes", "componentes", "espacios", "eventos_paso", "llamadas_ia",
  "lotes", "pasos", "piezas", "preguntas", "procesos", "talleres", "trabajos"];

const url = process.env.DATABASE_URL;
assert.ok(url, "Falta DATABASE_URL: esta prueba corre contra MySQL real (ver Next step de ART-003).");
const base = `artesania_prueba_${randomBytes(5).toString("hex")}`;
let raiz: Pool;
let pool: Pool;

before(async () => {
  raiz = mysql.createPool({ uri: url, connectionLimit: 2 });
  await raiz.query(`CREATE DATABASE \`${base}\` CHARACTER SET utf8mb4`);
  const destino = new URL(url);
  destino.pathname = `/${base}`;
  pool = mysql.createPool({ uri: destino.toString(), connectionLimit: 4, timezone: "Z" });
});

after(async () => {
  await pool?.end();
  await raiz?.query(`DROP DATABASE IF EXISTS \`${base}\``);
  await raiz?.end();
});

type Tabla = RowDataPacket & { nombre: string; motor: string; cotejo: string };
const tablas = async () =>
  (await pool.query<Tabla[]>(
    `SELECT TABLE_NAME AS nombre, ENGINE AS motor, TABLE_COLLATION AS cotejo
       FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME <> 'migraciones' ORDER BY TABLE_NAME`, [base]))[0];

const sembrarMinimo = async () => {
  const [e] = await pool.query<mysql.ResultSetHeader>("INSERT INTO espacios (clave, tipo) VALUES (?, 'visita')", [randomBytes(16).toString("hex")]);
  return e.insertId;
};

test("migrar_crea_las_15_tablas", async () => {
  const aplicadas = await migrar(pool);
  assert.ok(aplicadas.length >= 1);
  const hay = await tablas();
  assert.deepEqual(hay.map((t) => t.nombre), TABLAS);
  for (const t of hay) {
    assert.equal(t.motor, "InnoDB", t.nombre);
    assert.match(t.cotejo, /^utf8mb4_/, t.nombre);
  }
});

test("migrar_dos_veces_no_falla", async () => {
  const espacio = await sembrarMinimo();
  const otraVez = await migrar(pool);
  assert.deepEqual(otraVez, []); // nada nuevo que aplicar
  assert.equal((await tablas()).length, 15);
  const [filas] = await pool.query<RowDataPacket[]>("SELECT id FROM espacios WHERE id = ?", [espacio]);
  assert.equal(filas.length, 1); // migrar de nuevo no borra datos
  await Promise.all([migrar(pool), migrar(pool), migrar(pool)]); // tres arranques a la vez tampoco chocan
});

test("un_componente_es_unico_por_espacio_y_slug_tambien_en_la_biblioteca_comun", async () => {
  const espacio = await sembrarMinimo();
  const alta = (espacioId: number | null) =>
    pool.query("INSERT INTO componentes (slug, tipo, etiquetas, datos, origen, estado, espacio_id) VALUES ('torno', 'herramienta', '[]', '{}', 'base', 'aprobado', ?)", [espacioId]);
  await alta(null);
  await assert.rejects(alta(null), /Duplicate entry/); // común: uno solo
  await alta(espacio); // la copia de una visita no choca con la común
  await assert.rejects(alta(espacio), /Duplicate entry/);
});

test("borrar_un_espacio_borra_solo_lo_suyo", async () => {
  const [a, b] = [await sembrarMinimo(), await sembrarMinimo()];
  for (const id of [a, b]) {
    await pool.query("INSERT INTO talleres (espacio_id, nombre, oficio, localidad, clave_maestro) VALUES (?, 'Taller Barro Vivo', 'ceramica', 'Dolores Hidalgo', ?)", [id, randomBytes(16).toString("hex")]);
    await pool.query("INSERT INTO clientes (espacio_id, apodo, clave_privada) VALUES (?, 'Carmen', ?)", [id, randomBytes(16).toString("hex")]);
  }
  await pool.query("DELETE FROM espacios WHERE id = ?", [a]);
  const cuenta = async (tabla: string, id: number) =>
    (await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM ${tabla} WHERE espacio_id = ?`, [id]))[0][0].n;
  assert.equal(await cuenta("talleres", a), 0);
  assert.equal(await cuenta("clientes", a), 0);
  assert.equal(await cuenta("talleres", b), 1);
  assert.equal(await cuenta("clientes", b), 1);
});

test("la_misma_llave_unica_no_encola_dos_trabajos", async () => {
  const alta = () => pool.query("INSERT INTO trabajos (tipo, entrada, llave_unica) VALUES ('ilustrar', '{}', 'ilustrar:tina-de-esmalte')");
  await alta();
  await assert.rejects(alta(), /Duplicate entry/);
});

test("npm_start_migra_y_carga_la_biblioteca_al_arrancar", async () => {
  const otra = `${base}_arranque`;
  await raiz.query(`CREATE DATABASE \`${otra}\` CHARACTER SET utf8mb4`);
  const destino = new URL(url);
  destino.pathname = `/${otra}`;
  const puerto = 20000 + Math.floor(Math.random() * 20000);
  const servidor = spawn(process.execPath, ["--import", "tsx", fileURLToPath(new URL("../index.ts", import.meta.url))], {
    env: { ...process.env, DATABASE_URL: destino.toString(), PORT: String(puerto) },
    stdio: "ignore",
  });
  try {
    let salud: Response | null = null;
    for (let i = 0; i < 100 && !salud; i++) {
      await new Promise((r) => setTimeout(r, 200));
      salud = await fetch(`http://127.0.0.1:${puerto}/api/salud`).catch(() => null);
    }
    assert.equal(salud?.status, 200);
    const [t] = await raiz.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME <> 'migraciones'", [otra]);
    assert.equal(t[0].n, 15);
    const [c] = await raiz.query<RowDataPacket[]>(`SELECT COUNT(*) AS n FROM \`${otra}\`.componentes WHERE espacio_id IS NULL AND estado = 'aprobado'`);
    assert.equal(c[0].n, 16); // la biblioteca base, común a todos los espacios
  } finally {
    servidor.kill();
    await raiz.query(`DROP DATABASE IF EXISTS \`${otra}\``);
  }
});
