import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { citaExiste } from "../../../shared/reglas/reglas.js";
import { crearMotorGrabado, MODELO_GRABADO } from "./fakes.js";
import { ErrorDeIa, type LlamadaIa, type Motor } from "./interfaces.js";
import { crearIa, elegirMotor, registrarEnMysql, TIEMPO_MAXIMO_MS } from "./proveedor.js";

const demo = (nombre: string) => readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8");
const relato = demo("relato-jarra.txt").trim();
type PasoDemo = { id: string; titulo: string; cita: string; escena: unknown };
const proceso = JSON.parse(demo("proceso-jarra.json")) as { pasos: PasoDemo[] };
const pasos = proceso.pasos.map(({ id, titulo, cita }) => ({ id, titulo, cita }));
const tina = JSON.parse(demo("tina-de-esmalte.json"));
const DIBUJO = { slug: tina.slug, tipo: tina.tipo, descripcion: tina.descripcion, ancho: 20, alto: 11, ejemplos: [] };

const motorDe = (salida: unknown): Motor => ({
  grabado: false,
  modelo: () => "modelo-de-prueba",
  llamar: async () => ({ salida, tokens: 12 }),
});

test("sin_llave_el_proveedor_usa_el_fake_y_marca_respuesta_grabada", async () => {
  const real = motorDe({ texto: "del modelo real" });
  const conReal = (llave: string) => {
    assert.equal(llave, "llave-de-prueba");
    return real;
  };
  const audio = { audio: new Uint8Array(4), mime: "audio/webm" };

  const sinReal = [{}, { IA_API_KEY: "" }, { IA_API_KEY: "  " }, { IA_API_KEY: "llave-de-prueba", DEMO_MODE: "1" }];
  for (const variables of sinReal) {
    const r = await crearIa({ motor: elegirMotor(variables, conReal) }).transcribir(audio);
    assert.deepEqual(r, { datos: { texto: relato }, grabada: true }, JSON.stringify(variables));
  }
  // Con llave pero sin un modelo conectado tampoco se finge: sigue siendo una grabación.
  assert.equal(elegirMotor({ IA_API_KEY: "llave-de-prueba" }, null).grabado, true);

  for (const DEMO_MODE of [undefined, "", "0"]) {
    const motor = elegirMotor({ IA_API_KEY: "llave-de-prueba", DEMO_MODE }, conReal);
    assert.deepEqual(await crearIa({ motor }).transcribir(audio), { datos: { texto: "del modelo real" }, grabada: false });
  }
});

test("cada_uso_tiene_su_fake_con_respuesta_grabada", async () => {
  const filas: LlamadaIa[] = [];
  const ia = crearIa({ motor: crearMotorGrabado(), registrar: async (f) => void filas.push(f) });

  assert.equal((await ia.transcribir({ audio: new Uint8Array(1), mime: "audio/webm" })).datos.texto, relato);

  const extraidos = (await ia.extraerPasos({ relato })).datos.pasos;
  assert.deepEqual(extraidos.map((p) => p.titulo), pasos.map((p) => p.titulo));
  for (const p of extraidos) assert.ok(citaExiste(p.cita, relato), p.cita);

  const { escenas } = (await ia.dirigirEscenas({ pasos, componentes: [] })).datos;
  assert.deepEqual(escenas, proceso.pasos.map((p) => ({ pasoId: p.id, escena: p.escena })));

  assert.deepEqual((await ia.dibujarComponente(DIBUJO)).datos, tina);
  assert.equal((await ia.revisarDibujo({ png: new Uint8Array(1), descripcion: tina.descripcion })).datos.coincide, true);

  const aviso = { aviso: "ya metí las jarras al horno", pasos };
  assert.deepEqual(await ia.reconocerPaso(aviso), { datos: { pasoId: "primera-quema" }, grabada: true });

  assert.deepEqual(filas.map((f) => f.uso), [
    "transcribir", "extraer-pasos", "dirigir-escenas", "dibujar-componente", "revisar-dibujo", "reconocer-paso",
  ]);
  for (const f of filas) {
    assert.deepEqual([f.modelo, f.tokens, f.valido], [MODELO_GRABADO, null, true]);
    assert.ok(Number.isInteger(f.ms) && f.ms >= 0);
    assert.deepEqual(Object.keys(f).sort(), ["modelo", "ms", "tokens", "uso", "valido"]); // nada de lo que dijo la persona
  }
});

