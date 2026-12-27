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
import rutaDeApartados from "./apartados.js";
import rutaDeAvisos from "./avisos.js";
import rutaDeFila from "./fila.js";
import rutaDeLotes from "./lotes.js";
import rutaDeMiPieza from "./mi-pieza.js";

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
  const rutas = [rutaDeApartados, rutaDeAvisos, rutaDeFila, rutaDeLotes, rutaDeMiPieza].map((crear) => crear({ pool }));
  const s = crearApp({ almacen: null, dirWeb: null, rutas }).listen(0);
  servidor = s;
  api = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/`;
});
after(async () => {
  servidor?.close();
  await pool?.end();
  await raiz?.query(`DROP DATABASE IF EXISTS \`${base}\``);
  await raiz?.end();
});

async function pedir(ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}) {
  const r = await fetch(api + ruta, {
    method: cuerpo === undefined ? "GET" : "POST", headers: { "content-type": "application/json", ...cabeceras },
    ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
  });
  return { estado: r.status, cuerpo: await r.json() };
}

/** Una copia de la demo, con la segunda quema en curso. Sin apartados nuevos: Lupita y otra persona. */
async function demo() {
  const [e] = await pool.query<ResultSetHeader>("INSERT INTO espacios (clave) VALUES (?)", [randomBytes(16).toString("hex")]);
  const d = await sembrar(pool, e.insertId);
  const maestra = { "x-clave-maestro": d.claveMaestro };
  return {
    ...d,
    enLaUltimaQuema: () =>
      pool.query("INSERT INTO eventos_paso (lote_id, paso_id, tipo, ocurrio_en) VALUES (?, 'segunda-quema', 'empezo', '2026-12-20 10:00:00')", [d.loteId]),
    avisar: async (tipo: string, llave?: string) =>
      (await pedir(`lotes/${d.loteId}/eventos`, { tipo }, { ...maestra, ...(llave && { "idempotency-key": llave }) })).estado,
    enElLote: (ruta: string, cuerpo: unknown) => pedir(`lotes/${d.loteId}/${ruta}`, cuerpo, maestra),
    avisos: async (clave: string) => (await pedir(`mi-pieza/${clave}`)).cuerpo.avisos.map((a: { texto: string }) => a.texto) as string[],
  };
}
const pedidos = async (piezaId: number) =>
  (await pool.query<RowDataPacket[]>("SELECT estado FROM avisos_pedidos WHERE pieza_id = ? ORDER BY id", [piezaId]))[0].map((p) => p.estado);

test("el_aviso_llega_a_mi_pieza_y_se_retira_si_el_taller_lo_anula", async () => {
  const d = await demo();
  await d.enLaUltimaQuema();
  const [lupita] = d.clientes;
  const { clave: carmen } = (await pedir("avisos-pedidos", { piezaId: d.piezaId, apodo: "Carmen" })).cuerpo;
  assert.deepEqual(await d.avisos(lupita.clavePrivada), []);

  // Dos toques con la misma llave avisan una sola vez.
  assert.deepEqual((await Promise.all([d.avisar("termino", "fin-1"), d.avisar("termino", "fin-1")])).sort(), [200, 201]);
  for (const c of d.clientes) assert.deepEqual(await d.avisos(c.clavePrivada), ["Tu jarra está lista"]);
  assert.match((await d.avisos(carmen))[0], /sin dueño/);
  assert.deepEqual(await pedidos(d.piezaId), ["avisado"]);

  assert.equal(await d.avisar("anulado"), 201);
  assert.deepEqual([await d.avisos(lupita.clavePrivada), await d.avisos(carmen)], [[], []]);
  assert.deepEqual(await pedidos(d.piezaId), ["pendiente"]);

  assert.equal(await d.avisar("termino"), 201);
  assert.deepEqual(await d.avisos(lupita.clavePrivada), ["Tu jarra está lista"]);
  assert.equal((await d.avisos(carmen)).length, 1);
});

