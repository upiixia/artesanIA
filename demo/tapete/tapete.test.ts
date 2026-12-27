import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { BIBLIOTECA } from "../../biblioteca/indice.js";
import type { Escena } from "../../server/src/proceso/almacen.js";
import { crearAlmacenMemoria } from "../../server/src/proceso/almacen-memoria.js";
import { crearProceso, generarProceso, leerProceso } from "../../server/src/proceso/servicio.js";
import type { Motor } from "../../server/src/ia/interfaces.js";
import { crearIa } from "../../server/src/ia/proveedor.js";
import { Proceso } from "../../shared/contratos/proceso.js";
import { contarReutilizados } from "./contar.js";

const leer = (nombre: string) => {
  const ruta = new URL(nombre, import.meta.url);
  return existsSync(ruta) ? readFileSync(ruta, "utf8") : "";
};
const json = (nombre: string) => JSON.parse(leer(nombre) || "{}");
const jarra: { id: string; titulo: string; escena: Escena }[] = json("../proceso-jarra.json").pasos;

/** El camino real, del relato a los pasos con escena. Solo la IA contesta con la grabación del tapete. */
async function generarTapete() {
  const ofrecidos = new Set<string>();
  const motor: Motor = {
    grabado: true,
    modelo: () => "respuesta-grabada",
    llamar: async (uso, entrada) => {
      for (const c of (entrada as { componentes?: { slug: string }[] }).componentes ?? []) ofrecidos.add(c.slug);
      return { salida: json(`${uso}.json`).salida, tokens: null };
    },
  };
  const deps = { almacen: crearAlmacenMemoria(), biblioteca: { aprobados: async () => BIBLIOTECA }, ia: crearIa({ motor }), grabada: true };
  const relato = leer("../relato-tapete.txt").trim() || "Falta el relato.";
  const { id } = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, id);
  return { proceso: (await leerProceso(deps, id))!, preguntas: await deps.almacen.preguntas(id), ofrecidos };
}

test("el_relato_del_tapete_produce_su_propio_proceso", async () => {
  const { proceso, preguntas, ofrecidos } = await generarTapete();
  assert.equal(proceso.pasos.length, 7);
  assert.equal(proceso.estado, "borrador");
  // Todas las frases están en el relato: si alguna no, habría una pregunta y un paso menos.
  assert.deepEqual(preguntas, []);
  assert.ok(Proceso.safeParse({ pasos: proceso.pasos.map(({ orden: _, ...p }) => p) }).success);
  // Ningún paso es de la cerámica, y cada uno tiene su escena, no la de respaldo.
  for (const p of proceso.pasos) {
    assert.ok(!jarra.some((j) => j.id === p.id || j.titulo === p.titulo), p.titulo);
    assert.ok(p.escena.capas.length > 0, `${p.titulo} se quedó sin escena`);
    // Solo usa lo que el motor le ofreció para este relato, y en cada falta un sustituto a la vista.
    for (const slug of [p.escena.fondo, ...p.escena.capas.map((c) => c.componente)]) assert.ok(ofrecidos.has(slug), `${p.titulo}: ${slug}`);
  }
  // Lo que un taller de cerámica no tiene se pide dibujar.
  assert.deepEqual(proceso.pasos.flatMap((p) => p.escena.faltantes.map((f) => f.slug)).sort(), ["cardas", "rueca", "telar"]);
});

test("el_tapete_reutiliza_componentes_de_la_jarra", async () => {
  const { proceso } = await generarTapete();
  const biblioteca = BIBLIOTECA.map((c) => c.slug);
  const cuenta = contarReutilizados(proceso.pasos.map((p) => p.escena), jarra.map((p) => p.escena), biblioteca);
  // Contados uno por uno: 13 dibujos a la vista. 9 también se ven en la jarra. La cubeta ya estaba en la biblioteca,
  // pero en la jarra la tapa la tina de esmalte: no cuenta como reutilizada de la jarra ni como nueva.
  assert.deepEqual(cuenta, { total: 13, deLaPiezaAnterior: 9, soloDeLaBiblioteca: 1, nuevos: 3, porcentaje: 69 });
  // Sin escenas no hay nada que medir: "no medido", nunca 0.
  assert.equal(contarReutilizados([], [], []).porcentaje, null);
});

test("el_tapete_se_presenta_aparte_y_como_ejemplo_ficticio", () => {
  const { etiqueta, presentacion, pieza } = json("ficha.json");
  assert.deepEqual([etiqueta, presentacion], ["Ejemplo ficticio", "Prueba el motor con otro oficio"]);
  assert.equal(pieza, "Tapete de lana");
  for (const uso of ["extraer-pasos", "dirigir-escenas"]) assert.match(json(`${uso}.json`).nota, /Ejemplo ficticio/);
});
