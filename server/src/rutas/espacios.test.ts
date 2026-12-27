import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import mysql from "mysql2/promise";
import { crearApp } from "../app.js";
import { crearPool } from "../db/conexion.js";
import { almacenEspaciosMysql, type AlmacenEspacios, type Claves, type DatosPieza, type Espacio } from "../db/consultas-espacios.js";
import { migrar } from "../db/migrar.js";
import { sembrar } from "../db/sembrar.js";
import { limpiarVisitas, rutaEspacios } from "./espacios.js";
import { rutaPiezas } from "./piezas.js";

const leer = (nombre: string) => JSON.parse(readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8"));
const HORA = 3_600_000;

/** En memoria: cada espacio guarda su copia, hecha con demo/semilla.json, y se va con él. */
function almacenFake() {
  const { taller, pieza, lote, clientes } = leer("semilla.json");
  const reloj = { ahora: Date.parse("2026-12-26T18:00:00Z") };
  const espacios: (Espacio & { tipo: string; claves: Claves | null; pieza: DatosPieza | null })[] = [];
  const falla = { sembrar: false };
  let siguiente = 0;
  const clave = () => (++siguiente).toString(16).padStart(32, "0");
  const agregar = (tipo: string) => {
    const e = { id: ++siguiente, clave: clave(), creadoEn: new Date(reloj.ahora), tipo, claves: null, pieza: null };
    espacios.push(e);
    return e;
  };
  const borrar = (cual: (e: (typeof espacios)[number]) => boolean) => {
    const quedan = espacios.filter((e) => !cual(e));
    const cuantos = espacios.length - quedan.length;
    espacios.splice(0, espacios.length, ...quedan);
    return cuantos;
  };
  const almacen: AlmacenEspacios = {
    crear: async () => agregar("visita"),
    async sembrar(id) {
      if (falla.sembrar) throw new Error("no se pudo sembrar");
      const e = espacios.find((x) => x.id === id)!;
      const [tallerId, piezaId, loteId] = [++siguiente, ++siguiente, ++siguiente];
      e.claves = {
        taller: { id: tallerId, nombre: taller.nombre, claveMaestro: clave() },
        piezas: [{ id: piezaId, nombre: pieza.nombre }], lotes: [{ id: loteId, piezaId }],
        clientes: clientes.map((c: { apodo: string }) => ({ apodo: c.apodo, clave: clave() })),
      };
      e.pieza = {
        id: piezaId, nombre: pieza.nombre, color: pieza.color, precio: pieza.precio, librePorPieza: pieza.libre_por_pieza,
        alturaCm: pieza.altura_cm, existencias: pieza.existencias, foto: null, glb: null, etiquetaModelo: pieza.etiqueta_modelo,
        estado: pieza.estado, taller, proceso: { id: 1, version: 1, pasos: leer("proceso-jarra.json").pasos },
        lote: { id: loteId, lugares: lote.lugares, guardados: lote.guardados_puesto + lote.guardados_rotura, ocupados: 2,
          costo: lote.costo, pasoLimite: lote.paso_limite },
      };
    },
    claves: async (id) => espacios.find((e) => e.id === id)?.claves ?? null,
    visitaPorClave: async (c) => espacios.find((e) => e.clave === c && e.tipo === "visita") ?? null,
    borrarVisita: async (id) => borrar((e) => e.id === id && e.tipo === "visita") > 0,
    borrarVisitasViejas: async (horas) => borrar((e) => e.tipo === "visita" && e.creadoEn.getTime() < reloj.ahora - horas * HORA),
    pieza: async (id) => espacios.find((e) => e.pieza?.id === id)?.pieza ?? null,
  };
  return { almacen, espacios, reloj, falla, agregar };
}

const abiertos: { close(): void }[] = [];
after(() => abiertos.forEach((s) => s.close()));
function servidor(almacen: AlmacenEspacios | null) {
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [rutaEspacios({ almacen }), rutaPiezas({ almacen })] }).listen(0);
  abiertos.push(s);
  const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api`;
  return async (metodo: string, ruta: string, clave?: string) => {
    const r = await fetch(base + ruta, { method: metodo, headers: clave ? { "x-clave-espacio": clave } : {} });
    return { estado: r.status, cabeceras: r.headers, json: await r.json() };
  };
}

test("crear_un_espacio_devuelve_sus_claves", async () => {
  const { almacen } = almacenFake();
  const pedir = servidor(almacen);
  const { estado, json, cabeceras } = await pedir("POST", "/espacios");
  assert.equal(estado, 201);
  assert.match(json.espacio.clave, /^[0-9a-f]{32}$/);
  assert.equal(json.espacio.venceEn, "2026-12-28T18:00:00.000Z");
  assert.equal(json.taller.nombre, "Taller Barro Vivo");
  assert.match(json.taller.claveMaestro, /^[0-9a-f]{32}$/);
  assert.deepEqual(json.clientes.map((c: { apodo: string }) => c.apodo), ["Lupita", "Beto"]);
  assert.equal(json.lotes[0].piezaId, json.piezas[0].id);
  // Sin cookies ni sesión: nada que una ventana privada pierda, ni claves guardadas en el camino.
  assert.equal(cabeceras.get("set-cookie"), null);
  assert.equal(cabeceras.get("cache-control"), "no-store");
  // Otra visita recibe otra copia.
  const otra = (await pedir("POST", "/espacios")).json;
  assert.notEqual(otra.taller.claveMaestro, json.taller.claveMaestro);
  assert.notEqual(otra.piezas[0].id, json.piezas[0].id);
});

test("reiniciar_solo_borra_el_espacio_propio", async () => {
  const { almacen, espacios, falla, agregar } = almacenFake();
  const presentacion = agregar("presentacion");
  const pedir = servidor(almacen);
  const mia = (await pedir("POST", "/espacios")).json;
  const ajena = (await pedir("POST", "/espacios")).json;
  const nueva = await pedir("POST", "/espacios/reiniciar", mia.espacio.clave);
  assert.equal(nueva.estado, 201);
  assert.deepEqual(espacios.map((e) => e.clave), [presentacion.clave, ajena.espacio.clave, nueva.json.espacio.clave]);
  assert.equal((await pedir("GET", `/piezas/${mia.piezas[0].id}`)).estado, 404);
  assert.equal((await pedir("GET", `/piezas/${ajena.piezas[0].id}`)).estado, 200);
  // Ni sin clave, ni con una que ya no existe, ni con la de la presentación se borra algo.
  for (const clave of [undefined, mia.espacio.clave, presentacion.clave, "x"])
    assert.equal((await pedir("POST", "/espacios/reiniciar", clave)).json.error.codigo, "espacio-no-encontrado");
  assert.equal(espacios.length, 3);
  // Si la copia nueva falla, la visita conserva la suya y no queda una a medias.
  falla.sembrar = true;
  assert.equal((await pedir("POST", "/espacios/reiniciar", ajena.espacio.clave)).estado, 500);
  assert.deepEqual(espacios.map((e) => e.clave), [presentacion.clave, ajena.espacio.clave, nueva.json.espacio.clave]);
});

test("las_visitas_se_borran_a_las_48_horas_y_la_presentacion_no", async () => {
  const { almacen, espacios, reloj, agregar } = almacenFake();
  agregar("presentacion");
  agregar("visita");
  reloj.ahora += 47 * HORA;
  const joven = agregar("visita");
  const vuelta = () => new Promise((r) => setImmediate(r));
  limpiarVisitas(almacen)();
  await vuelta();
  assert.equal(espacios.length, 3);
  reloj.ahora += 2 * HORA;
  limpiarVisitas(almacen)();
  await vuelta();
  assert.deepEqual(espacios.map((e) => e.tipo), ["presentacion", "visita"]);
  assert.equal(espacios[1].id, joven.id);
});

test("la_pieza_publica_no_trae_libre_por_pieza_ni_costo", async () => {
  const { almacen, espacios } = almacenFake();
  const pedir = servidor(almacen);
  const copia = (await pedir("POST", "/espacios")).json;
  const ruta = `/piezas/${copia.piezas[0].id}`;
  const { estado, json } = await pedir("GET", ruta);
  assert.equal(estado, 200);
  assert.deepEqual([json.nombre, json.precio, json.taller.ficticio, json.proceso.pasos.length], ["Jarra azul", 350, true, 7]);
  assert.deepEqual(json.lote.lugares, { total: 40, guardados: 8, paraApartar: 32, apartados: 2, disponibles: 30 });
  const texto = JSON.stringify(json);
  assert.doesNotMatch(texto, /libre_?por_?pieza|costo|clave/i);
  for (const privado of [copia.espacio.clave, copia.taller.claveMaestro, ...copia.clientes.map((c: { clave: string }) => c.clave)])
    assert.ok(!texto.includes(privado));
  // De un paso reservado solo se sabe que existe.
  const paso = espacios[0].pieza!.proceso!.pasos[4];
  paso.reservado = true;
  const guardado = (await pedir("GET", ruta)).json.proceso.pasos[4];
  assert.deepEqual(guardado, { id: "reservado-5", titulo: null, cita: null, duracionDicha: null, reservado: true, escena: null });
});

test("una_pieza_que_no_esta_publicada_no_se_ve", async () => {
  const { almacen, espacios } = almacenFake();
  const pedir = servidor(almacen);
  const { piezas: [{ id }] } = (await pedir("POST", "/espacios")).json;
  Object.assign(espacios[0].pieza!, { proceso: null, lote: null });
  const sola = (await pedir("GET", `/piezas/${id}`)).json;
  assert.deepEqual([sola.proceso, sola.lote], [null, null]);
  espacios[0].pieza!.estado = "borrador";
  for (const cual of [id, 999, "abc", "0", "9".repeat(30)])
    assert.equal((await pedir("GET", `/piezas/${cual}`)).json.error.codigo, "pieza-no-encontrada");
  const sinBase = servidor(null);
  assert.equal((await sinBase("POST", "/espacios")).estado, 503);
  assert.equal((await sinBase("GET", "/piezas/1")).estado, 503);
});

test("un_paso_reservado_no_dice_cual_es_en_ninguna_parte", async () => {
  const { almacen, espacios } = almacenFake();
  const pedir = servidor(almacen);
  const { piezas: [{ id }] } = (await pedir("POST", "/espacios")).json;
  const { proceso, lote } = espacios[0].pieza!;
  // También cuando es el paso hasta el que se puede apartar.
  const reservado = proceso!.pasos.find((p) => p.id === lote!.pasoLimite)!;
  Object.assign(reservado, { id: "receta-de-la-abuela", reservado: true });
  lote!.pasoLimite = "receta-de-la-abuela";
  const { json } = await pedir("GET", `/piezas/${id}`);
  assert.ok(!JSON.stringify(json).includes("receta-de-la-abuela"));
  const guardado = json.proceso.pasos.find((p: { reservado: boolean }) => p.reservado);
  assert.equal(json.lote.pasoLimite, guardado.id);
  assert.equal(new Set(json.proceso.pasos.map((p: { id: string }) => p.id)).size, 7);
});

test("reiniciar_dos_veces_a_la_vez_deja_una_sola_copia", async () => {
  const { almacen, espacios } = almacenFake();
  // Los dos toques encuentran la copia vieja antes de que alguno la borre.
  let llegaron = 0, abrir = () => {};
  const juntos = new Promise<void>((r) => (abrir = r));
  const aLaVez: AlmacenEspacios = {
    ...almacen,
    async visitaPorClave(clave) {
      const e = await almacen.visitaPorClave(clave);
      if (++llegaron === 2) abrir();
      await juntos;
      return e;
    },
  };
  const pedir = servidor(aLaVez);
  const mia = (await pedir("POST", "/espacios")).json;
  const r = await Promise.all([1, 2].map(() => pedir("POST", "/espacios/reiniciar", mia.espacio.clave)));
  assert.deepEqual(r.map((x) => x.estado).sort(), [201, 409]);
  assert.equal(r.find((x) => x.estado === 409)!.json.error.codigo, "ya-se-reinicio");
  assert.deepEqual(espacios.map((e) => e.clave), [r.find((x) => x.estado === 201)!.json.espacio.clave]);
});

// Las consultas de verdad. Solo corre si hay DATABASE_URL (un usuario que pueda crear bases); usa una base nueva y la borra.
const url = process.env.DATABASE_URL;
if (url) test("las_consultas_de_espacios_funcionan_en_mysql", async () => {
  const base = `artesania_prueba_${Date.now().toString(36)}_${process.pid}`;
  const raiz = mysql.createPool({ uri: url, connectionLimit: 1 });
  await raiz.query(`CREATE DATABASE \`${base}\` CHARACTER SET utf8mb4`);
  const destino = new URL(url);
  destino.pathname = `/${base}`;
  const pool = crearPool(destino.toString())!;
  try {
    await migrar(pool);
    const almacen = almacenEspaciosMysql(pool, sembrar);
    const pedir = servidor(almacen);
    const cuantas = async (tabla: string) =>
      Number((await pool.query<mysql.RowDataPacket[]>(`SELECT COUNT(*) AS n FROM ${tabla}`))[0][0].n);

    const mia = (await pedir("POST", "/espacios")).json;
    const pieza = await pedir("GET", `/piezas/${mia.piezas[0].id}`);
    assert.equal(pieza.estado, 200);
    assert.equal(pieza.json.proceso.pasos.length, 7);

    // Un paso reservado no dice cuál es, tampoco como límite del lote.
    const limite = pieza.json.lote.pasoLimite;
    await pool.query("UPDATE pasos SET reservado = 1 WHERE slug = ?", [limite]);
    const oculta = (await pedir("GET", `/piezas/${mia.piezas[0].id}`)).json;
    assert.match(oculta.lote.pasoLimite, /^reservado-\d$/);
    assert.ok(!oculta.proceso.pasos.some((p: { id: string }) => p.id === limite));

    // Dos reinicios a la vez: queda una copia, con todo lo suyo, y nada de la anterior.
    const r = await Promise.all([1, 2].map(() => pedir("POST", "/espacios/reiniciar", mia.espacio.clave)));
    assert.equal(r.filter((x) => x.estado === 201).length, 1);
    assert.deepEqual([await cuantas("espacios"), await cuantas("talleres"), await cuantas("lotes")], [1, 1, 1]);

    // La limpieza borra la visita vieja, y ni la reciente ni el espacio de la presentación.
    const otra = (await pedir("POST", "/espacios")).json;
    await pool.query("UPDATE espacios SET creado_en = NOW(3) - INTERVAL 49 HOUR WHERE clave <> ?", [otra.espacio.clave]);
    await pool.query("INSERT INTO espacios (clave, tipo, creado_en) VALUES (?, 'presentacion', NOW(3) - INTERVAL 90 HOUR)", ["f".repeat(32)]);
    assert.equal(await almacen.borrarVisitasViejas(48), 1);
    assert.deepEqual([await cuantas("espacios"), await cuantas("talleres")], [2, 1]);
    assert.ok(await almacen.visitaPorClave(otra.espacio.clave));
    assert.equal(await almacen.visitaPorClave("f".repeat(32)), null);
  } finally {
    await pool.end();
    await raiz.query(`DROP DATABASE IF EXISTS \`${base}\``);
    await raiz.end();
  }
});

