// La demo completa por HTTP, con las llaves puestas y sin base de datos: quien decide grabar o llamar es el código real.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { BIBLIOTECA } from "../../../biblioteca/indice.js";
import { crearApp } from "../app.js";
import { crearMotorClaude, type ClienteClaude } from "../ia/claude.js";
import type { DibujoComponente, Uso } from "../ia/interfaces.js";
import { PROMPTS } from "../ia/prompts/indice.js";
import { crearIa, elegirMotor } from "../ia/proveedor.js";
import { proponerPaso } from "../ia/reconocer-paso.js";
import { crearFuentes, type OpcionesFuentes } from "../mcp/fuentes.js";
import { almacenPreguntasEnMemoria } from "../preguntas/almacen-memoria.js";
import type { Contexto } from "../preguntas/almacen.js";
import { crearServicioPreguntas } from "../preguntas/servicio.js";
import { CLAVE_PRUEBA, crearAlmacenMemoria } from "../proceso/almacen-memoria.js";
import { crearDibujante, type AlmacenDibujos } from "../proceso/dibujos.js";
import { rutaPreguntas } from "../rutas/preguntas.js";
import { rutaProcesos } from "../rutas/procesos.js";
import { rutaTranscribir } from "../rutas/transcribir.js";
import type { Cola, Trabajo } from "../trabajos/cola.js";
import { vigilarLaRed } from "./sin-red.js";

const leer = (nombre: string) => readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8");
const grabacion = (uso: string) => JSON.parse(leer(`respuestas/${uso}.json`)).salida;
const JARRA = leer("relato-jarra.txt").trim();
const LLAVES = { IA_API_KEY: "llave-de-prueba", TAVILY_API_KEY: "llave-de-prueba" };
type Variables = Record<string, string | undefined>;

function colaMemoria(): Cola {
  const pendientes: Trabajo[] = [];
  const llaves = new Set<string>();
  return {
    async encolar(e) {
      if (llaves.has(e.llaveUnica)) return false;
      llaves.add(e.llaveUnica);
      pendientes.push({ id: llaves.size, tipo: e.tipo, entrada: structuredClone(e.entrada), intentos: 1 });
      return true;
    },
    tomar: async () => pendientes.shift() ?? null,
    terminar: async () => undefined,
    fallar: async () => undefined,
  };
}

