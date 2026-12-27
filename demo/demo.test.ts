import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { Proceso } from "../shared/contratos/proceso.js";
import { citaExiste, cuentas, puntoActual, type EventoPaso } from "../shared/reglas/reglas.js";

const leer = (nombre: string) => {
  const ruta = new URL(nombre, import.meta.url);
  return existsSync(ruta) ? readFileSync(ruta, "utf8") : "";
};
const json = (nombre: string) => JSON.parse(leer(nombre) || "{}");
const BIBLIOTECA = [
  "taller-interior", "patio", "persona-sentada", "persona-de-pie", "torno", "mesa", "pincel", "repisa", "horno",
  "cubeta", "herramienta-generica", "fuego", "humo", "polvo", "gotas", "sol-y-luna",
];
const PASOS = ["amasar", "tornear", "secar", "primera-quema", "esmaltar", "pintar", "segunda-quema"];

test("el_proceso_de_la_jarra_tiene_7_pasos_y_valida", () => {
  const r = Proceso.safeParse(json("proceso-jarra.json"));
  assert.equal(r.success, true, JSON.stringify(r.error?.issues));
  assert.deepEqual(r.data!.pasos.map((p) => p.id), PASOS);
  assert.equal(r.data!.pasos[2].duracionDicha, "como dos semanas"); // es la única duración que dijo la maestra
  assert.equal(r.data!.pasos.filter((p) => p.duracionDicha).length, 1);
});

test("cada_cita_esta_en_el_relato", () => {
  const relato = leer("relato-jarra.txt").trim();
  assert.ok(leer("../IDEA.md").includes(`"${relato}"`), "el relato es el de IDEA.md §3, tal cual");
  const pasos = json("proceso-jarra.json").pasos ?? [];
  assert.equal(pasos.length, 7);
  for (const p of pasos) assert.ok(citaExiste(p.cita, relato), p.cita);
});

test("las_escenas_solo_usan_slugs_de_la_biblioteca_base", () => {
  const { pasos = [] } = json("proceso-jarra.json");
  assert.equal(pasos.length, 7);
  for (const { id, escena } of pasos) {
    const usados = [escena.fondo, ...escena.capas.map((c: { componente: string }) => c.componente),
      ...escena.faltantes.map((f: { sustituto: string }) => f.sustituto)];
    for (const slug of usados) assert.ok(BIBLIOTECA.includes(slug), `${id}: ${slug}`);
  }
});

test("la_semilla_deja_32_lugares_para_apartar_y_2_apartados", () => {
  const { etiqueta, taller, pieza, lote, eventos, clientes, apartados } = json("semilla.json");
  assert.ok(lote, "falta semilla.json");
  assert.equal(etiqueta, "Ejemplo ficticio");
  assert.deepEqual([taller.nombre, taller.ficticio], ["Taller Barro Vivo", true]);
  assert.deepEqual([pieza.altura_cm, pieza.precio, pieza.libre_por_pieza], [24, 350, 200]);
  assert.deepEqual([lote.lugares, lote.guardados_puesto, lote.guardados_rotura, lote.costo], [40, 5, 3, 1200]);
  assert.equal(lote.lugares - lote.guardados_puesto - lote.guardados_rotura, 32);
  assert.ok(PASOS.includes(lote.paso_limite));

  // Paso 3 de 7, en curso desde el 12 de diciembre, y dicho solo por los avisos del taller.
  const historial: EventoPaso[] = eventos.map((e: { paso: string; tipo: EventoPaso["tipo"]; ocurrio_en: string }, i: number) =>
    ({ id: i + 1, pasoId: e.paso, tipo: e.tipo, ocurrioEn: new Date(e.ocurrio_en) }));
  const punto = puntoActual(PASOS, historial);
  assert.deepEqual([punto.estado, punto.indice], ["en-curso", 2]);
  assert.match(eventos.at(-1).ocurrio_en, /^2026-12-12T/);
  const fechas = historial.map((e) => e.ocurrioEn.getTime());
  assert.deepEqual(fechas, [...fechas].sort((a, b) => a - b));

  assert.equal(apartados.length, 2);
  assert.deepEqual(apartados.map((a: { cliente: string }) => a.cliente), clientes.map((c: { apodo: string }) => c.apodo));
  for (const c of clientes) assert.deepEqual(Object.keys(c), ["apodo"]); // sin datos personales
  assert.equal(cuentas(lote.costo, apartados.map(() => pieza.libre_por_pieza)).sePaga, false); // aún faltan 4 para pagar el lote
});
