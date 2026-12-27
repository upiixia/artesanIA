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
import { crearMotorGrabado } from "../ia/fakes.js";
import { crearIa, registrarEnMysql } from "../ia/proveedor.js";
import { crearFuentesFake } from "../mcp/fuentes.js";
import rutaPorDefecto, { rutaPreguntas } from "../rutas/preguntas.js";
import { almacenPreguntasMysql } from "./almacen-mysql.js";
import { crearServicioPreguntas, type ServicioPreguntas } from "./servicio.js";

const url = process.env.DATABASE_URL;
assert.ok(url, "Falta DATABASE_URL: esta prueba corre contra MySQL real.");
const base = `artesania_prueba_${randomBytes(5).toString("hex")}`;
let raiz: Pool, pool: Pool, servidor: { close(): void }, api: string, servicio: ServicioPreguntas;

before(async () => {
  raiz = mysql.createPool({ uri: url, connectionLimit: 1 });
  await raiz.query(`CREATE DATABASE \`${base}\` CHARACTER SET utf8mb4`);
  const destino = new URL(url);
  destino.pathname = `/${base}`;
  pool = mysql.createPool({ uri: destino.toString(), connectionLimit: 5, timezone: "Z" });
  await migrar(pool);
  servicio = crearServicioPreguntas({
    almacen: almacenPreguntasMysql(pool),
    fuentes: crearFuentesFake(),
    ia: crearIa({ motor: crearMotorGrabado(), registrar: registrarEnMysql(pool) }),
  });
  assert.ok(rutaPorDefecto({ pool }));
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [rutaPreguntas(servicio)] }).listen(0);
  await new Promise((listo) => s.once("listening", listo));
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

/** Una copia de la demo, con su proceso aprobado y un borrador nuevo de la misma pieza. */
async function demo() {
  const [e] = await pool.query<ResultSetHeader>("INSERT INTO espacios (clave) VALUES (?)", [randomBytes(16).toString("hex")]);
  const s = await sembrar(pool, e.insertId);
  const [[aprobado]] = await pool.query<RowDataPacket[]>("SELECT id FROM procesos WHERE pieza_id = ?", [s.piezaId]);
  const version = async (n: number) => {
    const [r] = await pool.query<ResultSetHeader>(
      "INSERT INTO procesos (pieza_id, version, relato, estado) VALUES (?, ?, 'Amaso el barro y lo quemo.', 'borrador')",
      [s.piezaId, n],
    );
    return r.insertId;
  };
  return { ...s, aprobado: aprobado.id as number, borrador: await version(2), version };
}
const renglones = async (proceso: number) =>
  (await pool.query<RowDataPacket[]>("SELECT estado, respuesta FROM preguntas WHERE proceso_id = ? ORDER BY id", [proceso]))[0]
    .map((f) => [f.estado, f.respuesta]);

test("la_pregunta_se_guarda_se_lee_y_la_primera_respuesta_gana", async () => {
  const d = await demo();
  const otro = await demo();
  const [nueva] = await servicio.generarParaProceso(d.borrador);
  const fuente = { titulo: nueva.fuenteTitulo, url: nueva.fuenteUrl };
  const pendiente = { id: nueva.id, texto: nueva.texto, fuente, estado: "pendiente", respuesta: null, grabada: true };
  assert.deepEqual(
    await pedir(`procesos/${d.borrador}/preguntas`, { clave: d.claveMaestro }),
    { estado: 200, cuerpo: { preguntas: [pendiente] } },
  );

  // Sin clave, con una falsa y con la de otro taller; el cuerpo mal hecho no se mira antes de la clave.
  const ruta = `preguntas/${nueva.id}/respuesta`;
  assert.equal((await pedir(ruta, { cuerpo: { nada: 1 } })).estado, 401);
  assert.equal((await pedir(ruta, { cuerpo: { nada: 1 }, clave: "f".repeat(32) })).estado, 403);
  const ajena = await pedir(ruta, { cuerpo: { respuesta: "no" }, clave: otro.claveMaestro });
  const inexistente = await pedir("preguntas/999999/respuesta", { cuerpo: { respuesta: "no" }, clave: otro.claveMaestro });
  assert.deepEqual(ajena, inexistente);
  assert.equal(ajena.estado, 404);
  assert.equal((await pedir(`procesos/${d.borrador}/preguntas`, { clave: otro.claveMaestro })).estado, 404);
  assert.equal((await pedir(ruta, { cuerpo: { respuesta: "  " }, clave: d.claveMaestro })).estado, 400);
  assert.equal((await pedir(ruta, { cuerpo: { respuesta: "x".repeat(401) }, clave: d.claveMaestro })).estado, 400);
  assert.deepEqual(await renglones(d.borrador), [["pendiente", null]]);

  const contestada = { ...pendiente, estado: "respondida", respuesta: "no" };
  const primera = await pedir(ruta, { cuerpo: { respuesta: "no" }, clave: d.claveMaestro });
  assert.deepEqual(primera, { estado: 200, cuerpo: { pregunta: contestada } });
  assert.deepEqual(await pedir(ruta, { cuerpo: { saltada: true }, clave: d.claveMaestro }), primera);
  assert.deepEqual(await renglones(d.borrador), [["respondida", "no"]]);
  assert.deepEqual((await pedir(`procesos/${d.borrador}/preguntas`, { clave: d.claveMaestro })).cuerpo, { preguntas: [] });
  // Ni el mismo proceso ni otra versión de la pieza la repiten.
  assert.deepEqual(await servicio.generarParaProceso(d.borrador), []);
  assert.deepEqual(await servicio.generarParaProceso(await d.version(3)), []);
});

