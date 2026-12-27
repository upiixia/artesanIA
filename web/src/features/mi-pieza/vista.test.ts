import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { textoDelPunto, textoSinAvisos, vistaDeMiPieza, type RespuestaMiPieza } from "./vista.js";

// Los pasos y escenas salen del mismo archivo de demo que siembra la API: no se inventa nada aquí.
const demo = JSON.parse(readFileSync(new URL("../../../../demo/proceso-jarra.json", import.meta.url), "utf8"));
const pasos = demo.pasos.map((p: Record<string, unknown>) => ({
  id: p.id, titulo: p.titulo, cita: p.cita, duracionDicha: p.duracionDicha, reservado: p.reservado, escena: p.escena,
}));
const AHORA = new Date("2026-12-20T17:00:00-06:00");

type Punto = { estado: string; numero: number; total: number; pasoId: string | null; titulo: string | null; desde: string | null; confirmo: string };

function respuesta(punto: Punto, avisos: unknown[] = [], ultimaNoticia: string | null = "2026-12-12T10:00:00-06:00"): RespuestaMiPieza {
  return {
    apodo: "Lupita",
    avisos,
    piezas: [{
      apartadoId: 1, turno: 1, estado: "apartado",
      lote: {
        id: 1, estado: "abierto",
        taller: { nombre: "Taller Barro Vivo", oficio: "Cerámica mayólica", localidad: "Dolores Hidalgo, Guanajuato", ficticio: true },
        pieza: { id: 1, nombre: "Jarra azul", color: "azul", precio: 350, alturaCm: 24 },
        lugares: { total: 40, guardados: 8, paraApartar: 32, apartados: 2, disponibles: 30 },
        ocupados: [], pasoLimite: null, pasos: structuredClone(pasos), punto, ultimaNoticia, historial: [],
      },
    }],
  } as unknown as RespuestaMiPieza;
}

const SECANDO: Punto = { estado: "en-curso", numero: 3, total: 7, pasoId: "secar", titulo: "Secando a la sombra", desde: "2026-12-12T10:00:00-06:00", confirmo: "el taller" };
const PRIMERA_QUEMA: Punto = { estado: "en-curso", numero: 4, total: 7, pasoId: "primera-quema", titulo: "Primera quema", desde: "2026-12-19T09:00:00-06:00", confirmo: "el taller" };

test("muestra_paso_3_de_7_secando_a_la_sombra", () => {
  const pieza = vistaDeMiPieza(respuesta(SECANDO), AHORA)!.piezas[0];
  assert.equal(pieza.paso.texto, "Paso 3 de 7 · Secando a la sombra");
  assert.equal(pieza.desde, "desde el 12 de diciembre");
  assert.equal(pieza.confirmo, "Lo confirmó el taller");
  assert.equal(pieza.cita, "La dejo secar a la sombra como dos semanas");
  assert.equal(pieza.pasos.length, 7);
  assert.deepEqual(pieza.pasos.map((p) => p.estado), ["listo", "listo", "ahora", "pendiente", "pendiente", "pendiente", "pendiente"]);
  assert.equal(pieza.pasos[2].texto, "Secando a la sombra");
  assert.equal(pieza.pasos[3].texto, "Primera quema");
  assert.equal(pieza.escena?.fondo, "patio");
});

test("cambia_de_escena_cuando_el_taller_confirma_un_paso", () => {
  const antes = vistaDeMiPieza(respuesta(SECANDO), AHORA)!.piezas[0];
  const despues = vistaDeMiPieza(respuesta(PRIMERA_QUEMA), AHORA)!.piezas[0];
  assert.notEqual(antes.claveEscena, despues.claveEscena);
  assert.equal(despues.paso.texto, "Paso 4 de 7 · Primera quema");
  // Misma respuesta, misma clave: el reproductor no se reinicia sin motivo.
  assert.equal(vistaDeMiPieza(respuesta(SECANDO), AHORA)!.piezas[0].claveEscena, antes.claveEscena);
});

