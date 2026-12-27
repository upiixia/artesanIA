// El camino de la demo con el servidor de verdad (`index.ts`, como en `npm start`) y MySQL real.
// Necesita DATABASE_URL (un usuario que pueda crear bases de datos). Usa una base nueva y la borra al terminar.
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import mysql, { type Pool } from "mysql2/promise";
import { apagar, sigueVivo } from "./apagar.js";
import { camposDe, dondeSale } from "./privados.js";

const url = process.env.DATABASE_URL;
assert.ok(url, "Falta DATABASE_URL: esta prueba corre contra MySQL real.");
const base = `artesania_prueba_${randomBytes(5).toString("hex")}`;
let raiz: Pool;
let servidor: ChildProcess;
let api: string;
let salida = "";

const puertoLibre = () =>
  new Promise<number>((listo) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address() as AddressInfo;
      s.close(() => listo(port));
    });
  });

before(async () => {
  raiz = mysql.createPool({ uri: url, connectionLimit: 1 });
  await raiz.query(`CREATE DATABASE \`${base}\` CHARACTER SET utf8mb4`);
  const destino = new URL(url);
  destino.pathname = `/${base}`;
  const puerto = await puertoLibre();
  servidor = spawn(process.execPath, ["--import", "tsx", fileURLToPath(new URL("../index.ts", import.meta.url))], {
    env: { ...process.env, DATABASE_URL: destino.toString(), PORT: String(puerto) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const canal of [servidor.stdout!, servidor.stderr!]) canal.on("data", (d) => (salida += d));
  api = `http://127.0.0.1:${puerto}/api`;
  for (let i = 0; ; i++) {
    if (await fetch(`${api}/salud`).then((r) => r.ok, () => false)) break;
    assert.ok(sigueVivo(servidor), `El servidor murió al arrancar:\n${salida}`);
    assert.ok(i < 150 && servidor.exitCode === null, `El servidor no arrancó:\n${salida}`);
    await new Promise((r) => setTimeout(r, 100));
  }
});

after(async () => {
  await apagar(servidor);
  await raiz?.query(`DROP DATABASE IF EXISTS \`${base}\``);
  await raiz?.end();
});

/** Todo lo que se contestó sin la clave del taller: ahí no puede salir nada privado (A15). */
const publicas: string[] = [];

async function pedir(metodo: string, ruta: string, { cuerpo, ...cabeceras }: { cuerpo?: unknown; [cabecera: string]: unknown } = {}) {
  const r = await fetch(api + ruta, {
    method: metodo,
    headers: { "content-type": "application/json", ...(cabeceras as Record<string, string>) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  if (!cabeceras["x-clave-maestro"]) publicas.push(texto);
  // Sin sesión ni cuenta (A16): ninguna respuesta deja cookies.
  assert.equal(r.headers.get("set-cookie"), null);
  return { estado: r.status, etag: r.headers.get("etag") ?? "", json: texto ? JSON.parse(texto) : null };
}

async function abrirDemo() {
  const { estado, json } = await pedir("POST", "/espacios");
  assert.equal(estado, 201, `${JSON.stringify(json)}\n${salida}`);
  const loteId: number = json.lotes[0].id;
  const comoMaestra = { "x-clave-maestro": json.taller.claveMaestro as string };
  return {
    loteId,
    piezaId: json.piezas[0].id as number,
    claveEspacio: json.espacio.clave as string,
    lupita: json.clientes[0].clave as string,
    comoMaestra,
    lote: async () => (await pedir("GET", `/lotes/${loteId}`)).json,
    cuentas: async () => (await pedir("GET", `/lotes/${loteId}`, comoMaestra)).json.cuentas,
    apartar: (apodo: string) => pedir("POST", "/apartados", { cuerpo: { loteId, apodo }, "idempotency-key": randomUUID() }),
    avisar: (tipo: string) => pedir("POST", `/lotes/${loteId}/eventos`, { cuerpo: { tipo }, ...comoMaestra, "idempotency-key": randomUUID() }),
  };
}

test("el_camino_de_la_demo_pasa_de_punta_a_punta", async () => {
  const demo = await abrirDemo();
  const otraVisita = await abrirDemo();
  const comoEmpezo = await otraVisita.lote();

  // La pieza se ve sin cuenta, y el lote empieza en el paso 3 con 2 apartados y 30 lugares libres.
  const pieza = (await pedir("GET", `/piezas/${demo.piezaId}`)).json;
  assert.deepEqual([pieza.nombre, pieza.taller.ficticio, pieza.proceso.pasos.length, pieza.lote.id], ["Jarra azul", true, 7, demo.loteId]);
  const inicio = await demo.lote();
  assert.deepEqual([inicio.punto.numero, inicio.punto.pasoId, inicio.lugares.disponibles], [3, "secar", 30]);

  // A1: alguien aparta y su apodo aparece en el lote que ven los demás.
  const ana = (await demo.apartar("Ana")).json;
  assert.equal(ana.apartado.estado, "apartado");
  const conAna = await demo.lote();
  assert.ok(conAna.ocupados.some((o: { apodo: string }) => o.apodo === "Ana"));
  assert.equal(conAna.lugares.disponibles, 29);

  // A3: sin avisos, Mi pieza no avanza y dice de cuándo es la última noticia.
  const ruta = `/mi-pieza/${ana.clave}`;
  const antes = await pedir("GET", ruta);
  assert.equal(antes.json.piezas[0].lote.punto.pasoId, "secar");
  assert.equal(antes.json.piezas[0].lote.ultimaNoticia, "2026-12-12T16:00:00.000Z");
  assert.equal((await pedir("GET", ruta, { "if-none-match": antes.etag })).estado, 304);

  // A2: la maestra avisa que las jarras entraron al horno y Mi pieza cambia.
  assert.equal((await demo.avisar("empezo")).estado, 201);
  const enElHorno = await pedir("GET", ruta, { "if-none-match": antes.etag });
  assert.equal(enElHorno.estado, 200);
  assert.deepEqual([enElHorno.json.piezas[0].lote.punto.numero, enElHorno.json.piezas[0].lote.punto.pasoId], [4, "primera-quema"]);

  // A4: se equivocó. Anular regresa la pieza al paso anterior y el historial se conserva.
  assert.equal((await demo.avisar("anulado")).estado, 201);
  const { punto, historial } = (await pedir("GET", ruta)).json.piezas[0].lote;
  assert.equal(punto.pasoId, "secar");
  assert.equal(historial.length, inicio.historial.length + 2);
  assert.deepEqual(historial.slice(-2).map((e: { tipo: string; anulado: boolean }) => [e.tipo, e.anulado]), [["empezo", true], ["anulado", false]]);

  // Nadie avisa un avance sin la clave del taller.
  assert.ok((await pedir("POST", `/lotes/${demo.loteId}/eventos`, { cuerpo: { tipo: "empezo" } })).estado >= 401);

  // A17: nada de esto tocó la otra visita, y reiniciar solo borra la propia.
  assert.deepEqual(await otraVisita.lote(), comoEmpezo);
  const nueva = await pedir("POST", "/espacios/reiniciar", { "x-clave-espacio": demo.claveEspacio });
  assert.equal(nueva.estado, 201);
  assert.equal((await pedir("GET", ruta)).estado, 404);
  assert.equal((await pedir("GET", `/lotes/${demo.loteId}`)).estado, 404);
  assert.equal((await pedir("GET", `/lotes/${nueva.json.lotes[0].id}`)).json.lugares.disponibles, 30);
  assert.deepEqual(await otraVisita.lote(), comoEmpezo);
  assert.equal((await pedir("GET", `/mi-pieza/${otraVisita.lupita}`)).json.apodo, "Lupita");
});

test("con_6_se_paga_con_5_no_y_con_14_quedan_1600", async () => {
  const demo = await abrirDemo();
  const llegarA = async (cuantas: number) => {
    for (let hay = (await demo.lote()).lugares.apartados; hay < cuantas; hay++) assert.equal((await demo.apartar(`Persona ${hay}`)).estado, 201);
    const { apartadas, sePaga, libre } = await demo.cuentas();
    return { apartadas, sePaga, libre };
  };
  assert.deepEqual(await llegarA(5), { apartadas: 5, sePaga: false, libre: -200 });
  assert.deepEqual(await llegarA(6), { apartadas: 6, sePaga: true, libre: 0 });
  assert.deepEqual(await llegarA(14), { apartadas: 14, sePaga: true, libre: 1600 });

  // A6: queda un lugar y dos personas lo piden al mismo tiempo.
  await llegarA(31);
  const dos = await Promise.all([demo.apartar("Ana"), demo.apartar("Luis")]);
  assert.deepEqual(dos.map((r) => r.json.apartado.estado).sort(), ["apartado", "en-fila"]);
  const { lugares } = await demo.lote();
  assert.deepEqual([lugares.apartados, lugares.disponibles], [32, 0]);
});

test("ninguna_respuesta_publica_trae_un_dato_privado_con_otro_nombre", async () => {
  const demo = await abrirDemo();
  // Números que no salen en ningún otro lado: si aparecen, es que se escaparon.
  const [costo, libre] = [987654, 43219];
  await raiz.query(`UPDATE \`${base}\`.lotes SET costo = ? WHERE id = ?`, [costo, demo.loteId]);
  await raiz.query(`UPDATE \`${base}\`.piezas SET libre_por_pieza = ? WHERE id = ?`, [libre, demo.piezaId]);
  const deLaMaestra = await demo.cuentas();
  assert.deepEqual([deLaMaestra.costo, deLaMaestra.librePorPieza], [costo, libre]);

  const ana = await demo.apartar("Ana");
  assert.equal((await demo.avisar("empezo")).estado, 201);
  const vistas = {
    apartar: ana,
    lote: await pedir("GET", `/lotes/${demo.loteId}`),
    pieza: await pedir("GET", `/piezas/${demo.piezaId}`),
    miPieza: await pedir("GET", `/mi-pieza/${ana.json.clave}`),
    sinClave: await pedir("POST", `/lotes/${demo.loteId}/eventos`, { cuerpo: { tipo: "empezo" } }),
  };
  // Tampoco lo que se calcula con ellos, ni la clave del taller.
  const loQueLleva = [2, 3].map((n) => n * libre - costo);
  const privados = [costo, libre, ...loQueLleva, demo.comoMaestra["x-clave-maestro"]];
  for (const [vista, r] of Object.entries(vistas)) assert.deepEqual(dondeSale(r.json, privados), [], vista);
});

test("confirmar_y_cancelar_no_traen_datos_privados", async () => {
  const demo = await abrirDemo();
  const [costo, libre] = [987654, 43219];
  await raiz.query(`UPDATE \`${base}\`.lotes SET costo = ? WHERE id = ?`, [costo, demo.loteId]);
  await raiz.query(`UPDATE \`${base}\`.piezas SET libre_por_pieza = ? WHERE id = ?`, [libre, demo.piezaId]);
  const ana = (await demo.apartar("Ana")).json;
  const beto = (await demo.apartar("Beto")).json;
  const comoAna = { "x-clave-cliente": ana.clave as string };
  const vistas = {
    confirmar: await pedir("POST", `/apartados/${ana.apartado.id}/confirmar`, comoAna),
    cancelar: await pedir("DELETE", `/apartados/${ana.apartado.id}`, comoAna),
    // Con la clave de otra persona se contesta como si no existiera, sin decir nada suyo.
    ajeno: await pedir("DELETE", `/apartados/${beto.apartado.id}`, comoAna),
  };
  assert.deepEqual(Object.values(vistas).map((r) => r.estado), [200, 200, 404]);
  // Lo que se lleva con 1 a 4 apartadas, el total y lo que falta para pagar el lote.
  const calculados = [1, 2, 3, 4].flatMap((n) => [n * libre, n * libre - costo]);
  const privados = [costo, libre, ...calculados, demo.comoMaestra["x-clave-maestro"], beto.clave];
  for (const [vista, r] of Object.entries(vistas)) assert.deepEqual(dondeSale(r.json, privados), [], vista);
});

test("abrir_y_reiniciar_la_copia_solo_entregan_los_campos_permitidos", async () => {
  // Aquí la clave del taller sí sale: es la copia de quien la abre. Con los números de la semilla no se puede
  // buscar por valor (un id puede valer 200), así que se compara la lista completa de campos.
  const permitidos = [
    "clientes[].apodo", "clientes[].clave", "espacio.clave", "espacio.venceEn", "lotes[].id", "lotes[].piezaId",
    "piezas[].id", "piezas[].nombre", "taller.claveMaestro", "taller.id", "taller.nombre",
  ];
  const abierta = await pedir("POST", "/espacios");
  const reiniciada = await pedir("POST", "/espacios/reiniciar", { "x-clave-espacio": abierta.json.espacio.clave });
  assert.deepEqual([abierta.estado, reiniciada.estado], [201, 201]);
  assert.deepEqual(camposDe(abierta.json), permitidos);
  assert.deepEqual(camposDe(reiniciada.json), permitidos);
  // La copia nueva trae claves nuevas: las de antes no abren nada.
  const claves = [abierta.json.espacio.clave, abierta.json.taller.claveMaestro, ...abierta.json.clientes.map((c: { clave: string }) => c.clave)];
  assert.deepEqual(dondeSale(reiniciada.json, claves), []);
});

// Va al final: revisa todo lo que contestó el servidor en las pruebas anteriores.
test("ninguna_respuesta_publica_trae_el_costo_ni_lo_que_le_queda", () => {
  assert.ok(publicas.length > 30);
  for (const texto of publicas) assert.doesNotMatch(texto, /costo|libre_?por_?pieza|sePaga|cuentas/i);
});
