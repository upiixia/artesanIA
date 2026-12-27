import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { enlaceSeguro, procesoDeLaDireccion, type Pregunta } from "./logica";
import { PreguntasDelProceso } from "./PreguntasDelProceso";
import { VistaFuentes, VistaPregunta } from "./Vistas";

// `tsx` compila el JSX a React.createElement; Vite no lo necesita.
Object.assign(globalThis, { React });

const PREGUNTA: Pregunta = {
  id: 7, texto: "Una fuente describe dos quemas. ¿Tú también quemas dos veces?", grabada: false,
  fuente: { titulo: "La cerámica vidriada", url: "https://www.oficio.test/ceramica" },
};
const ver = (pregunta: Pregunta) =>
  renderToStaticMarkup(React.createElement(VistaPregunta, { pregunta, numero: 1, total: 2, enviando: false, error: null, onResponder: () => undefined }));

test("la_pregunta_muestra_su_fuente_con_enlace", () => {
  const html = ver(PREGUNTA);
  assert.match(html, /¿Tú también quemas dos veces\?/);
  assert.match(html, /<a href="https:\/\/www\.oficio\.test\/ceramica" target="_blank" rel="noopener noreferrer"[^>]*>La cerámica vidriada/);
  assert.match(html, /oficio\.test, se abre en otra pestaña/);
  for (const opcion of ["Guardar respuesta", "No lo hago así", "Saltar"]) assert.match(html, new RegExp(opcion));
  assert.doesNotMatch(html, /Respuesta grabada/);
  assert.match(ver({ ...PREGUNTA, grabada: true }), /Respuesta grabada/);

  // Una fuente ajena no puede meter un enlace que ejecute algo: se ve su título, sin enlace.
  const mala = ver({ ...PREGUNTA, fuente: { titulo: "Página", url: "javascript:alert(1)" } });
  assert.match(mala, /Página/);
  assert.doesNotMatch(mala, /<a |javascript:/);
  assert.equal(enlaceSeguro("data:text/html,x"), null);
});

test("sin_preguntas_no_se_ve_la_seccion", async () => {
  // Mientras carga dentro de otra pantalla tampoco ocupa lugar.
  const props = { procesoId: 1, clave: "c" };
  assert.equal(renderToStaticMarkup(React.createElement(PreguntasDelProceso, props)), "");
  assert.equal(renderToStaticMarkup(React.createElement(VistaFuentes, { titulo: "Fuentes consultadas sobre el oficio", fuentes: [] })), "");
});

test("las_fuentes_se_ven_aparte_de_lo_que_dijo_el_taller", () => {
  const html = renderToStaticMarkup(React.createElement(VistaFuentes, {
    titulo: "Fuentes consultadas sobre el oficio", fuentes: [{ titulo: "Barro", url: "https://oficio.test/b", grabada: true }],
  }));
  assert.match(html, /Fuentes consultadas sobre el oficio/);
  assert.match(html, /no lo dijo el taller/);
  assert.match(html, /Respuesta grabada/);
});

test("una_pregunta_sin_fuente_no_ofrece_si_o_no", () => {
  const html = ver({ ...PREGUNTA, fuente: null });
  assert.doesNotMatch(html, /Lo leímos en|No lo hago así|Sí, así/);
  assert.match(html, /Saltar/);
});

test("el_proceso_sale_de_la_direccion", () => {
  assert.deepEqual(["/preguntas/12", "/preguntas", "/preguntas/0", "/preguntas/x1"].map(procesoDeLaDireccion), [12, null, null, null]);
});
