// Integración contra MySQL real. Necesita DATABASE_URL (un usuario que pueda crear bases de datos).
// Cada corrida usa una base nueva y la borra al terminar: no toca los datos de nadie.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { crearApp } from "../app.js";
import { migrar } from "../db/migrar.js";
import crearRuta from "./apartados.js";

const url = process.env.DATABASE_URL;
assert.ok(url, "Falta DATABASE_URL: esta prueba corre contra MySQL real.");
const base = `artesania_prueba_${randomBytes(5).toString("hex")}`;
const clave = () => randomBytes(16).toString("hex");
let raiz: Pool, pool: Pool, servidor: { close(): void }, api: string;

before(async () => {
  raiz = mysql.createPool({ uri: url, connectionLimit: 1 });
  await raiz.query(`CREATE DATABASE \`${base}\` CHARACTER SET utf8mb4`);
  const destino = new URL(url);
  destino.pathname = `/${base}`;
  pool = mysql.createPool({ uri: destino.toString(), connectionLimit: 5, timezone: "Z" });
  await migrar(pool);
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [crearRuta({ pool })] }).listen(0);
  servidor = s;
  api = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/apartados`;
});
after(async () => {
  servidor?.close();
  await pool?.end();
  await raiz?.query(`DROP DATABASE IF EXISTS \`${base}\``);
  await raiz?.end();
});

const insertar = async (sql: string, valores: unknown[]) => (await pool.query<ResultSetHeader>(sql, valores))[0].insertId;

/** Un lote propio, con `libres` lugares para apartar, que va en el primer paso. */
async function crearLote(libres: number) {
  const espacio = await insertar("INSERT INTO espacios (clave) VALUES (?)", [clave()]);
  const taller = await insertar("INSERT INTO talleres (espacio_id, nombre, oficio, localidad, clave_maestro) VALUES (?, 'T', 'O', 'L', ?)", [espacio, clave()]);
  const pieza = await insertar("INSERT INTO piezas (taller_id, nombre, color, precio, libre_por_pieza, altura_cm) VALUES (?, 'Jarra', 'azul', 350, 200, 24)", [taller]);
  const proceso = await insertar("INSERT INTO procesos (pieza_id, relato, estado) VALUES (?, 'r', 'aprobado')", [pieza]);
  for (const [i, slug] of ["amasar", "pintar"].entries())
    await insertar("INSERT INTO pasos (proceso_id, orden, slug, titulo, cita, escena) VALUES (?, ?, ?, ?, 'c', '{}')", [proceso, i, slug, slug]);
  const lote = await insertar(
    `INSERT INTO lotes (taller_id, pieza_id, proceso_id, lugares, guardados_puesto, guardados_rotura, costo, paso_limite)
     VALUES (?, ?, ?, ?, 5, 3, 1200, 'pintar')`, [taller, pieza, proceso, libres + 8]);
  await insertar("INSERT INTO eventos_paso (lote_id, paso_id, tipo, ocurrio_en) VALUES (?, 'amasar', 'empezo', NOW(3))", [lote]);
  return lote;
}
const pedir = async (metodo: string, ruta: string, cuerpo: unknown, cabeceras: Record<string, string> = {}) => {
  const r = await fetch(api + ruta, { method: metodo, headers: { "content-type": "application/json", ...cabeceras }, body: JSON.stringify(cuerpo) });
  return { estado: r.status, json: await r.json() };
};
const estados = async (lote: number) =>
  (await pool.query<RowDataPacket[]>("SELECT estado FROM apartados WHERE lote_id = ? ORDER BY turno", [lote]))[0].map((f) => f.estado);

test("dos_personas_no_se_quedan_el_ultimo_lugar", async () => {
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    const loteId = await crearLote(1);
    const r = await Promise.all(["Ana", "Beto", "Luis", "Mar"].map((apodo) => pedir("POST", "", { loteId, apodo })));
    assert.deepEqual(r.map((x) => x.estado), [201, 201, 201, 201]);
    assert.deepEqual(await estados(loteId), ["apartado", "en-fila", "en-fila", "en-fila"]);
  }
});

test("la_misma_llave_a_la_vez_crea_un_apartado_y_un_cliente", async () => {
  const loteId = await crearLote(5);
  const llave = { "idempotency-key": clave() };
  const r = await Promise.all(Array.from({ length: 4 }, () => pedir("POST", "", { loteId, apodo: "Ana" }, llave)));
  assert.deepEqual(r.map((x) => x.estado).sort(), [200, 200, 200, 201]);
  assert.equal(new Set(r.map((x) => x.json.clave)).size, 1);
  assert.deepEqual(await estados(loteId), ["apartado"]);
});

test("cancelar_y_confirmar_quedan_guardados", async () => {
  const loteId = await crearLote(1);
  const ana = (await pedir("POST", "", { loteId, apodo: "Ana" })).json;
  const beto = (await pedir("POST", "", { loteId, apodo: "Beto" })).json;
  await pedir("DELETE", `/${ana.apartado.id}`, {}, { "x-clave-cliente": ana.clave });
  assert.deepEqual(await estados(loteId), ["cancelado", "apartado"]);
  const r = await pedir("POST", `/${beto.apartado.id}/confirmar`, {}, { "x-clave-cliente": beto.clave });
  assert.equal(r.json.apartado.estado, "confirmado");
  assert.deepEqual(await estados(loteId), ["cancelado", "confirmado"]);
});

test("la_clave_de_otro_espacio_no_sirve", async () => {
  const [uno, otro] = [await crearLote(2), await crearLote(2)];
  const ana = (await pedir("POST", "", { loteId: uno, apodo: "Ana" })).json;
  const r = await pedir("POST", "", { loteId: otro }, { "x-clave-cliente": ana.clave });
  assert.equal(r.json.error.codigo, "cliente-no-encontrado");
  assert.deepEqual(await estados(otro), []);
});

test("la_misma_llave_en_mayusculas_es_la_misma_llave", async () => {
  const loteId = await crearLote(5);
  const llave = `abcdef-${clave()}`;
  const r = [];
  for (const k of [llave, llave.toUpperCase()]) r.push(await pedir("POST", "", { loteId, apodo: "Ana" }, { "idempotency-key": k }));
  assert.deepEqual(r.map((x) => x.estado), [201, 200]);
  assert.deepEqual(await estados(loteId), ["apartado"]);
});
