import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { botonDeSiempre, crearAviso, type Estado, type Pedir } from "./logica";

// tsx compila el JSX a React.createElement: se deja a la mano antes de cargar la vista.
Object.assign(globalThis, { React });

const PROPUESTA = { pasoId: "primera-quema", titulo: "Primera quema", tipo: "empezo" as const };
const INTERPRETADO = { propuesta: PROPUESTA, pregunta: "¿Empezó el paso «Primera quema»?", grabada: false };

type Llamada = { url: string; init?: RequestInit };
type Respuesta = { estado?: number; cuerpo: unknown } | "sin-red";

/** Taller de mentira: anota cada petición y contesta lo que se le puso en la fila. */
function tallerFalso(...fila: Respuesta[]) {
  const llamadas: Llamada[] = [];
  const pedir: Pedir = async (url, init) => {
    llamadas.push({ url, init });
    const sigue = fila.shift();
    if (!sigue || sigue === "sin-red") throw new TypeError("sin red");
    return new Response(JSON.stringify(sigue.cuerpo), { status: sigue.estado ?? 200 });
  };
  const eventos = () => llamadas.filter((l) => l.url.endsWith("/eventos"));
  return { pedir, llamadas, eventos };
}

function armar(taller: ReturnType<typeof tallerFalso>) {
  const estados: Estado[] = [];
  let avisados = 0;
  let llaves = 0;
  const aviso = crearAviso({
    loteId: 7,
    claveMaestro: "clave-taller",
    pedir: taller.pedir,
    nuevaLlave: () => `llave-${++llaves}`,
    alCambiar: (e) => estados.push(e),
    alConfirmar: () => avisados++,
  });
  return { aviso, estado: () => estados.at(-1) ?? { fase: "escribiendo" as const }, avisados: () => avisados };
}

const cabecera = (l: Llamada, nombre: string) => (l.init?.headers as Record<string, string>)[nombre];

test("solo_confirmar_registra_el_evento", async () => {
  const taller = tallerFalso({ cuerpo: INTERPRETADO }, { cuerpo: INTERPRETADO }, { estado: 201, cuerpo: { evento: {} } });
  const { aviso, estado, avisados } = armar(taller);

  await aviso.enviarTexto("ya metí las jarras al horno");
  assert.equal(estado().fase, "preguntando");
  assert.equal(taller.llamadas[0].url, "/api/lotes/7/interpretar");
  assert.equal(cabecera(taller.llamadas[0], "x-clave-maestro"), "clave-taller");
  assert.deepEqual(JSON.parse(String(taller.llamadas[0].init?.body)), { texto: "ya metí las jarras al horno" });
  assert.equal(taller.eventos().length, 0);

  aviso.corregir();
  assert.equal(estado().fase, "escribiendo");
  await aviso.confirmar();
  assert.equal(taller.eventos().length, 0);

  await aviso.enviarTexto("ya metí las jarras al horno");
  await Promise.all([aviso.confirmar(), aviso.confirmar()]);
  await aviso.confirmar();
  assert.equal(taller.eventos().length, 1);
  const [evento] = taller.eventos();
  assert.equal(evento.url, "/api/lotes/7/eventos");
  assert.equal(evento.init?.method, "POST");
  assert.equal(cabecera(evento, "x-clave-maestro"), "clave-taller");
  assert.ok(cabecera(evento, "idempotency-key"));
  assert.deepEqual(JSON.parse(String(evento.init?.body)), { tipo: "empezo", pasoId: "primera-quema" });
  assert.equal(estado().fase, "avisado");
  assert.equal(avisados(), 1);
});

test("reintentar_usa_la_misma_llave", async () => {
  const taller = tallerFalso({ cuerpo: INTERPRETADO }, "sin-red", { cuerpo: { evento: {} } });
  const { aviso, estado, avisados } = armar(taller);
  await aviso.enviarTexto("al horno");
  await aviso.confirmar();
  const tras = estado();
  assert.ok(tras.fase === "preguntando" && tras.error && !tras.enviando);
  assert.equal(avisados(), 0);
  await aviso.confirmar();
  const [uno, dos] = taller.eventos();
  assert.equal(cabecera(uno, "idempotency-key"), cabecera(dos, "idempotency-key"));
  assert.equal(estado().fase, "avisado");
});

test("si_el_taller_no_deja_avisar_dice_por_que_y_no_reintenta", async () => {
  const mensaje = "El paso que sigue es \"Pintar\". Los pasos van en orden.";
  const taller = tallerFalso({ cuerpo: INTERPRETADO }, { estado: 409, cuerpo: { error: { codigo: "paso-fuera-de-orden", mensaje } } });
  const { aviso, estado } = armar(taller);
  await aviso.enviarTexto("al horno");
  await aviso.confirmar();
  await aviso.confirmar();
  const tras = estado();
  assert.ok(tras.fase === "preguntando" && tras.error === mensaje && tras.sinReintento);
  assert.equal(taller.eventos().length, 1);
});

test("sin_paso_reconocido_pregunta_y_no_cambia_nada", async () => {
  const pregunta = "No supe de qué paso hablas. Elígelo con los botones.";
  const lote = { pasos: [{ id: "secar", titulo: "Secar" }, { id: "primera-quema", titulo: "Primera quema" }], punto: { estado: "en-curso", numero: 1 } };
  const taller = tallerFalso({ cuerpo: { propuesta: null, pregunta, grabada: true } }, { cuerpo: lote });
  const { aviso, estado } = armar(taller);
  await aviso.enviarTexto("hola");
  const tras = estado();
  assert.ok(tras.fase === "sin-propuesta" && tras.pregunta === pregunta && tras.grabada);
  await aviso.confirmar();
  assert.equal(taller.eventos().length, 0);
});