test("una_salida_que_no_valida_contra_el_esquema_se_rechaza", async () => {
  const filas: LlamadaIa[] = [];
  const con = (salida: unknown) => crearIa({ motor: motorDe(salida), registrar: async (f) => void filas.push(f) });
  const noValida = (detalle: RegExp) => (e: unknown) => {
    assert.ok(e instanceof ErrorDeIa);
    assert.equal(e.codigo, "no-valida");
    assert.match(e.message, detalle);
    return true;
  };

  await assert.rejects(con("<svg/>").dibujarComponente(DIBUJO), noValida(/./));
  await assert.rejects(con({ ...tina, svg: "<svg/>" }).dibujarComponente(DIBUJO), noValida(/svg/));
  // El error dice exactamente qué falló: con eso se reintenta.
  await assert.rejects(con({ ...tina, alto: 12 }).dibujarComponente(DIBUJO), noValida(/El cuadro 0 no mide 20x12/));
  await assert.rejects(con({ pasos: [] }).extraerPasos({ relato }), noValida(/pasos/));
  // Un paso que no estaba en la lista no se acepta, aunque tenga buena forma.
  await assert.rejects(con({ pasoId: "hornear-pan" }).reconocerPaso({ aviso: "x", pasos }), noValida(/hornear-pan/));
  const inventada = { escenas: [{ pasoId: "inventado", escena: proceso.pasos[0].escena }] };
  await assert.rejects(con(inventada).dirigirEscenas({ pasos, componentes: [] }), noValida(/inventado/));

  assert.deepEqual(filas.map((f) => f.valido), Array(6).fill(false));
  assert.equal(filas[0].tokens, 12);
  assert.deepEqual((await con({ pasoId: null }).reconocerPaso({ aviso: "hola", pasos })).datos, { pasoId: null });
});

test("una_llamada_que_tarda_o_falla_se_corta_y_se_registra", async () => {
  assert.equal(TIEMPO_MAXIMO_MS, 30_000);
  const filas: LlamadaIa[] = [];
  const registrar = async (f: LlamadaIa) => void filas.push(f);
  let cortada = false;
  const lento: Motor = {
    ...motorDe(null),
    llamar: (_uso, _entrada, senal) => new Promise(() => senal.addEventListener("abort", () => (cortada = true))),
  };
  await assert.rejects(
    crearIa({ motor: lento, registrar, tiempoMaximoMs: 20 }).extraerPasos({ relato }),
    (e: unknown) => e instanceof ErrorDeIa && e.codigo === "tardo-demasiado",
  );
  assert.equal(cortada, true);

  const caido: Motor = { ...motorDe(null), llamar: async () => { throw new Error("401 con el detalle del proveedor"); } };
  await assert.rejects(
    crearIa({ motor: caido, registrar }).extraerPasos({ relato }),
    (e: unknown) => e instanceof ErrorDeIa && e.codigo === "no-respondio" && !e.message.includes("detalle"),
  );
  assert.deepEqual(filas.map((f) => [f.valido, f.tokens]), [[false, null], [false, null]]);

  // Si no se pudo registrar, la respuesta llega igual.
  const sinTabla = async () => { throw new Error("no existe llamadas_ia"); };
  const ia = crearIa({ motor: crearMotorGrabado(), registrar: sinTabla });
  assert.equal((await ia.extraerPasos({ relato })).datos.pasos.length, 7);
});

test("cada_llamada_se_guarda_en_llamadas_ia", async () => {
  const consultas: [string, unknown[]][] = [];
  const base = { query: async (sql: string, valores: unknown[]) => void consultas.push([sql, valores]) };
  await registrarEnMysql(base)({ uso: "transcribir", modelo: "m", ms: 7, tokens: null, valido: true });
  assert.deepEqual(consultas, [
    ["INSERT INTO llamadas_ia (uso, modelo, ms, tokens, valido) VALUES (?, ?, ?, ?, ?)", ["transcribir", "m", 7, null, true]],
  ]);
});

test("el_motor_grabado_usa_los_ids_de_los_pasos_que_se_le_dieron", async () => {
  // Un proceso recién generado nombra sus pasos a su manera: la grabación se acomoda por orden.
  const propios = pasos.map((p, i) => ({ ...p, id: `paso-${i + 1}-${p.id}` }));
  const ia = crearIa({ motor: crearMotorGrabado() });

  const r = await ia.dirigirEscenas({ pasos: propios, componentes: [] });
  assert.equal(r.grabada, true);
  assert.deepEqual(r.datos.escenas, proceso.pasos.map((p, i) => ({ pasoId: propios[i].id, escena: p.escena })));

  // "Ya metí las jarras al horno" sigue siendo el cuarto paso, con el id que tenga en este proceso.
  const aviso = { texto: "ya metí las jarras al horno", pasos: propios };
  assert.deepEqual((await ia.reconocerPaso(aviso)).datos, { pasoId: propios[3].id });

  // Con otra cantidad de pasos no se adivina: la respuesta grabada no vale y se dice.
  await assert.rejects(ia.dirigirEscenas({ pasos: propios.slice(0, 3), componentes: [] }), (e) => e instanceof ErrorDeIa && e.codigo === "no-valida");
});

