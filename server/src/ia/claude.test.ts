import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { crearMotorClaude, type ClienteClaude } from "./claude.js";
import { MODELO_GRABADO } from "./fakes.js";
import { ErrorDeIa, type LlamadaIa, type Uso } from "./interfaces.js";
import { MODELOS } from "./modelos.js";
import { PROMPTS } from "./prompts/indice.js";
import { crearIa, elegirMotor } from "./proveedor.js";

const demo = (nombre: string) => JSON.parse(readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8"));
const tina = demo("tina-de-esmalte.json");
const DIBUJO = { slug: tina.slug, tipo: tina.tipo, descripcion: tina.descripcion, ancho: 20, alto: 11, ejemplos: [tina] };
const PASOS = [{ id: "tornear", titulo: "Tornear", cita: "la levanto en el torno" }];

type Pedido = Parameters<ClienteClaude["create"]>[0];
type Opciones = Parameters<ClienteClaude["create"]>[1];

/** Un cliente que no usa la red: guarda lo que se le pidió y contesta lo que se le diga. */
function clienteDe(contesta: unknown, extra: object = {}) {
  const pedidos: { pedido: Pedido; opciones: Opciones }[] = [];
  const cliente = {
    async create(pedido: Pedido, opciones: Opciones) {
      pedidos.push({ pedido, opciones });
      return {
        stop_reason: "end_turn",
        content: [
          { type: "thinking", thinking: "", signature: "x" },
          { type: "text", text: typeof contesta === "string" ? contesta : JSON.stringify(contesta) },
        ],
        usage: { input_tokens: 100, output_tokens: 20, cache_creation_input_tokens: null, cache_read_input_tokens: null },
        ...extra,
      };
    },
  } as unknown as ClienteClaude;
  return { cliente, pedidos };
}

function iaDe(contesta: unknown, extra?: object) {
  const { cliente, pedidos } = clienteDe(contesta, extra);
  const filas: LlamadaIa[] = [];
  const ia = crearIa({ motor: crearMotorClaude("llave-de-prueba", { cliente }), registrar: async (f) => void filas.push(f) });
  return { ia, pedidos, filas };
}

const falla = (codigo: ErrorDeIa["codigo"], detalle = /./) => (e: unknown) => {
  assert.ok(e instanceof ErrorDeIa, String(e));
  assert.equal(e.codigo, codigo);
  assert.match(e.message, detalle);
  return true;
};

test("cada_uso_pide_a_claude_con_su_prompt_y_su_esquema", async () => {
  const escena = demo("proceso-jarra.json").pasos[0].escena;
  const casos: { uso: Exclude<Uso, "transcribir">; salida: unknown; pedir: (ia: ReturnType<typeof iaDe>["ia"]) => Promise<unknown>; dice: string }[] = [
    { uso: "extraer-pasos", salida: { pasos: [{ titulo: "Tornear", cita: "la levanto", duracionDicha: null }] },
      pedir: (ia) => ia.extraerPasos({ relato: "primero la levanto" }), dice: "primero la levanto" },
    { uso: "dirigir-escenas", salida: { escenas: [{ pasoId: "tornear", escena }] },
      pedir: (ia) => ia.dirigirEscenas({ pasos: PASOS, componentes: [] }), dice: "la levanto en el torno" },
    { uso: "dibujar-componente", salida: tina,
      pedir: (ia) => ia.dibujarComponente({ ...DIBUJO, errorAnterior: "El cuadro 0 no mide 20x11" }), dice: "El cuadro 0 no mide 20x11" },
    { uso: "revisar-dibujo", salida: { objeto: "una tina", coincide: true },
      pedir: (ia) => ia.revisarDibujo({ png: new Uint8Array([1, 2, 3]), descripcion: tina.descripcion }), dice: tina.descripcion },
    { uso: "reconocer-paso", salida: { pasoId: "tornear" },
      pedir: (ia) => ia.reconocerPaso({ aviso: "ya está en el torno", pasos: PASOS }), dice: "ya está en el torno" },
  ];
  assert.equal(new Set(casos.map((c) => PROMPTS[c.uso].texto)).size, casos.length);

  for (const { uso, salida, pedir, dice } of casos) {
    const { ia, pedidos, filas } = iaDe(salida);
    assert.deepEqual(await pedir(ia), { datos: salida, grabada: false }, uso);
    assert.equal(pedidos.length, 1);
    const { pedido, opciones } = pedidos[0];
    assert.equal(pedido.model, MODELOS[uso]);
    assert.match(String(pedido.model), /^claude-/);
    assert.equal(pedido.system, PROMPTS[uso].texto);
    assert.ok(Number.isInteger(PROMPTS[uso].version) && PROMPTS[uso].version >= 1);
    // El esquema es el de este uso: pide exactamente las mismas llaves que se validan después.
    const formato = pedido.output_config?.format as { type: string; schema: { properties: object } };
    assert.equal(formato.type, "json_schema");
    assert.deepEqual(Object.keys(formato.schema.properties).sort(), Object.keys(salida as object).sort(), uso);
    assert.equal(pedido.output_config?.effort, "low");
    // Si el modelo se niega por error, contesta otro en la misma llamada.
    assert.equal(pedido.fallbacks, "default");
    assert.deepEqual(pedido.betas, ["server-side-fallback-2026-07-01"]);
    assert.equal(opciones.signal.aborted, false);

    const bloques = pedido.messages[0].content as { type: string; text?: string; source?: unknown }[];
    assert.ok(bloques.some((b) => b.type === "text" && b.text!.includes(dice)), uso);
    const imagenes = bloques.filter((b) => b.type === "image").map((b) => b.source);
    assert.deepEqual(imagenes, uso === "revisar-dibujo" ? [{ type: "base64", media_type: "image/png", data: "AQID" }] : []);
    assert.deepEqual(filas.map((f) => [f.uso, f.modelo, f.tokens, f.valido]), [[uso, MODELOS[uso], 120, true]]);
  }
});

test("un_uso_sin_modelo_contesta_grabado_y_lo_dice", async () => {
  const { ia, pedidos, filas } = iaDe({ texto: "no debería llegar" });
  const r = await ia.transcribir({ audio: new Uint8Array(1), mime: "audio/webm" });
  assert.equal(r.grabada, true);
  assert.notEqual(r.datos.texto, "no debería llegar");
  assert.equal(pedidos.length, 0);
  assert.deepEqual(filas.map((f) => [f.modelo, f.tokens]), [[MODELO_GRABADO, null]]);

  // Vale para cualquier uso que se quede sin modelo, no solo para la voz.
  const { cliente, pedidos: otros } = clienteDe({});
  const motor = crearMotorClaude("llave-de-prueba", { cliente, modelos: { ...MODELOS, "reconocer-paso": null } });
  const pasos = [{ id: "primera-quema", titulo: "Primera quema" }];
  assert.equal((await crearIa({ motor }).reconocerPaso({ aviso: "al horno", pasos })).grabada, true);
  assert.equal(otros.length, 0);
});

test("un_dibujo_mal_medido_llega_con_su_error_exacto", async () => {
  const { ia, filas } = iaDe({ ...tina, alto: 12 });
  await assert.rejects(ia.dibujarComponente(DIBUJO), falla("no-valida", /El cuadro 0 no mide 20x12/));
  assert.deepEqual(filas.map((f) => [f.tokens, f.valido]), [[120, false]]);
});

test("si_claude_se_niega_o_se_corta_no_se_inventa_nada", async () => {
  // Se cobró igual, así que los tokens se registran. El error dice qué pasó: con eso se reintenta.
  const completa = '{"pasos":[{"titulo":"Tornear","cita":"la levanto","duracionDicha":null}]}';
  const casos: [string, string, ErrorDeIa["codigo"], RegExp][] = [
    ['{"pasos":[{"titulo":"Tor', "max_tokens", "no-valida", /se cortó/],
    [completa, "max_tokens", "no-valida", /se cortó/],
    [completa, "schema_enforcement_failed", "no-valida", /forma pedida/],
    ["no es JSON", "end_turn", "no-valida", /no es JSON/],
    [completa, "refusal", "no-respondio", /no respondió/],
    [completa, "pause_turn", "no-respondio", /no respondió/],
  ];
  for (const [texto, stop_reason, codigo, detalle] of casos) {
    const { ia, filas } = iaDe(texto, { stop_reason });
    await assert.rejects(ia.extraerPasos({ relato: "la levanto" }), falla(codigo, detalle), stop_reason);
    assert.deepEqual(filas.map((f) => [f.tokens, f.valido]), [[120, false]], stop_reason);
  }

  // Si otro modelo siguió después de una negativa, vale lo último y se cuentan todos los intentos.
  const pasos = { pasos: [{ titulo: "Tornear", cita: "la levanto", duracionDicha: null }] };
  const intento = { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 2, cache_read_input_tokens: 3 };
  const relevada = iaDe(pasos, {
    content: [{ type: "text", text: "a medias" }, { type: "fallback" }, { type: "text", text: JSON.stringify(pasos) }],
    usage: { ...intento, iterations: [{ type: "message", ...intento }, { type: "fallback_message", ...intento }] },
  });
  assert.deepEqual((await relevada.ia.extraerPasos({ relato: "la levanto" })).datos, pasos);
  assert.equal(relevada.filas[0].tokens, 40);
});

test("con_llave_y_sin_demo_mode_contesta_claude", () => {
  const motor = elegirMotor({ IA_API_KEY: "llave-de-prueba" });
  assert.equal(motor.grabado, false);
  assert.equal(motor.modelo("extraer-pasos"), MODELOS["extraer-pasos"]);
  for (const DEMO_MODE of ["1", " 1", "1 "])
    assert.equal(elegirMotor({ IA_API_KEY: "llave-de-prueba", DEMO_MODE }).grabado, true, JSON.stringify(DEMO_MODE));
});

test("cada_paso_recibe_exactamente_una_escena", async () => {
  const escena = demo("proceso-jarra.json").pasos[0].escena;
  const pasos = [...PASOS, { id: "quemar", titulo: "Quemar", cita: "la meto al horno" }];
  const dirigir = (...ids: string[]) =>
    iaDe({ escenas: ids.map((pasoId) => ({ pasoId, escena })) }).ia.dirigirEscenas({ pasos, componentes: [] });

  await assert.rejects(dirigir("tornear"), falla("no-valida", /Falta la escena de: quemar/));
  await assert.rejects(dirigir("tornear", "tornear"), falla("no-valida", /Falta la escena de: quemar/));
  await assert.rejects(dirigir("tornear", "quemar", "quemar"), falla("no-valida", /más de una escena/));
  assert.equal((await dirigir("tornear", "quemar")).datos.escenas.length, 2);
});

test("si_se_acaba_el_tiempo_se_corta_la_llamada_a_claude", async () => {
  let cortada = false;
  const cliente = {
    create: (_p: Pedido, { signal }: Opciones) => new Promise(() => signal.addEventListener("abort", () => (cortada = true))),
  } as unknown as ClienteClaude;
  const ia = crearIa({ motor: crearMotorClaude("llave-de-prueba", { cliente }), tiempoMaximoMs: 20 });
  await assert.rejects(ia.reconocerPaso({ aviso: "al horno", pasos: PASOS }), falla("tardo-demasiado"));
  assert.equal(cortada, true);
});
