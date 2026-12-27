import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { EventoPaso } from "../../../shared/reglas/reglas.js";
import { ErrorDeIa, type ReconocedorDePaso } from "./interfaces.js";
import { crearIa, elegirMotor } from "./proveedor.js";
import { proponerPaso, type LoteAInterpretar } from "./reconocer-paso.js";

const leer = (nombre: string) => JSON.parse(readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8"));
const PASOS: LoteAInterpretar["pasos"] = leer("proceso-jarra.json").pasos;
const EVENTOS: EventoPaso[] = leer("semilla.json").eventos.map(
  (e: { paso: string; tipo: EventoPaso["tipo"]; ocurrio_en: string }, i: number) =>
    ({ id: i + 1, pasoId: e.paso, tipo: e.tipo, ocurrioEn: new Date(e.ocurrio_en) }));
const LOTE: LoteAInterpretar = { pasos: PASOS, eventos: EVENTOS }; // secando a la sombra

const dice = (pasoId: string | null): ReconocedorDePaso => ({
  async reconocerPaso() {
    return { datos: { pasoId }, grabada: false };
  },
});

test("ya_meti_las_jarras_al_horno_propone_la_primera_quema", async () => {
  const r = await proponerPaso(crearIa({ motor: elegirMotor({}) }), "ya metí las jarras al horno", LOTE);
  assert.deepEqual(r.propuesta, { pasoId: "primera-quema", titulo: "Primera quema", tipo: "empezo" });
  assert.equal(r.pregunta, "¿Empezó el paso «Primera quema»?");
  assert.equal(r.grabada, true);
});

test("si_no_reconoce_el_paso_pregunta_y_no_cambia_nada", async () => {
  const antes = structuredClone(LOTE);
  const ajena = crearIa({ motor: { grabado: false, modelo: () => "prueba", llamar: async () => ({ salida: { pasoId: "volar" }, tokens: null }) } });
  // No reconoció nada, inventó un paso (con y sin el filtro del proveedor) o habló de uno que no toca.
  for (const ia of [dice(null), dice("volar"), ajena, dice("segunda-quema"), dice("amasar")]) {
    const r = await proponerPaso(ia, "no sé", LOTE);
    assert.equal(r.propuesta, null);
    assert.match(r.pregunta, /botones/);
  }
  assert.deepEqual(LOTE, antes);
});

test("el_paso_en_curso_se_propone_como_terminado", async () => {
  const r = await proponerPaso(dice("secar"), "ya se secaron", LOTE);
  assert.deepEqual([r.propuesta?.tipo, r.pregunta], ["termino", "¿Terminó el paso «Secando a la sombra»?"]);
});

test("con_la_pieza_lista_no_se_propone_nada", async () => {
  const ultimo = PASOS[PASOS.length - 1].id;
  const lista = { pasos: PASOS, eventos: [{ id: 1, pasoId: ultimo, tipo: "termino" as const, ocurrioEn: new Date() }] };
  assert.equal((await proponerPaso(dice(ultimo), "ya quedó", lista)).propuesta, null);
});

test("si_la_ia_falla_el_error_sube", async () => {
  const caida: ReconocedorDePaso = {
    async reconocerPaso() {
      throw new ErrorDeIa("no-respondio", "detalle");
    },
  };
  await assert.rejects(proponerPaso(caida, "hola", LOTE), ErrorDeIa);
});

test("una_grabacion_que_no_sirve_tambien_se_dice_grabada", async () => {
  // Con otra cantidad de pasos que la grabación, el proveedor la rechaza. Sigue siendo una respuesta grabada.
  const corto = { pasos: PASOS.slice(0, 2), eventos: [] };
  const motor = elegirMotor({});
  const r = await proponerPaso(crearIa({ motor }), "ya metí las jarras al horno", corto, motor.grabado);
  assert.deepEqual([r.propuesta, r.grabada], [null, true]);
  // Un modelo real que contestó mal no es una grabación.
  const real = crearIa({ motor: { grabado: false, modelo: () => "prueba", llamar: async () => ({ salida: { pasoId: "volar" }, tokens: null }) } });
  assert.equal((await proponerPaso(real, "no sé", corto, false)).grabada, false);
});
