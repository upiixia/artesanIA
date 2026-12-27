import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BIBLIOTECA } from "../../../../biblioteca/indice.js";
import { cuentaDelTapete, fraseDeLaCuenta, PASOS } from "./datos";
import { VistaOtroOficio } from "./Vista";

// `tsx` compila el JSX a React.createElement; Vite no lo necesita.
Object.assign(globalThis, { React });

const componentes = new Map(BIBLIOTECA.map((c) => [c.slug, c]));
const html = () => renderToStaticMarkup(React.createElement(VistaOtroOficio, { componentes }));

test("el_tapete_se_presenta_aparte_del_taller", () => {
  const vista = html();
  assert.match(vista, /<h1[^>]*>Prueba el motor con otro oficio</);
  assert.match(vista, /No es del taller de la jarra/);
  for (const insignia of ["Ejemplo ficticio", "Respuesta grabada"]) assert.match(vista, new RegExp(`>${insignia}<`));
  // Sus propios pasos, en orden, cada uno con la escena que le toca y su frase.
  assert.deepEqual(PASOS.map((p) => p.titulo), [
    "Lavar la lana", "Secar al sol", "Cardar la lana", "Hilar en la rueca", "Teñir las madejas", "Tejer en el telar", "Anudar los flecos",
  ]);
  for (const p of PASOS) assert.match(vista, new RegExp(p.titulo));
  assert.deepEqual(PASOS[3].escena.faltantes.map((f) => f.slug), ["rueca"]);
  assert.match(vista, /«Primero lavo la lana en una cubeta con agua»/);
});

test("el_porcentaje_sale_de_la_cuenta", () => {
  const cuenta = cuentaDelTapete([...componentes.keys()]);
  const vista = html();
  assert.match(vista, new RegExp(`>${cuenta.porcentaje} %<`));
  assert.ok(vista.includes(`De ${cuenta.total} dibujos, ${cuenta.deLaPiezaAnterior} son los mismos de la jarra.`));
  // Sin nada que contar no se inventa un 0 %.
  assert.equal(fraseDeLaCuenta({ total: 0, deLaPiezaAnterior: 0, soloDeLaBiblioteca: 0, nuevos: 0, porcentaje: null }), "Todavía no hay dibujos que contar.");
});
