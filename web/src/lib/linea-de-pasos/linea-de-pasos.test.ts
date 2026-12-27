import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { lineaDePasos, PASO_GUARDADO, sueleTardar } from "./estado";
import { LineaDePasos } from "./LineaDePasos";

// `tsx` compila el JSX a React.createElement; Vite no lo necesita.
Object.assign(globalThis, { React });

const PASOS = [
  { titulo: "Amasar el barro", duracionDicha: null, reservado: false },
  { titulo: "Levantar en el torno", duracionDicha: null, reservado: false },
  { titulo: "Secando a la sombra", duracionDicha: "como dos semanas", reservado: false },
  { titulo: null, duracionDicha: null, reservado: true },
  { titulo: "Segunda quema", duracionDicha: null, reservado: false },
];
const html = (punto: Parameters<typeof lineaDePasos>[1], viendo?: number) =>
  renderToStaticMarkup(React.createElement(LineaDePasos, { pasos: PASOS, punto, viendo, onVer: () => undefined }));

test("los_pasos_que_faltan_estan_apagados_y_no_se_abren", () => {
  const en = (estado: "por-empezar" | "en-curso" | "en-pausa" | "lista", numero: number) =>
    lineaDePasos(PASOS, { estado, numero }).map((r) => [r.estado, r.abrible]);
  assert.deepEqual(en("en-curso", 3), [["hecho", true], ["hecho", true], ["ahora", true], ["falta", false], ["falta", false]]);
  assert.deepEqual(en("en-pausa", 2), [["hecho", true], ["hecho", true], ["falta", false], ["falta", false], ["falta", false]]);
  assert.ok(en("por-empezar", 0).every(([estado, abrible]) => estado === "falta" && !abrible));
  assert.deepEqual(en("lista", 5).map(([e]) => e), Array(5).fill("hecho"));

  const vista = html({ estado: "en-curso", numero: 3 }, 1);
  assert.equal(vista.match(/<button/g)?.length, 3);
  assert.equal(vista.match(/aria-current="step"/g)?.length, 1);
  assert.equal(vista.match(/aria-pressed="true"/g)?.length, 1);
  // El que falta se lee con su nombre, pero no es un botón.
  assert.match(vista.slice(vista.lastIndexOf("</button>")), /Segunda quema/);
});

test("un_paso_reservado_no_muestra_su_escena", () => {
  // Ni terminado, ni en curso, ni con la clave del taller, que sí recibe su nombre.
  const conNombre = [{ titulo: "Mi mezcla secreta", duracionDicha: "como tres días", reservado: true }];
  for (const punto of [null, { estado: "lista" as const, numero: 1 }, { estado: "en-curso" as const, numero: 1 }]) {
    const [r] = lineaDePasos(conNombre, punto);
    assert.deepEqual([r.texto, r.abrible, r.duracion], [PASO_GUARDADO, false, null]);
  }
  const vista = html({ estado: "lista", numero: 5 });
  assert.match(vista, /Hay un paso que el taller prefiere guardar/);
  assert.equal(vista.match(/<button/g)?.length, 4);
});

test("la_duracion_dicha_se_muestra_como_suele_tardar", () => {
  const dichos = ["como dos semanas", "Tarda como 3 días.", "más o menos un mes", "de dos a tres días", "unas dos horas", "", null];
  assert.deepEqual(dichos.map(sueleTardar), [
    "suele tardar dos semanas", "suele tardar 3 días", "suele tardar un mes", "suele tardar de dos a tres días",
    "suele tardar dos horas", null, null,
  ]);
  assert.match(html({ estado: "en-curso", numero: 3 }), /suele tardar dos semanas/);
});

test("una_duracion_que_no_es_solo_un_tiempo_se_cita_con_sus_palabras", () => {
  const dichos = ["se deja dos semanas", "la dejo como dos semanas", "Depende del clima.", "tarda según el sol", "hasta que suene hueca"];
  assert.deepEqual(dichos.map(sueleTardar), [
    "el taller dice: «se deja dos semanas»", "el taller dice: «la dejo como dos semanas»", "el taller dice: «Depende del clima»",
    "el taller dice: «tarda según el sol»", "el taller dice: «hasta que suene hueca»",
  ]);
  const tiempos = ["dos o tres semanas", "entre 8 y 10 horas", "hora y media", "toda la noche", "un par de días", "medio día", "una semana y media", "1.5 horas"];
  assert.deepEqual(tiempos.map(sueleTardar), tiempos.map((t) => `suele tardar ${t}`));
});

test("sin_lote_todos_los_pasos_se_pueden_ver_y_no_se_dice_que_esten_listos", () => {
  const vista = html(null);
  assert.equal(vista.match(/<button/g)?.length, 4);
  assert.doesNotMatch(vista, /Listo|Ahora|Falta/);
});
