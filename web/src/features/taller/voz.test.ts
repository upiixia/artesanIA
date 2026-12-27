import assert from "node:assert/strict";
import { test } from "node:test";
import type { AudioDePaso } from "../../lib/audio-paso/api.js";
import type { Lote, Paso, Punto } from "./logica.js";
import { conAudioDePaso, pasoParaVoz } from "./voz.js";

const PASOS: Paso[] = [
  { id: "amasar", titulo: "Amasar el barro", cita: null, duracionDicha: null, reservado: false },
  { id: "torno", titulo: "Levantar en el torno", cita: null, duracionDicha: null, reservado: false },
  { id: "quema", titulo: "La quema", cita: null, duracionDicha: null, reservado: true },
  { id: "secar", titulo: null, cita: null, duracionDicha: null, reservado: false },
];

function lote(punto: Partial<Punto>, pasos: Paso[] = PASOS): Lote {
  return {
    id: 7,
    estado: "abierto",
    taller: { nombre: "Taller", oficio: "barro", localidad: "Pátzcuaro", ficticio: true },
    pasos,
    punto: { estado: "por-empezar", numero: 0, total: pasos.length, pasoId: null, titulo: null, desde: null, ...punto },
    historial: [],
    lugares: { total: 4, guardados: 0, paraApartar: 0, apartados: 0, disponibles: 4 },
    ocupados: [],
  };
}

const AUDIO = (pasoId: string, subidoEn = "2026-12-20T10:00:00.000Z"): AudioDePaso => ({
  pasoId,
  url: `/api/lotes/7/pasos/${pasoId}/audio`,
  subidoEn,
});

test("ofrece la voz del paso en curso cuando el taller ya empezó uno", () => {
  const l = lote({ estado: "en-curso", numero: 2, pasoId: "torno", titulo: "Levantar en el torno", desde: "2026-12-20T09:00:00.000Z" });
  assert.deepEqual(pasoParaVoz(l), { id: "torno", titulo: "Levantar en el torno" });
});

test("ofrece la voz del siguiente paso cuando ninguno está en curso", () => {
  const l = lote({ estado: "por-empezar", numero: 1 });
  assert.deepEqual(pasoParaVoz(l), { id: "torno", titulo: "Levantar en el torno" });
});

test("no ofrece voz en un lote terminado ni en un paso reservado o sin nombre", () => {
  assert.equal(pasoParaVoz(lote({ estado: "lista", numero: 4 })), null);
  assert.equal(pasoParaVoz(lote({ estado: "en-curso", numero: 3, pasoId: "quema", titulo: "La quema" })), null);
  assert.equal(pasoParaVoz(lote({ estado: "en-curso", numero: 4, pasoId: "secar", titulo: null })), null);
});

test("conAudioDePaso pone, cambia y quita el audio solo de su paso", () => {
  const antes = [AUDIO("amasar"), AUDIO("torno")];
  const nuevo = AUDIO("torno", "2026-12-21T08:00:00.000Z");
  assert.deepEqual(conAudioDePaso(antes, "torno", nuevo), [AUDIO("amasar"), nuevo]);
  assert.deepEqual(conAudioDePaso(antes, "torno", null), [AUDIO("amasar")]);
  assert.deepEqual(conAudioDePaso([], "amasar", AUDIO("amasar")), [AUDIO("amasar")]);
});
