import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BIBLIOTECA } from "../../../../biblioteca/indice.js";
import { crearApp } from "../../../../server/src/app.js";
import { crearMotorGrabado } from "../../../../server/src/ia/fakes.js";
import { crearIa } from "../../../../server/src/ia/proveedor.js";
import { CLAVE_PRUEBA, crearAlmacenMemoria } from "../../../../server/src/proceso/almacen-memoria.js";
import { rutaProcesos } from "../../../../server/src/rutas/procesos.js";
import { crearApi } from "./api";
import { AVISO_RESERVADO, confirmacionLista, ESPERA_CONFIRMAR_MS, frases, leerDireccion, puedeAprobar, resumirPreguntas, tocarAprobacion, type Paso, type VistaProceso } from "./logica";
import { ConfirmarAprobacion, ListaDePasos, type AccionesPaso } from "./vistas";

// Los componentes del kit compilan con JSX clásico fuera de Vite: necesitan React a la vista.
(globalThis as { React?: unknown }).React = React;

const paso = (orden: number, titulo: string, cita: string, reservado = false): Paso => ({
  id: `p${orden}`, orden, titulo, cita, duracionDicha: null, reservado,
  escena: { version: 1, fondo: "taller-interior", capas: [], pieza: { aspecto: "oculta", x: 88, y: 56, copias: 1 }, luz: "interior", faltantes: [] },
});

const nada = () => undefined;
const acciones: AccionesPaso = { mover: nada, reservar: nada, quitar: nada, corregir: async () => true };
const pintarLista = (pasos: Paso[], editable = true) =>
  renderToStaticMarkup(createElement(ListaDePasos, { pasos, editable, acciones, componentes: new Map(), pieza: () => null, relato: "" }));

test("muestra_cada_paso_con_su_frase", () => {
  const html = pintarLista([
    paso(0, "Amasar el barro", "Primero amaso el barro"),
    paso(1, "Levantar en el torno", "Luego levanto la jarra"),
  ]);
  for (const texto of ["Amasar el barro", "Primero amaso el barro", "Levantar en el torno", "Luego levanto la jarra"])
    assert.ok(html.includes(texto), texto);
  assert.ok(html.includes('aria-label="Paso 1 de 2: Amasar el barro"'), "la escena del primer paso se nombra");
  assert.equal(html.match(/<canvas/g)?.length, 2, "cada paso trae su escena");
  assert.deepEqual(frases("Primero amaso. Luego levanto la jarra.\nAl final, el horno"),
    ["Primero amaso.", "Luego levanto la jarra.", "Al final, el horno"]);
});

test("un_paso_reservado_dice_que_el_taller_prefiere_guardarlo", () => {
  assert.equal(AVISO_RESERVADO, "Hay un paso que el taller prefiere guardar");
  assert.ok(pintarLista([paso(0, "Esmaltar", "la meto al esmalte", true)]).includes(AVISO_RESERVADO));
  assert.ok(!pintarLista([paso(0, "Esmaltar", "la meto al esmalte")]).includes(AVISO_RESERVADO));
});