test("con_la_ia_apagada_quedan_los_botones_y_tambien_piden_confirmar", async () => {
  const lote = { pasos: [{ id: "secar", titulo: "Secar" }, { id: "primera-quema", titulo: "Primera quema" }], punto: { estado: "en-pausa", numero: 1 } };
  const taller = tallerFalso(
    { estado: 503, cuerpo: { error: { codigo: "sin-interpretacion", mensaje: "Ahora no se puede entender el aviso. Avisa con los botones." } } },
    { cuerpo: lote },
    { estado: 201, cuerpo: { evento: {} } },
  );
  const { aviso, estado } = armar(taller);
  await aviso.enviarTexto("al horno");
  const tras = estado();
  assert.ok(tras.fase === "sin-ia" && tras.botones.tipo === "listo");
  assert.equal(taller.llamadas[1].url, "/api/lotes/7");
  aviso.elegirBoton();
  assert.equal(estado().fase, "preguntando");
  assert.equal(taller.eventos().length, 0);
  await aviso.confirmar();
  assert.deepEqual(JSON.parse(String(taller.eventos()[0].init?.body)), { tipo: "empezo", pasoId: "primera-quema" });
});

test("el_boton_de_siempre_sigue_el_punto_del_lote", () => {
  const pasos = [{ id: "secar", titulo: "Secar" }, { id: "quemar", titulo: "Quemar" }];
  assert.deepEqual(botonDeSiempre({ pasos, punto: { estado: "por-empezar", numero: 0 } }), { pasoId: "secar", titulo: "Secar", tipo: "empezo" });
  assert.deepEqual(botonDeSiempre({ pasos, punto: { estado: "en-curso", numero: 1 } }), { pasoId: "secar", titulo: "Secar", tipo: "termino" });
  assert.deepEqual(botonDeSiempre({ pasos, punto: { estado: "en-pausa", numero: 1 } }), { pasoId: "quemar", titulo: "Quemar", tipo: "empezo" });
  assert.equal(botonDeSiempre({ pasos, punto: { estado: "lista", numero: 2 } }), null);
});

test("un_aviso_vacio_o_muy_largo_no_se_manda", async () => {
  const taller = tallerFalso();
  const { aviso, estado } = armar(taller);
  for (const texto of ["   ", "a".repeat(501)]) {
    await aviso.enviarTexto(texto);
    const tras = estado();
    assert.ok(tras.fase === "escribiendo" && tras.error);
  }
  assert.equal(taller.llamadas.length, 0);
});

test("con_respuesta_grabada_la_pantalla_lo_dice", async () => {
  const { VistaAviso } = await import("./Vista");
  const pintar = (grabada: boolean) =>
    renderToStaticMarkup(
      React.createElement(VistaAviso, {
        estado: { fase: "preguntando", propuesta: PROPUESTA, pregunta: INTERPRETADO.pregunta, grabada, llave: "k", enviando: false },
        campo: null,
        acciones: { confirmar() {}, corregir() {}, elegirBoton() {}, cargarBotones() {} },
      }),
    );
  const conGrabada = pintar(true);
  assert.match(conGrabada, /Respuesta grabada/);
  assert.match(conGrabada, /¿Empezó el paso «Primera quema»\?/);
  assert.match(conGrabada, />Confirmar</);
  assert.match(conGrabada, />No, corregir</);
  assert.doesNotMatch(pintar(false), /Respuesta grabada/);
});

test("la_pregunta_dice_de_que_lote_es", async () => {
  const { resumenDelLote } = await import("./logica");
  const pieza = { nombre: "Jarra azul" };
  assert.equal(resumenDelLote({ pieza, punto: { estado: "en-curso", numero: 3, total: 7 } }), "Lote de jarra azul · paso 3 de 7");
  assert.equal(resumenDelLote({ pieza, punto: { estado: "por-empezar", numero: 0, total: 7 } }), "Lote de jarra azul · todavía no empieza");
  assert.equal(resumenDelLote({ pieza, punto: { estado: "en-pausa", numero: 4, total: 7 } }), "Lote de jarra azul · terminó el paso 4 de 7");
  assert.equal(resumenDelLote({ pieza, punto: { estado: "lista", numero: 7, total: 7 } }), "Lote de jarra azul · ya está lista");
});

test("si_no_se_anoto_nada_el_titular_es_corto_y_el_mensaje_va_una_sola_vez", async () => {
  const { VistaAviso } = await import("./Vista");
  const mensaje = "No supe de qué paso hablas. Elígelo con los botones.";
  const html = renderToStaticMarkup(
    React.createElement(VistaAviso, {
      estado: { fase: "sin-propuesta", pregunta: mensaje, grabada: false, botones: { tipo: "listo", propuesta: PROPUESTA } },
      campo: null,
      acciones: { confirmar() {}, corregir() {}, elegirBoton() {}, cargarBotones() {} },
    }),
  );
  assert.match(html, />No se anotó nada</);
  assert.equal(html.split("No se anotó nada").length, 2);
  assert.equal(html.split(mensaje).length, 2);
});
