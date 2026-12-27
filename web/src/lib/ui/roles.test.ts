import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { rolDeLaDireccion, rolDeVista, vistasDelRol } from "./roles";
import { AppShell } from "./Shell";

// `tsx` compila el JSX a React.createElement; Vite no lo necesita.
Object.assign(globalThis, { React });

test("cada_rol_ve_solo_sus_vistas", () => {
  assert.deepEqual(vistasDelRol("clienta"), ["pieza", "mi-pieza", "lote"]);
  assert.deepEqual(vistasDelRol("maestra"), ["taller", "proceso", "permisos"]);
});

test("una_vista_pertenece_a_un_solo_rol", () => {
  assert.equal(rolDeVista("pieza"), "clienta");
  assert.equal(rolDeVista("mi-pieza"), "clienta");
  assert.equal(rolDeVista("taller"), "maestra");
  assert.equal(rolDeVista("proceso"), "maestra");
  assert.equal(rolDeVista("inicio"), undefined);
});

test("la_direccion_dice_el_rol_y_la_raiz_no_elige", () => {
  assert.equal(rolDeLaDireccion("/mi-pieza/abc123"), "clienta");
  assert.equal(rolDeLaDireccion("/taller"), "maestra");
  assert.equal(rolDeLaDireccion("/"), undefined);
  assert.equal(rolDeLaDireccion("/inicio"), undefined);
});

test("en_celular_la_guia_no_ocupa_lugar_y_el_rol_va_junto_a_la_marca", () => {
  const html = renderToStaticMarkup(
    React.createElement(AppShell, { entradas: [], rol: "clienta", alCambiarRol: () => {}, guia: "Guía de la vista", children: "contenido" }),
  );
  const clasesDe = (texto: string) => new RegExp(`class="([^"]*)"[^>]*>${texto}`).exec(html)?.[1].split(" ") ?? [];
  assert.ok(clasesDe("Guía de la vista").includes("hidden"));
  assert.ok(clasesDe("Guía de la vista").includes("md:block"));
  const cabecera = /<header class="([^"]*)"/.exec(html)?.[1].split(" ") ?? [];
  assert.ok(cabecera.includes("flex-wrap"));
  assert.ok(!cabecera.includes("flex-col"));
});