test("aprobar_pide_confirmacion_y_congela_el_proceso", async () => {
  // El primer toque solo pregunta; hasta "confirmar" no se manda nada.
  assert.deepEqual(tocarAprobacion("listo", "aprobar"), { fase: "confirmando", enviar: false });
  assert.deepEqual(tocarAprobacion("confirmando", "cancelar"), { fase: "listo", enviar: false });
  assert.deepEqual(tocarAprobacion("listo", "confirmar"), { fase: "listo", enviar: false });
  assert.deepEqual(tocarAprobacion("confirmando", "confirmar"), { fase: "enviando", enviar: true });
  assert.deepEqual(tocarAprobacion("enviando", "confirmar"), { fase: "enviando", enviar: false });
  const dialogo = renderToStaticMarkup(createElement(ConfirmarAprobacion, { fase: "confirmando", alTocar: nada }));
  assert.match(dialogo, /ya no se puede editar/);

  // Contra la ruta real del servidor con el almacén en memoria: aprobado, ya no cambia.
  const ruta = rutaProcesos({
    almacen: crearAlmacenMemoria(), biblioteca: { aprobados: async () => BIBLIOTECA },
    ia: crearIa({ motor: crearMotorGrabado() }), grabada: true,
  });
  const servidor = crearApp({ almacen: null, dirWeb: null, rutas: [ruta] }).listen(0);
  try {
    const api = crearApi(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}`);
    const relato = "Primero amaso el barro para sacarle el aire. Luego levanto la jarra en el torno.";
    const { id } = await api.crear(CLAVE_PRUEBA, 1, relato);
    let vista: VistaProceso = await api.leer(CLAVE_PRUEBA, id);
    for (let i = 0; i < 100 && vista.estado === "generando"; i++) {
      await new Promise((ok) => setTimeout(ok, 20));
      vista = await api.leer(CLAVE_PRUEBA, id);
    }
    assert.equal(vista.grabada, true);
    assert.equal(vista.pasos.length, 2);
    assert.equal(puedeAprobar(vista), true);
    const aprobado = await api.aprobar(CLAVE_PRUEBA, id);
    assert.equal(aprobado.estado, "aprobado");
    assert.equal(puedeAprobar(aprobado), false);
    await assert.rejects(api.cambiar(CLAVE_PRUEBA, id, aprobado.pasos[0].id, { quitar: true }), /ya está aprobado/);
    const congelado = pintarLista(aprobado.pasos, false);
    assert.ok(!/Corregir|Quitar|Subir|Bajar/.test(congelado), "aprobado no ofrece cambios");
    await assert.rejects(api.leer("otra-clave", id), /no es la de este taller/);
  } finally {
    await new Promise<void>((ok) => servidor.close(() => ok()));
  }
});

test("un_doble_toque_no_confirma_la_aprobacion", () => {
  // El segundo toque del doble toque cae sobre "Sí, aprobar" justo al abrirse la pregunta: no cuenta.
  assert.equal(ESPERA_CONFIRMAR_MS, 600);
  assert.equal(confirmacionLista(1000, 1200), false, "a 200 ms de abrirse no se confirma");
  assert.equal(confirmacionLista(1000, 1599), false, "justo antes de 600 ms tampoco");
  assert.equal(confirmacionLista(1000, 1600), true, "a partir de 600 ms ya cuenta");
  assert.deepEqual(tocarAprobacion("confirmando", "confirmar", false), { fase: "confirmando", enviar: false });
  assert.deepEqual(tocarAprobacion("confirmando", "confirmar", true), { fase: "enviando", enviar: true });
  // Un toque que llega temprano no cancela ni cambia nada: la pregunta sigue abierta.
  assert.deepEqual(tocarAprobacion("confirmando", "cancelar", false), { fase: "listo", enviar: false });
});

test("la_direccion_solo_acepta_numeros_de_pieza_y_de_proceso", () => {
  assert.deepEqual(leerDireccion("?pieza=3&proceso=12"), { pieza: 3, proceso: 12 });
  assert.deepEqual(leerDireccion("?pieza=abc&proceso=-1"), { pieza: null, proceso: null });
});

test("los_pasos_sin_frase_se_dicen_en_una_sola_nota", () => {
  const pregunta = (id: number, texto: string) => ({ id, texto, estado: "pendiente" as const });
  const sinFrase = 'No encontramos en el relato la frase para "Amasar". ¿Qué se hace en ese paso? Corrígelo o quítalo.';
  const r = resumirPreguntas([pregunta(1, sinFrase), pregunta(2, sinFrase), pregunta(3, "¿Quemas dos veces?")]);
  assert.equal(r.nota, "No encontramos la frase de 2 pasos: agrégalos a mano.");
  assert.deepEqual(r.otras.map((q) => q.id), [3]);
  assert.equal(resumirPreguntas([pregunta(1, sinFrase)]).nota, "No encontramos la frase de 1 paso: agrégalo a mano.");
  assert.equal(resumirPreguntas([]).nota, null);
});

test("cada_paso_deja_a_la_vista_solo_corregir", () => {
  const html = pintarLista([paso(0, "Amasar el barro", "Primero amaso el barro")]);
  const [aLaVista, plegado] = html.split("<details");
  assert.match(aLaVista, />Corregir</);
  assert.ok(!/>(Subir|Bajar|Quitar|Guardar en secreto)</.test(aLaVista), "lo demás va plegado");
  for (const texto of ["Cambiar paso", "Subir", "Bajar", "Quitar", "Guardar en secreto"]) assert.ok(plegado.includes(`>${texto}<`), texto);
});