test("al_reordenar_los_pasos_cada_uno_conserva_su_escena_grabada", async () => {
  // La maestra corrige el orden: los ids son los de la grabación, en otro lugar.
  const movidos = [pasos[1], pasos[0], ...pasos.slice(2).reverse()];
  const ia = crearIa({ motor: crearMotorGrabado() });
  const { escenas } = (await ia.dirigirEscenas({ pasos: movidos, componentes: [] })).datos;
  assert.equal(escenas.length, proceso.pasos.length);
  for (const p of proceso.pasos) assert.deepEqual(escenas.find((e) => e.pasoId === p.id)?.escena, p.escena, p.id);

  // "Ya metí las jarras al horno" es la primera quema, esté en el lugar que esté.
  const aviso = { aviso: "ya metí las jarras al horno", pasos: movidos };
  assert.deepEqual((await ia.reconocerPaso(aviso)).datos, { pasoId: pasos[3].id });
});

test("con_demo_mode_el_relato_del_tapete_contesta_con_sus_propias_grabaciones", async () => {
  const lana = demo("relato-tapete.txt").trim();
  type Dicho = { titulo: string; cita: string; duracionDicha: string | null };
  const extraccion: Dicho[] = JSON.parse(demo("tapete/extraer-pasos.json")).salida.pasos;
  const direccion: { pasoId: string; escena: unknown }[] = JSON.parse(demo("tapete/dirigir-escenas.json")).salida.escenas;
  const conReal = () => assert.fail("con DEMO_MODE=1 no se crea el motor real");
  const ia = crearIa({ motor: elegirMotor({ IA_API_KEY: "llave-de-prueba", DEMO_MODE: "1" }, conReal) });

  const extraidos = await ia.extraerPasos({ relato: lana });
  assert.deepEqual(extraidos, { datos: { pasos: extraccion }, grabada: true });
  for (const p of extraidos.datos.pasos) assert.ok(citaExiste(p.cita, lana), p.cita);

  // Como los manda el proceso: con los ids grabados, con otros ids y en otro orden.
  const tejido = extraccion.map((p, i) => ({ id: direccion[i].pasoId, titulo: p.titulo, cita: p.cita }));
  assert.deepEqual((await ia.dirigirEscenas({ pasos: tejido, componentes: [] })).datos.escenas, direccion);

  const propios = tejido.map((p, i) => ({ ...p, id: `paso-${i + 1}` }));
  assert.deepEqual(
    (await ia.dirigirEscenas({ pasos: propios, componentes: [] })).datos.escenas,
    direccion.map((e, i) => ({ pasoId: propios[i].id, escena: e.escena })),
  );

  const movidos = [tejido[1], tejido[0], ...tejido.slice(2).reverse()];
  const { escenas } = (await ia.dirigirEscenas({ pasos: movidos, componentes: [] })).datos;
  for (const e of direccion) assert.deepEqual(escenas.find((x) => x.pasoId === e.pasoId), e, e.pasoId);

  // Del tapete no hay aviso ni preguntas grabadas: no se contesta con las de la cerámica ni se inventan.
  const aviso = { aviso: "ya metí las jarras al horno", pasos: tejido };
  assert.deepEqual(await ia.reconocerPaso(aviso), { datos: { pasoId: null }, grabada: true });
  const sobre = (texto: string) => ({ relato: texto, dichos: [], paginas: "", yaPreguntadas: [] });
  assert.deepEqual(await ia.generarPreguntas(sobre(lana)), { datos: { preguntas: [] }, grabada: true });
  assert.equal((await ia.generarPreguntas(sobre(relato))).datos.preguntas.length, 1);

  // Un relato que no es el del tapete sigue contestando con la jarra.
  const otro = (await ia.extraerPasos({ relato: "Hoy no conté cómo trabajo." })).datos.pasos;
  assert.deepEqual(otro.map((p) => p.titulo), pasos.map((p) => p.titulo));
});
