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
import rutaDeFila from "./fila.js";
import rutaDeLotes from "./lotes.js";
import rutaDePiezas from "./piezas.js";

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
  const rutas = [rutaDeApartados, rutaDeFila, rutaDeLotes, rutaDePiezas].map((crear) => crear({ pool }));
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

async function pedir(ruta: string, { cuerpo, clave }: { cuerpo?: unknown; clave?: string } = {}) {
  const r = await fetch(api + ruta, {
    method: cuerpo === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...(clave && { "x-clave-maestro": clave }) },
    ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
  });
  return { estado: r.status, cuerpo: await r.json() };
}

/** Una copia de la demo con 11 lugares: 3 para apartar y 2 ya apartados. */
async function demo() {
  const [e] = await pool.query<ResultSetHeader>("INSERT INTO espacios (clave) VALUES (?)", [randomBytes(16).toString("hex")]);
  const s = await sembrar(pool, e.insertId);
  await pool.query("UPDATE lotes SET lugares = 11 WHERE id = ?", [s.loteId]);
  return { ...s, apartar: (apodo: string) => pedir("apartados", { cuerpo: { loteId: s.loteId, apodo } }) };
}
const renglones = async (lote: number) =>
  (await pool.query<RowDataPacket[]>("SELECT turno, estado, resultado FROM apartados WHERE lote_id = ? ORDER BY turno", [lote]))[0]
    .map((a) => [a.turno, a.estado, a.resultado]);

test("apartar_el_lote_y_la_pieza_descuentan_las_mismas_rotas", async () => {
  const d = await demo();
  const quedan = async () => [
    (await pedir(`lotes/${d.loteId}`)).cuerpo.lugares, (await pedir(`piezas/${d.piezaId}`)).cuerpo.lote.lugares,
  ];
  const intacto = { total: 11, guardados: 8, paraApartar: 3, apartados: 2, disponibles: 1 };
  assert.deepEqual(await quedan(), [intacto, intacto]);

  // Se rompen 4: las guardadas cubren 3 y la otra es el lugar que quedaba libre. Nadie pierde el suyo.
  const r = await pedir(`lotes/${d.loteId}/rotas`, { cuerpo: { rotas: 4 }, clave: d.claveMaestro });
  assert.deepEqual([r.estado, r.cuerpo.sinPieza], [200, []]);
  const sinLugar = { total: 11, guardados: 9, paraApartar: 2, apartados: 2, disponibles: 0 };
  assert.deepEqual(await quedan(), [sinLugar, sinLugar]);
  const tercera = await d.apartar("Carmen");
  assert.deepEqual([tercera.estado, tercera.cuerpo.apartado.estado], [201, "en-fila"]);
  assert.deepEqual(tercera.cuerpo.lugares, sinLugar);

  // Con todas rotas no hay números negativos.
  await pedir(`lotes/${d.loteId}/rotas`, { cuerpo: { rotas: 11 }, clave: d.claveMaestro });
  const nada = { total: 11, guardados: 11, paraApartar: 0, apartados: 0, disponibles: 0 };
  assert.deepEqual(await quedan(), [nada, nada]);
});

test("rotas_y_lista_cerrada_quedan_guardadas_con_su_motivo", async () => {
  const d = await demo();
  for (const apodo of ["Carmen", "Rosa", "Memo"]) await d.apartar(apodo); // turno 3 con lugar; 4 y 5 en la fila
  const rotas = await pedir(`lotes/${d.loteId}/rotas`, { cuerpo: { rotas: 4 }, clave: d.claveMaestro });
  assert.deepEqual(rotas.cuerpo.sinPieza.map((a: { apodo: string }) => a.apodo), ["Carmen"]);

  await pool.query("INSERT INTO eventos_paso (lote_id, paso_id, tipo, ocurrio_en) VALUES (?, 'pintar', 'empezo', NOW(3))", [d.loteId]);
  const { sinConfirmar } = (await pedir(`lotes/${d.loteId}/fila`, { clave: d.claveMaestro })).cuerpo;
  assert.equal(sinConfirmar.length, 2);

  // Dos toques a la vez: solo uno mueve la fila.
  const cerrar = () => pedir(`lotes/${d.loteId}/cerrar-lista`, { cuerpo: { sinConfirmar: [sinConfirmar[1].id] }, clave: d.claveMaestro });
  const toques = await Promise.all([cerrar(), cerrar()]);
  assert.deepEqual(toques.map((t) => t.cuerpo.subieron.length).sort(), [0, 1]);
  assert.deepEqual(await renglones(d.loteId), [
    [1, "apartado", null], [2, "cancelado", "no-confirmo"], [3, "cancelado", "se-rompio"], [4, "apartado", null], [5, "en-fila", null],
  ]);
});

test("la_migracion_de_rotas_se_puede_terminar_si_se_corto", async () => {
  // La columna ya está, pero el arranque se cortó antes de anotarla.
  await pool.query("DELETE FROM migraciones WHERE nombre LIKE '002%'");
  assert.deepEqual(await migrar(pool), ["002-rotas"]);
  assert.deepEqual(await migrar(pool), []);
});
