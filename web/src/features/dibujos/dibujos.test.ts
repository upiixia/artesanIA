import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BIBLIOTECA as BASE } from "../../../../biblioteca/indice.js";
import { dibujar, type Componente } from "../../lib/motor/dibujar";
import { crearLienzo } from "../../lib/motor/lienzo";
import { aumento, conDecision, fraseComoSeDibujo, paraLaEscena, pasoDe, sinDibujo, type Biblioteca, type DibujoNuevo, type PasoVista } from "./logica";
import { FilaDibujo, VistaComoSeDibujo } from "./Vistas";

// `tsx` compila el JSX a React.createElement; Vite no lo necesita.
Object.assign(globalThis, { React });

const demo = (nombre: string) => JSON.parse(readFileSync(new URL(`../../../../demo/${nombre}`, import.meta.url), "utf8"));
const TINA = demo("tina-de-esmalte.json") as Componente;
const ESMALTAR: PasoVista = {
  id: "esmaltar", titulo: "Baño de esmalte",
  escena: demo("respuestas/dirigir-escenas.json").salida.escenas.find((e: any) => e.pasoId === "esmaltar").escena,
};
const biblioteca: Biblioteca = new Map(BASE.map((c) => [c.slug, c]));
const nuevo = (estado: DibujoNuevo["estado"]): DibujoNuevo => ({ id: 9, slug: TINA.slug, estado, sustituto: "cubeta", nuevo: true, dibujo: TINA });
const cuadro = (dibujos: DibujoNuevo[]) => {
  const lienzo = crearLienzo();
  dibujar(lienzo, ESMALTAR.escena, paraLaEscena(biblioteca, dibujos), () => null, 0);
  return lienzo.pixeles.data.join(",");
};
const fila = (dibujo: DibujoNuevo) => renderToStaticMarkup(React.createElement(FilaDibujo, {
  dibujo, paso: ESMALTAR, componentes: paraLaEscena(biblioteca, [dibujo]), enviando: null, error: null, onDecidir: () => undefined,
}));

test("aprobar_cambia_el_dibujo_sin_recargar", () => {
  const antes = [nuevo("borrador")];
  // El servidor guarda una copia del taller con otro número: se reconoce por su nombre.
  const aprobado = conDecision(antes, { id: 21, slug: TINA.slug, estado: "aprobado" });
  assert.deepEqual([aprobado[0].id, aprobado[0].estado, antes[0].estado], [21, "aprobado", "borrador"]);

  // Un borrador o un descartado no tocan la escena; aprobarlo sí la cambia, con los mismos datos en la mano.
  const conSustituto = cuadro([]);
  assert.equal(cuadro(antes), conSustituto);
  assert.equal(cuadro([nuevo("descartado")]), conSustituto);
  assert.notEqual(cuadro(aprobado), conSustituto);

  // Hero: el nuevo junto a su sustituto, con las dos decisiones. Ya decidido, no se vuelve a preguntar.
  const html = fila(antes[0]);
  assert.match(html, /El dibujo nuevo/);
  assert.match(html, /El que se usa mientras/);
  assert.deepEqual([...html.matchAll(/<button[^>]*>([^<]+)</g)].map((m) => m[1]), ["Aprobar", "Descartar"]);
  assert.match(fila(aprobado[0]), /Ya se ve en la escena/);
  assert.doesNotMatch(fila(aprobado[0]), /<button/);
});

test("un_dibujo_grabado_lo_dice_junto_al_dibujo", () => {
  const con = (grabada: boolean) => renderToStaticMarkup(React.createElement(FilaDibujo, {
    dibujo: nuevo("borrador"), paso: ESMALTAR, componentes: biblioteca, grabada, enviando: null, error: null, onDecidir: () => undefined,
  }));
  // Antes de los botones: se lee sin desplazarse y antes de decidir.
  assert.match(con(true), /Respuesta grabada.*>Aprobar</s);
  assert.doesNotMatch(con(false), /Respuesta grabada/);
});

test("como_se_dibujo_dice_los_numeros_contados", () => {
  const frase = (total: number, yaExistian: number, nuevos: number) => fraseComoSeDibujo({ total, yaExistian, nuevos });
  assert.equal(frase(14, 12, 2), "De 14 dibujos, 12 ya existían y 2 se hicieron para esta pieza.");
  assert.equal(frase(13, 12, 1), "De 13 dibujos, 12 ya existían y 1 se hizo para esta pieza.");
  assert.equal(frase(2, 1, 1), "De 2 dibujos, 1 ya existía y 1 se hizo para esta pieza.");
  assert.equal(frase(8, 8, 0), "De 8 dibujos, todos ya existían.");
  assert.equal(frase(0, 0, 0), "Todavía no hay dibujos en esta pieza.");

  const datos = { total: 13, yaExistian: 12, nuevos: 1, dibujos: [] };
  const html = renderToStaticMarkup(React.createElement(VistaComoSeDibujo, { datos, grabada: true }));
  assert.match(html, /De 13 dibujos, 12 ya existían y 1 se hizo/);
  assert.match(html, /Respuesta grabada/);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(VistaComoSeDibujo, { datos, grabada: false })), /Respuesta grabada/);
});

test("lo_que_falta_dibujar_se_dice_con_sus_palabras", () => {
  assert.deepEqual(sinDibujo([ESMALTAR, ESMALTAR], []), [TINA.descripcion]);
  assert.deepEqual(sinDibujo([ESMALTAR], [nuevo("borrador")]), []);
  assert.equal(pasoDe([ESMALTAR], TINA.slug)?.id, "esmaltar");
  assert.equal(pasoDe([ESMALTAR], "otra-cosa"), null);
});

test("un_dibujo_se_agranda_siempre_por_un_numero_entero", () => {
  assert.deepEqual([aumento(20, 11, 144), aumento(24, 40, 144), aumento(176, 112, 144)], [7, 3, 1]);
});