/** Todo como en `index.ts`, con almacenes en memoria. Sin `opciones`, el motor y las fuentes son los de producción. */
async function abrir(
  t: TestContext,
  variables: Variables,
  { cliente, fuentes }: { cliente?: ClienteClaude; fuentes?: OpcionesFuentes } = {},
) {
  const motor = cliente ? elegirMotor(variables, (llave) => crearMotorClaude(llave, { cliente })) : elegirMotor(variables);
  const ia = crearIa({ motor });
  const dibujos: DibujoComponente[] = [];
  const biblioteca = { aprobados: async () => BIBLIOTECA };
  const almacen: AlmacenDibujos = {
    duenoDePieza: async () => ({ espacioId: 1, pieza: "Jarra azul" }),
    descartado: async () => false,
    galeria: () => ({
      existentes: async () => [...BIBLIOTECA, ...dibujos],
      aprobadosDe: async (tipo) => BIBLIOTECA.filter((c) => c.tipo === tipo),
      guardarBorrador: async (d) => void dibujos.push(d),
      generacionesDeHoy: async () => 0,
    }),
  };
  const procesos = crearAlmacenMemoria();
  const contextos: Contexto[] = [];
  const preguntas = crearServicioPreguntas({ almacen: almacenPreguntasEnMemoria(contextos), fuentes: crearFuentes(variables, fuentes), ia });
  const servidor = crearApp({
    almacen: null,
    dirWeb: null,
    rutas: [
      rutaProcesos({
        almacen: procesos, biblioteca, ia, grabada: motor.grabado,
        dibujante: crearDibujante({ almacen, biblioteca, cola: colaMemoria(), ia, grabada: motor.grabado, topeDiario: 10 }),
        preguntar: async (id) => {
          const p = (await procesos.leer(id))!;
          contextos.push({
            procesoId: id, piezaId: p.piezaId, estado: p.estado, relato: p.relato, pasos: p.pasos,
            oficio: "Cerámica", localidad: "Dolores Hidalgo", claveMaestro: CLAVE_PRUEBA,
          });
          await preguntas.generarParaProceso(id);
        },
      }),
      rutaPreguntas(preguntas),
      rutaTranscribir({ ia }),
    ],
  }).listen(0);
  await new Promise((listo) => servidor.once("listening", listo));
  t.after(() => new Promise((listo) => servidor.close(listo)));
  const pedir = async (ruta: string, init: RequestInit = {}) => {
    const r = await fetch(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api${ruta}`, {
      ...init, headers: { "content-type": "application/json", "x-clave-maestro": CLAVE_PRUEBA, ...init.headers },
    });
    return { estado: r.status, json: (await r.json()) as any };
  };
  return {
    ia, motor, dibujos, pedir,
    /** Lo que hace la pantalla: manda el relato y consulta hasta que `listo` o se acaba el tiempo. */
    async contar(relato: string, listo: (todo: { proceso: any; preguntas: any[] }) => boolean) {
      const { json: { id } } = await pedir("/procesos", { method: "POST", body: JSON.stringify({ piezaId: 1, relato }) });
      for (let i = 0; ; i++) {
        const proceso = (await pedir(`/procesos/${id}`)).json;
        const lista = await pedir(`/procesos/${id}/preguntas`);
        const todo = { proceso, preguntas: lista.estado === 200 ? lista.json.preguntas : [] };
        if (i === 200 || listo(todo)) return { ...todo, fuentes: (await pedir(`/procesos/${id}/fuentes`)).json.fuentes as any[] };
        await new Promise((ok) => setTimeout(ok, 10));
      }
    },
  };
}
const completo = ({ proceso, preguntas }: { proceso: any; preguntas: any[] }) =>
  proceso.estado === "borrador" && proceso.avance.faltantesSinDibujar === 0 && preguntas.length > 0;

test("con_demo_mode_no_hay_ninguna_llamada_a_la_red", async (t) => {
  const red = vigilarLaRed();
  t.after(red.quitar);
  // El vigilante sí ve una salida: si no la viera, un cero de abajo no diría nada.
  await assert.rejects(fetch("http://red-ajena.test/"));
  assert.deepEqual(red.intentos.splice(0), ["red-ajena.test:80"]);

  const demo = await abrir(t, { ...LLAVES, DEMO_MODE: "1" });
  const { proceso, preguntas } = await demo.contar(JARRA, completo);
  assert.equal(proceso.estado, "borrador");
  assert.deepEqual(proceso.pasos.map((p: any) => p.titulo), grabacion("extraer-pasos").pasos.map((p: any) => p.titulo));
  assert.ok(preguntas.length > 0);
  assert.deepEqual(demo.dibujos, [grabacion("dibujar-componente")]);
  assert.deepEqual(red.intentos, []);
});

test("toda_respuesta_grabada_llega_marcada", async (t) => {
  const demo = await abrir(t, { ...LLAVES, DEMO_MODE: "1" });
  const { proceso, preguntas, fuentes } = await demo.contar(JARRA, completo);
  assert.equal(proceso.grabada, true);
  assert.ok(preguntas.length > 0 && fuentes.length > 0);
  for (const cosa of [...preguntas, ...fuentes]) assert.equal(cosa.grabada, true, JSON.stringify(cosa));

  const lote = { pasos: proceso.pasos.map((p: any) => ({ ...p })), eventos: [] };
  const propuesta = await proponerPaso(demo.ia, "ya metí las piezas a la primera quema", lote as never, demo.motor.grabado);
  assert.equal(propuesta.grabada, true);

  // Una nota de voz: cabecera de un audio webm.
  const audio = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from("....webm"), Buffer.alloc(64)]);
  const nota = await demo.pedir("/transcribir", { method: "POST", headers: { "content-type": "audio/webm" }, body: audio });
  assert.deepEqual([nota.estado, nota.json.grabada], [200, true]);
});

test("sin_demo_mode_no_se_usan_grabaciones", async (t) => {
  const relato = "Tuesto el maguey en el horno de tierra. Lo muelo con la tahona. Lo dejo fermentar en la tina.";
  const pasos = [
    ["Tostar el maguey", "Tuesto el maguey en el horno de tierra"],
    ["Moler con la tahona", "Lo muelo con la tahona"],
    ["Fermentar", "Lo dejo fermentar en la tina"],
  ].map(([titulo, cita]) => ({ titulo, cita, duracionDicha: null }));
  const fuente = { title: "El mezcal artesanal", url: "https://oficio.test/mezcal", content: "Unos fermentan en cuero." };
  const pregunta = { texto: "Una fuente habla de fermentar en cuero. ¿Tú lo haces?", url: fuente.url };
  const usos: Uso[] = [];
  const deModelo = (uso: Uso, entrada: any): unknown => {
    if (uso === "extraer-pasos") return { pasos };
    if (uso === "generar-preguntas") return { preguntas: [pregunta] };
    if (uso === "dirigir-escenas") {
      const { escena } = grabacion("dirigir-escenas").escenas.find((e: any) => !e.escena.faltantes.length);
      return { escenas: entrada.pasos.map((p: any) => ({ pasoId: p.id, escena })) };
    }
    throw new Error(`No se esperaba ${uso}`);
  };
  const cliente: ClienteClaude = {
    async create(pedido) {
      const uso = (Object.keys(PROMPTS) as Uso[]).find((u) => PROMPTS[u as keyof typeof PROMPTS].texto === pedido.system)!;
      usos.push(uso);
      const [{ text }] = pedido.messages[0].content as { text: string }[];
      const salida = deModelo(uso, JSON.parse(text));
      return {
        stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(salida) }],
        usage: { input_tokens: 1, output_tokens: 1 },
      } as never;
    },
  };
  const crearCliente = async () => ({
    llamarHerramienta: async () => ({ content: [{ type: "text", text: JSON.stringify({ results: [fuente] }) }] }),
    cerrar: async () => undefined,
  });

  for (const DEMO_MODE of [undefined, "0"]) {
    usos.length = 0;
    const real = await abrir(t, { ...LLAVES, DEMO_MODE }, { cliente, fuentes: { crearCliente } });
    const { proceso, preguntas, fuentes } = await real.contar(relato, completo);
    assert.deepEqual(proceso.pasos.map((p: any) => p.cita), pasos.map((p) => p.cita));
    assert.equal(proceso.grabada, false);
    assert.deepEqual(preguntas.map((p) => [p.texto, p.grabada]), [[pregunta.texto, false]]);
    assert.deepEqual(fuentes, [{ titulo: fuente.title, url: fuente.url, grabada: false }]);
    assert.deepEqual([...new Set(usos)].sort(), ["dirigir-escenas", "extraer-pasos", "generar-preguntas"]);
  }

  // Si el modelo no contesta, tampoco se rellena con la jarra grabada: el relato se queda sin pasos.
  const caido: ClienteClaude = { create: async () => { throw new Error("sin servicio"); } };
  const real = await abrir(t, LLAVES, { cliente: caido, fuentes: { crearCliente } });
  const { proceso } = await real.contar(relato, ({ proceso }) => proceso.estado === "borrador");
  assert.deepEqual([proceso.estado, proceso.pasos, proceso.grabada], ["borrador", [], false]);
});