test("los_dibujos_aprobados_llegan_a_la_pieza_y_los_de_un_paso_reservado_no", async () => {
  const { almacen, espacios } = almacenFake();
  const pedir = servidor(almacen);
  const { piezas: [{ id }] } = (await pedir("POST", "/espacios")).json;
  const verDibujos = async () => (await pedir("GET", `/piezas/${id}`)).json.dibujos;
  assert.deepEqual(await verDibujos(), []);

  const dibujo = (slug: string) => ({
    slug, tipo: "herramienta" as const, descripcion: `Dibujo de ${slug}`, etiquetas: [slug], ancho: 1, alto: 1, paleta: ["#000000"], cuadros: [["0"]],
  });
  const { pasos } = espacios[0].pieza!.proceso!;
  // Uno que falta en el paso 2, otro en el 5 y uno que ninguna escena usa.
  for (const [i, slug] of [[1, "molde-de-jarra"], [4, "tina-de-esmalte"]] as const)
    pasos[i].escena = { ...(pasos[i].escena as object), faltantes: [{ slug }] };
  espacios[0].pieza!.dibujos = ["tina-de-esmalte", "molde-de-jarra", "sin-usar"].map(dibujo);
  assert.deepEqual(await verDibujos(), [dibujo("molde-de-jarra"), dibujo("tina-de-esmalte")]);

  // El nombre de un dibujo dice de qué trata el paso: con el paso reservado, no sale.
  pasos[4].reservado = true;
  assert.deepEqual(await verDibujos(), [dibujo("molde-de-jarra")]);
});
