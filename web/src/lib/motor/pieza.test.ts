import assert from "node:assert/strict";
import { test } from "node:test";
import { ALTO_LOTE, BAJA_MS, CICLO_MS, conAspecto, crearPieza, pintando, reducir, type Pixeles } from "./pieza.js";

type Rgba = [number, number, number, number];
const NADA: Rgba = [0, 0, 0, 0];
const AZUL: Rgba = [20, 60, 200, 255];

const imagen = (width: number, height: number, color: (x: number, y: number) => Rgba): Pixeles => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(color(x, y), (y * width + x) * 4);
  return { width, height, data };
};
const pixel = (p: Pixeles, x: number, y: number) => [...p.data.subarray((y * p.width + x) * 4, (y * p.width + x) * 4 + 4)];
const todos = (p: Pixeles) =>
  Array.from({ length: p.width * p.height }, (_, i) => pixel(p, i % p.width, Math.floor(i / p.width)));
const colores = (p: Pixeles) => new Set(todos(p).filter((c) => c[3] > 0).map((c) => c.slice(0, 3).join()));
const forma = (p: Pixeles) => todos(p).map((c) => c[3]);

// Una pieza azul de 8 × 8 con el hueco de una esquina y brillo distinto en cada pixel.
const chica = imagen(8, 8, (x, y) => (x < 2 && y < 2 ? NADA : [10 + x * 8, 40 + y * 9, 150 + x * 5 + y * 6, 255]));

test("reduce_a_40_de_alto_y_14_colores_como_maximo", () => {
  // Una foto recortada: 300 × 400 de degradado, con margen transparente alrededor de una pieza de 100 × 200.
  const foto = imagen(300, 400, (x, y) =>
    x >= 90 && x < 190 && y >= 120 && y < 320 ? [x, y % 256, (x * y) % 256, 255] : NADA);
  const p = reducir(foto)!;
  assert.deepEqual([p.width, p.height], [20, 40]); // sin el margen y con su proporción
  assert.ok(colores(p).size <= 14 && colores(p).size > 1, `${colores(p).size} colores`);
  assert.ok(forma(p).every((a) => a === 255));

  const lote = reducir(foto, ALTO_LOTE)!;
  assert.deepEqual([lote.width, lote.height], [8, 15]);
  assert.ok(colores(lote).size <= 14);

  // Una imagen chica también llega a 40, conserva su hueco y no deja pixeles a medias.
  const grande = reducir(chica)!;
  assert.deepEqual([grande.width, grande.height], [40, 40]);
  assert.equal(pixel(grande, 0, 0)[3], 0);
  assert.equal(pixel(grande, 39, 39)[3], 255);
  assert.ok(forma(grande).every((a) => a === 0 || a === 255));

  // Con pocos colores no inventa otros, y el borde transparente no los ensucia.
  const lisa = reducir(imagen(100, 100, (x, y) => ((x - 50) ** 2 + (y - 50) ** 2 < 45 ** 2 ? AZUL : NADA)))!;
  assert.deepEqual([...colores(lisa)], ["20,60,200"]);

  assert.equal(reducir(imagen(5, 5, () => NADA)), null);
});

test("la_silueta_no_tiene_colores_de_la_pieza", () => {
  const p = reducir(chica)!;
  const silueta = conAspecto(p, "silueta");
  assert.deepEqual(forma(silueta), forma(p)); // la misma forma
  for (const c of colores(silueta)) assert.ok(!colores(p).has(c), c);
  assert.ok([1, 2].includes(colores(silueta).size));
});

test("sin_color_conserva_la_forma_en_tonos_claros_y_materia_prima_es_otra_forma", () => {
  const p = reducir(chica)!;
  const claro = conAspecto(p, "sin-color");
  assert.deepEqual(forma(claro), forma(p));
  for (const [r, g, b, a] of todos(claro)) if (a) {
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) <= 20, "sin tono propio");
    assert.ok(Math.min(r, g, b) >= 150, "claro");
  }
  const materia = conAspecto(p, "materia-prima");
  assert.deepEqual([materia.width, materia.height], [p.width, p.height]);
  assert.ok(forma(materia).slice(0, p.width * 10).every((a) => a === 0)); // un montón: solo ocupa la parte de abajo
  assert.ok(forma(materia).slice(-p.width).some((a) => a === 255));
  for (const c of colores(materia)) assert.ok(!colores(p).has(c), c);
  assert.deepEqual(conAspecto(p, "color-real"), p);
});

test("al_pintar_el_color_baja_con_el_tiempo", () => {
  const p = reducir(chica)!;
  const claro = conAspecto(p, "sin-color");
  const renglones = (t: number) => {
    const cuadro = pintando(p, t);
    const pintados = Array.from({ length: p.height }, (_, y) => {
      const i = y * p.width * 4;
      const renglon = cuadro.data.slice(i, i + p.width * 4);
      const real = p.data.slice(i, i + p.width * 4);
      if (renglon.every((v, k) => v === real[k])) return true;
      assert.deepEqual(renglon, claro.data.slice(i, i + p.width * 4));
      return false;
    });
    const n = pintados.filter(Boolean).length;
    assert.ok(pintados.slice(0, n).every(Boolean), "se pinta de arriba hacia abajo");
    return n;
  };
  assert.deepEqual([0, BAJA_MS / 4, BAJA_MS / 2, BAJA_MS, CICLO_MS - 1].map(renglones), [0, 10, 20, 40, 40]);
  assert.equal(renglones(CICLO_MS), 0); // y vuelve a empezar
});

test("crear_pieza_da_cada_aspecto_y_solo_pinta_en_el_paso_de_pintar", () => {
  const p = reducir(chica)!;
  const normal = crearPieza(chica);
  assert.deepEqual(normal("silueta", 0), conAspecto(p, "silueta"));
  assert.deepEqual(normal("color-real", 0), p);
  const enPintar = crearPieza(chica, { pintando: true });
  assert.deepEqual(enPintar("color-real", BAJA_MS / 2), pintando(p, BAJA_MS / 2));
  assert.deepEqual(enPintar("sin-color", 0), conAspecto(p, "sin-color"));
  assert.equal(crearPieza(imagen(3, 3, () => NADA))("color-real", 0), null);
});