test("saltada_se_guarda_y_dos_altas_a_la_vez_no_se_repiten", async () => {
  const d = await demo();
  const juntas = await Promise.all([1, 2, 3, 4].map(() => servicio.generarParaProceso(d.borrador)));
  assert.equal(juntas.flat().length, 1);
  const r = await pedir(`preguntas/${juntas.flat()[0].id}/respuesta`, { cuerpo: { saltada: true }, clave: d.claveMaestro });
  assert.deepEqual([r.cuerpo.pregunta.estado, r.cuerpo.pregunta.respuesta], ["saltada", null]);
  assert.deepEqual(await renglones(d.borrador), [["saltada", null]]);
});

test("las_fuentes_van_aparte_y_solo_son_publicas_si_el_proceso_esta_aprobado", async () => {
  const d = await demo();
  await servicio.generarParaProceso(d.borrador);
  await servicio.generarParaProceso(d.aprobado);
  assert.equal((await pedir(`procesos/${d.borrador}/fuentes`)).estado, 401);
  const propias = await pedir(`procesos/${d.borrador}/fuentes`, { clave: d.claveMaestro });
  assert.equal(propias.cuerpo.titulo, "Fuentes consultadas sobre el oficio");
  assert.deepEqual(propias.cuerpo.fuentes.map((f: { url: string }) => f.url), ["https://example.com/demo-quema"]);
  assert.deepEqual(await pedir(`procesos/${d.aprobado}/fuentes`), propias);
});

const nuevaDePrueba = { texto: "¿Quemas dos veces?", fuenteTitulo: "Fuente", fuenteUrl: "https://example.com/1" };

test("dos_altas_que_esperan_el_candado_ven_lo_que_guardo_la_primera", async () => {
  const d = await demo();
  const almacen = almacenPreguntasMysql(pool);
  // Se aparta la pieza para que las dos altas lleguen juntas al candado.
  const candado = await pool.getConnection();
  await candado.beginTransaction();
  await candado.query("SELECT id FROM piezas WHERE id = ? FOR UPDATE", [d.piezaId]);
  const altas = [1, 2].map(() => almacen.agregar(d.borrador, (ya) => (ya.length ? [] : [nuevaDePrueba])));
  await new Promise((listo) => setTimeout(listo, 1000));
  await candado.commit();
  candado.release();
  assert.equal((await Promise.all(altas)).flat().length, 1);
  assert.equal((await renglones(d.borrador)).length, 1);
});

test("la_pendiente_de_la_version_1_no_se_repite_en_la_2_y_al_contestar_no_quedan_iguales", async () => {
  const d = await demo();
  const almacen = almacenPreguntasMysql(pool);
  const [primera] = await servicio.generarParaProceso(d.borrador);
  const v2 = await d.version(3);
  assert.deepEqual(await servicio.generarParaProceso(v2), []);
  // La maestra ya trabaja en la versión 2: ahí sigue viendo la que quedó sin contestar.
  const pendientes = async () =>
    (await pedir(`procesos/${v2}/preguntas`, { clave: d.claveMaestro })).cuerpo.preguntas.map((p: { id: number }) => p.id);
  assert.deepEqual(await pendientes(), [primera.id]);

  // Una igual que ya estuviera guardada en otra versión se cierra junto con la contestada.
  await almacen.agregar(v2, () => [{ texto: primera.texto, fuenteTitulo: primera.fuenteTitulo, fuenteUrl: primera.fuenteUrl }]);
  await pedir(`preguntas/${primera.id}/respuesta`, { cuerpo: { saltada: true }, clave: d.claveMaestro });
  assert.deepEqual(await renglones(d.borrador), [["saltada", null]]);
  assert.deepEqual(await renglones(v2), [["saltada", null]]);
  assert.deepEqual(await pendientes(), []);
});
