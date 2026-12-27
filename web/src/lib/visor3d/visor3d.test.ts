import assert from "node:assert/strict";
import { test } from "node:test";
import { ajustarGlb, MAXIMO_BYTES, medirGlb } from "../../../../scripts/ajustar-glb.js";
import { cargarAlAcercarse } from "./carga.js";
import { correrTransicion, cuadroDeTransicion, DURACION_MS, type Cuadro } from "./transicion.js";

const tick = () => new Promise((r) => setImmediate(r));

test("el_visor_no_se_carga_hasta_acercarse", async () => {
  let acercarse = () => {};
  let cargas = 0, dejoDeObservar = 0;
  const pasos: string[] = [];
  const observar = (aviso: () => void) => { acercarse = aviso; return () => void dejoDeObservar++; };
  const iniciar = (cargar: () => Promise<unknown>) =>
    cargarAlAcercarse(observar, cargar, () => pasos.push("listo"), () => pasos.push("falla"));

  iniciar(async () => { cargas++; });
  await tick();
  assert.equal(cargas, 0);
  acercarse();
  acercarse();
  await tick();
  assert.deepEqual([cargas, dejoDeObservar, pasos.join()], [1, 1, "listo"]);

  iniciar(async () => { throw new Error("sin red"); });
  acercarse();
  await tick();
  assert.equal(pasos.at(-1), "falla");

  // Si la pantalla se cierra antes, ni carga ni avisa.
  const antes = [...pasos];
  iniciar(async () => { cargas++; })();
  acercarse();
  await tick();
  assert.deepEqual([cargas, pasos], [1, antes]);
});

test("la_transicion_dura_menos_de_1200_ms_y_se_puede_omitir", () => {
  assert.ok(DURACION_MS < 1200);
  assert.deepEqual(cuadroDeTransicion(0), { pixeles: 1, modelo: 0, termino: false });
  assert.deepEqual(cuadroDeTransicion(DURACION_MS), { pixeles: 0, modelo: 1, termino: true });
  assert.deepEqual(cuadroDeTransicion(99_999), { pixeles: 0, modelo: 1, termino: true });
  let previo = cuadroDeTransicion(0);
  for (let ms = 0; ms <= DURACION_MS; ms += 50) {
    const c = cuadroDeTransicion(ms);
    assert.ok(c.modelo >= previo.modelo && c.pixeles <= previo.pixeles, `${ms}`);
    assert.ok(Math.max(c.modelo, c.pixeles) >= 0.5, `la pieza nunca desaparece: ${ms}`);
    previo = c;
  }
  for (const o of [{ omitida: true }, { reducido: true }])
    assert.deepEqual(cuadroDeTransicion(0, o), { pixeles: 0, modelo: 1, termino: true });
});

/** GLB mínimo: una caja descrita por los límites de su accesor. */
function glb(json: Record<string, unknown> = {}, relleno = 36): Uint8Array {
  const base = {
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ children: [1], scale: [2, 2, 2] }, { mesh: 0, translation: [1, 3, 0] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [-1, -2, -1], max: [1, 2, 1] }],
    bufferViews: [{ buffer: 0, byteLength: 36 }], buffers: [{ byteLength: relleno }], ...json,
  };
  let texto = Buffer.from(JSON.stringify(base));
  texto = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)]);
  const bin = Buffer.alloc(relleno, 7);
  const cabeza = Buffer.alloc(20), trozo = Buffer.alloc(8);
  cabeza.write("glTF", 0, "latin1");
  cabeza.writeUInt32LE(2, 4);
  cabeza.writeUInt32LE(28 + texto.length + bin.length, 8);
  cabeza.writeUInt32LE(texto.length, 12);
  cabeza.write("JSON", 16, "latin1");
  trozo.writeUInt32LE(bin.length, 0);
  trozo.write("BIN\0", 4, "latin1");
  return Buffer.concat([cabeza, texto, trozo, bin]);
}
const cerca = (a: number[], b: number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a} ≠ ${b}`));

test("un_glb_de_mas_de_10_mb_se_rechaza", () => {
  assert.throws(() => ajustarGlb(glb({}, MAXIMO_BYTES), { alturaCm: 24 }), /10 MB/);
  for (const extension of ["KHR_draco_mesh_compression", "EXT_meshopt_compression", "EXT_texture_webp", "KHR_texture_basisu"])
    assert.throws(() => ajustarGlb(glb({ extensionsUsed: [extension] }), { alturaCm: 24 }), new RegExp(extension));
  assert.throws(() => ajustarGlb(Buffer.from("esto no es un modelo 3D, es texto"), { alturaCm: 24 }), /GLB/);
  assert.throws(() => ajustarGlb(glb(), { alturaCm: 0 }), /altura/);
});

test("ajustar_deja_la_pieza_en_metros_centrada_y_con_la_base_en_el_piso", () => {
  cerca(medirGlb(glb()).minimo, [0, 2, -2]);
  cerca(medirGlb(glb()).maximo, [4, 10, 2]);
  const listo = ajustarGlb(glb(), { alturaCm: 24 });
  const { minimo, maximo } = medirGlb(listo);
  cerca(minimo, [-0.06, 0, -0.06]);
  cerca(maximo, [0.06, 0.24, 0.06]);
  assert.equal(Buffer.from(listo).readUInt32LE(8), listo.length);
  assert.deepEqual([...listo.subarray(-36)], Array(36).fill(7)); // la geometría y las texturas no se tocan
  // Ajustar dos veces da lo mismo.
  cerca(medirGlb(ajustarGlb(listo, { alturaCm: 24 })).maximo, [0.06, 0.24, 0.06]);
});

test("si_la_quema_termina_con_la_pagina_abierta_la_conversion_se_ve_completa", () => {
  let ahora = 0;
  let pendiente: (() => void) | null = null;
  const reloj = { ahora: () => ahora, pedir: (f: () => void) => ((pendiente = f), 1), cancelar: () => void (pendiente = null) };
  const vistos: Cuadro[] = [];
  const correr = (o: { omitida?: boolean; reducido?: boolean }) => correrTransicion(reloj, (c) => vistos.push(c), o);
  const cuadro = (ms: number) => { ahora += ms; const f = pendiente; pendiente = null; f?.(); };
  const fin = { pixeles: 0, modelo: 1, termino: true };

  correr({ omitida: true }); // la pieza aún no toca convertirse: se ve directo el modelo
  assert.deepEqual(vistos, [fin]);
  assert.equal(pendiente, null);

  ahora = 60_000; // un minuto después termina la quema
  const t = correr({});
  assert.deepEqual(vistos.at(-1), { pixeles: 1, modelo: 0, termino: false });
  cuadro(DURACION_MS / 2);
  assert.equal(vistos.at(-1)!.termino, false);
  t.omitir();
  assert.deepEqual(vistos.at(-1), fin);
  assert.equal(pendiente, null);

  correr({});
  cuadro(DURACION_MS);
  assert.deepEqual(vistos.at(-1), fin);
  assert.equal(pendiente, null);
  const u = correr({});
  u.detener();
  assert.equal(pendiente, null);
});