test("sin_avisos_dice_de_cuando_es_la_ultima_noticia", () => {
  assert.equal(textoSinAvisos("2026-12-11T17:00:00-06:00", AHORA), "Última noticia: hace 9 días");
  assert.equal(textoSinAvisos("2026-12-20T09:00:00-06:00", AHORA), "Última noticia: hoy");
  assert.equal(textoSinAvisos(null, AHORA), "Aún no hay noticias del taller");
  const pieza = vistaDeMiPieza(respuesta(SECANDO, [], "2026-12-11T17:00:00-06:00"), AHORA)!.piezas[0];
  assert.equal(pieza.avisos.texto, "Última noticia: hace 9 días");
  assert.equal(pieza.paso.texto, "Paso 3 de 7 · Secando a la sombra");
});

test("textos_del_punto_en_cada_estado", () => {
  assert.equal(textoDelPunto({ ...SECANDO, estado: "por-empezar", numero: 0, pasoId: null, titulo: null, desde: null }), "Todavía no empieza. El taller avisará el primer paso.");
  assert.equal(textoDelPunto({ ...SECANDO, estado: "en-pausa" }), "Terminó el paso 3 de 7: Secando a la sombra");
  assert.equal(textoDelPunto({ ...SECANDO, estado: "lista", numero: 7, pasoId: "segunda-quema", titulo: "Segunda quema" }), "Tu jarra está lista");
});

test("paso_reservado_no_muestra_titulo_ni_escena", () => {
  const reservado = { ...SECANDO, titulo: null, pasoId: "reservado-3" };
  const lote = respuesta(reservado) as { piezas: { lote: { pasos: { id: string; titulo: string | null; reservado: boolean; escena: unknown }[] } }[] };
  lote.piezas[0].lote.pasos[2] = { id: "reservado-3", titulo: null, cita: null, duracionDicha: null, reservado: true, escena: null } as never;
  const pieza = vistaDeMiPieza(lote as unknown as RespuestaMiPieza, AHORA)!.piezas[0];
  assert.equal(pieza.escena, null);
  assert.equal(pieza.pasos[2].texto, "Hay un paso que el taller prefiere guardar");
});

test("tu_jarra_lista_no_muestra_el_fuego", () => {
  const lista = { ...SECANDO, estado: "lista", numero: 7, total: 7, pasoId: "segunda-quema", titulo: "Segunda quema" };
  const pieza = vistaDeMiPieza(respuesta(lista), AHORA)!.piezas[0];
  assert.equal(pieza.paso.texto, "Tu jarra está lista");
  assert.ok(pieza.escena, "la escena de la última quema sigue viéndose");
  const componentes = pieza.escena!.capas.map((c) => c.componente);
  assert.ok(!componentes.includes("fuego"));
  assert.ok(!componentes.includes("humo"));
  assert.notEqual(pieza.escena!.luz, "fuego");
  assert.equal(pieza.ahora, 0);
});

test("la_clave_de_la_escena_de_cada_paso_no_cambia_si_la_escena_sigue_igual", () => {
  // Así lo usa ruta.tsx: el mismo objeto escena mientras la clave del paso visto no cambie.
  const primera = vistaDeMiPieza(respuesta(SECANDO), AHORA)!.piezas[0];
  const otraConsulta = vistaDeMiPieza(respuesta(SECANDO, [], "2026-12-18T10:00:00-06:00"), AHORA)!.piezas[0];
  assert.equal(otraConsulta.pasos[2].clave, primera.pasos[2].clave);
  assert.notEqual(primera.pasos[2].clave, primera.pasos[3].clave);
  // Confirmar el paso siguiente no cambia la escena del paso 4: su clave se conserva.
  const alConfirmar = vistaDeMiPieza(respuesta(PRIMERA_QUEMA), AHORA)!.piezas[0];
  assert.equal(alConfirmar.pasos[3].clave, primera.pasos[3].clave);
  assert.notEqual(alConfirmar.pasos[2].estado, primera.pasos[2].estado);
});