test("dos_pedidos_a_la_vez_dejan_uno_y_solo_en_su_taller", async () => {
  const [d, otro] = [await demo(), await demo()];
  const conClave = { "x-clave-cliente": d.clientes[0].clavePrivada };
  const r = await Promise.all([1, 2, 3].map(() => pedir("avisos-pedidos", { piezaId: d.piezaId }, conClave)));
  for (const { estado } of r) assert.ok(estado === 200 || estado === 201, String(estado));
  assert.deepEqual(await pedidos(d.piezaId), ["pendiente"]);
  // La clave de un taller no abre nada en otro, y un pedido que no se puede guardar no deja a una persona suelta.
  assert.equal((await pedir("avisos-pedidos", { piezaId: otro.piezaId }, conClave)).estado, 404);
  const cuantos = async () => (await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM clientes"))[0][0].n;
  const antes = await cuantos();
  assert.equal((await pedir("avisos-pedidos", { piezaId: 999999, apodo: "Ana" })).estado, 404);
  assert.equal(await cuantos(), antes);
});

test("perder_o_ganar_lugar_deja_un_aviso", async () => {
  const d = await demo();
  await pool.query("UPDATE lotes SET lugares = 10 WHERE id = ?", [d.loteId]); // 2 para apartar, los dos con dueño
  const { clave: carmen } = (await pedir("apartados", { loteId: d.loteId, apodo: "Carmen" })).cuerpo;
  await pool.query("INSERT INTO eventos_paso (lote_id, paso_id, tipo, ocurrio_en) VALUES (?, 'pintar', 'empezo', '2026-12-20 10:00:00')", [d.loteId]);
  const { sinConfirmar } = (await d.enElLote("cerrar-lista", { sinConfirmar: [] })).cuerpo;
  await d.enElLote("cerrar-lista", { sinConfirmar: [sinConfirmar[0].id] });
  assert.match((await d.avisos(d.clientes[0].clavePrivada))[0], /no se confirmó/);
  assert.match((await d.avisos(carmen))[0], /Ya tienes lugar/);

  await d.enElLote("rotas", { rotas: 4 });
  assert.match((await d.avisos(carmen))[0], /Se rompieron/);
  // El mismo total otra vez no vuelve a avisar.
  await d.enElLote("rotas", { rotas: 4 });
  assert.equal((await d.avisos(carmen)).length, 2);
  assert.deepEqual(await d.avisos(d.clientes[1].clavePrivada), []);
});

test("anular_el_fin_de_un_lote_no_toca_los_avisos_de_otro_lote_de_la_misma_pieza", async () => {
  const d = await demo();
  const [lupita, otra] = d.clientes;
  // Otro lote de la misma pieza. Lupita está en los dos; la otra persona, solo en el segundo.
  const [b] = await pool.query<ResultSetHeader>(
    `INSERT INTO lotes (taller_id, pieza_id, proceso_id, lugares, guardados_puesto, guardados_rotura, costo, paso_limite)
     SELECT taller_id, pieza_id, proceso_id, lugares, guardados_puesto, guardados_rotura, costo, paso_limite FROM lotes WHERE id = ?`, [d.loteId]);
  await pool.query("DELETE FROM apartados WHERE lote_id = ? AND cliente_id = ?", [d.loteId, otra.id]);
  await pool.query("INSERT INTO apartados (lote_id, cliente_id, turno, estado) VALUES ?", [[[b.insertId, lupita.id, 1, "apartado"], [b.insertId, otra.id, 2, "apartado"]]]);
  await d.enLaUltimaQuema();
  await pool.query("INSERT INTO eventos_paso (lote_id, paso_id, tipo, ocurrio_en) VALUES (?, 'segunda-quema', 'empezo', '2026-12-20 10:00:00')", [b.insertId]);
  const enB = (tipo: string) => pedir(`lotes/${b.insertId}/eventos`, { tipo }, { "x-clave-maestro": d.claveMaestro });

  await d.avisar("termino");
  // Quien pide después del primer lote recibe su aviso con el segundo.
  const { clave: beto } = (await pedir("avisos-pedidos", { piezaId: d.piezaId, apodo: "Beto" })).cuerpo;
  assert.equal((await enB("termino")).estado, 201);
  assert.equal((await d.avisos(lupita.clavePrivada)).length, 2);

  await d.avisar("anulado");
  assert.deepEqual(await d.avisos(lupita.clavePrivada), ["Tu jarra está lista"]);
  assert.deepEqual(await d.avisos(otra.clavePrivada), ["Tu jarra está lista"]);
  assert.equal((await d.avisos(beto)).length, 1);
  assert.deepEqual(await pedidos(d.piezaId), ["avisado"]);

  await enB("anulado");
  assert.deepEqual([await d.avisos(lupita.clavePrivada), await d.avisos(otra.clavePrivada), await d.avisos(beto)], [[], [], []]);
  assert.deepEqual(await pedidos(d.piezaId), ["pendiente"]);
});

test("quien_sube_porque_otra_persona_cancela_recibe_un_aviso", async () => {
  const d = await demo();
  await pool.query("UPDATE lotes SET lugares = 10 WHERE id = ?", [d.loteId]);
  const { clave: dora } = (await pedir("apartados", { loteId: d.loteId, apodo: "Dora" })).cuerpo;
  const [[suyo]] = await pool.query<RowDataPacket[]>("SELECT id FROM apartados WHERE lote_id = ? AND cliente_id = ?", [d.loteId, d.clientes[0].id]);
  const cancelar = () => fetch(`${api}apartados/${suyo.id}`, { method: "DELETE", headers: { "x-clave-cliente": d.clientes[0].clavePrivada } });
  assert.equal((await cancelar()).status, 200);
  assert.equal((await d.avisos(dora)).length, 1);
  assert.match((await d.avisos(dora))[0], /Ya tienes lugar/);
  // Cancelar otra vez no repite el aviso, y a quien canceló por su gusto no se le avisa.
  await cancelar();
  assert.equal((await d.avisos(dora)).length, 1);
  assert.deepEqual(await d.avisos(d.clientes[0].clavePrivada), []);
});
