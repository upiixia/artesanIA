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
import rutaDeComponentes from "./componentes.js";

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
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [rutaDeComponentes({ pool })] }).listen(0);
  servidor = s;
  api = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/`;
});
after(async () => {
  servidor?.close();
  await pool?.end();
  await raiz?.query(`DROP DATABASE IF EXISTS \`${base}\``);
  await raiz?.end();
});

async function pedir(ruta: string, clave: string, cuerpo?: unknown) {
  const r = await fetch(api + ruta, {
    method: cuerpo === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", "x-clave-maestro": clave },
    ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
  });
  return { estado: r.status, cuerpo: await r.json() };
}
const decidir = (id: number, decision: string, clave: string) => pedir(`componentes/${id}/decision`, clave, { decision });

/** Una visita con su copia de la demo: el paso "esmaltar" pide una tina y la sustituye con la cubeta. */
async function visita() {
  const [e] = await pool.query<ResultSetHeader>("INSERT INTO espacios (clave) VALUES (?)", [randomBytes(16).toString("hex")]);
  return { ...(await sembrar(pool, e.insertId)), espacioId: e.insertId };
}

async function tina(espacioId: number | null) {
  const datos = {
    slug: "tina-de-esmalte", tipo: "objeto", descripcion: "Tina baja de madera llena de esmalte blanco",
    etiquetas: ["tina"], ancho: 4, alto: 4, paleta: ["#000000"], cuadros: [["0000", "0000", "0000", "0000"]],
  };
  const [r] = await pool.query<ResultSetHeader>(
    "INSERT INTO componentes (slug, tipo, etiquetas, datos, origen, estado, espacio_id) VALUES (?, 'objeto', ?, ?, 'ia', 'borrador', ?)",
    [datos.slug, JSON.stringify(datos.etiquetas), JSON.stringify(datos), espacioId],
  );
  return r.insertId;
}
const renglones = async () =>
  (await pool.query<RowDataPacket[]>(
    "SELECT espacio_id, estado FROM componentes WHERE slug = 'tina-de-esmalte' ORDER BY id",
  ))[0].map((f) => [f.espacio_id, f.estado]);

test("dos_toques_a_la_vez_dejan_una_sola_copia_y_la_comun_intacta", async () => {
  const [una, otra] = [await visita(), await visita()];
  const comun = await tina(null);
  const antes = (await pedir(`procesos/${una.procesoId}/como-se-dibujo`, una.claveMaestro)).cuerpo;
  assert.equal(antes.nuevos, 1);
  assert.equal(antes.total, antes.yaExistian + 1);

  const toques = await Promise.all([decidir(comun, "aprobar", una.claveMaestro), decidir(comun, "aprobar", una.claveMaestro)]);
  assert.deepEqual(toques.map((t) => t.estado), [200, 200]);
  assert.deepEqual(toques[0].cuerpo, toques[1].cuerpo);
  assert.deepEqual(await renglones(), [[null, "borrador"], [una.espacioId, "aprobado"]]);
  const despues = (await pedir(`procesos/${una.procesoId}/como-se-dibujo`, una.claveMaestro)).cuerpo;
  assert.deepEqual([despues.dibujos[0].estado, despues.dibujos[0].sustituto, despues.total], ["aprobado", "cubeta", antes.total]);

  // La otra visita sigue con el borrador común y decide por su cuenta.
  assert.equal((await decidir(comun, "descartar", otra.claveMaestro)).estado, 200);
  assert.deepEqual(await renglones(), [[null, "borrador"], [una.espacioId, "aprobado"], [otra.espacioId, "descartado"]]);
  const sinTina = (await pedir(`procesos/${otra.procesoId}/como-se-dibujo`, otra.claveMaestro)).cuerpo;
  assert.deepEqual([sinTina.nuevos, sinTina.total, sinTina.yaExistian], [0, antes.total, antes.total]);
});

test("aprobar_y_descartar_a_la_vez_gana_uno_y_lo_de_otro_espacio_no_existe", async () => {
  const [una, otra] = [await visita(), await visita()];
  const id = await tina(una.espacioId);
  assert.equal((await decidir(id, "aprobar", otra.claveMaestro)).estado, 404);
  assert.equal((await pedir(`procesos/${una.procesoId}/como-se-dibujo`, otra.claveMaestro)).estado, 404);
  assert.equal((await decidir(id, "aprobar", una.claveMaestro.toUpperCase())).estado, 403);

  const toques = await Promise.all([decidir(id, "aprobar", una.claveMaestro), decidir(id, "descartar", una.claveMaestro)]);
  assert.deepEqual(toques.map((t) => t.estado).sort(), [200, 409]);
});
