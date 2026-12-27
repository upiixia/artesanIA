import type { Componente } from "../../lib/motor/dibujar";
import { crearPieza, type Pixeles } from "../../lib/motor/pieza";

// La biblioteca base son dibujos del repo (biblioteca/, los mismos que siembra la API): no se piden en vivo.
const BIBLIOTECA = import.meta.glob<Componente>("../../../../biblioteca/{fondos,personas,herramientas,efectos}/*.json", {
  eager: true,
  import: "default",
});
export const COMPONENTES: ReadonlyMap<string, Componente> = new Map(Object.values(BIBLIOTECA).map((c) => [c.slug, c]));

// Una jarra azul de 40 pixeles de alto, dibujada en su tamaño nativo: el motor la usa sin reescalar.
// Labio, cuello angosto, panza, pie y asa con hueco en el lado derecho. Luz desde la izquierda; el contorno
// la identifica cuando el aspecto no trae color (silueta, sin color).
// Radio de la pieza en cada una de sus 40 filas, de arriba (boca) a abajo (pie).
const RADIO = [
  6, 6, 5, 4, 4, 4, 4, 4, 4, 5, 6, 7, 8, 9, 10, 11, 11, 11, 11, 11,
  11, 11, 11, 11, 11, 11, 10, 10, 9, 9, 8, 8, 7, 7, 7, 8, 8, 7, 7, 6,
];
const ALTO = RADIO.length;
const ANCHO = 32;
const CX = 15;
const COLOR = {
  contorno: [16, 26, 69],
  boca: [13, 20, 56],
  base: [36, 70, 200],
  luz: [111, 143, 234],
  sombra: [26, 53, 150],
} as const;

/** Un pixel de la jarra ya decidido antes de pintar su contorno. */
function jarraFilas(): (keyof typeof COLOR | null)[][] {
  const filas = Array.from({ length: ALTO }, () => Array<keyof typeof COLOR | null>(ANCHO).fill(null));
  RADIO.forEach((r, y) => {
    for (let x = CX - r; x <= CX + r; x++) {
      const dx = x - CX;
      // Boca: el hueco oscuro dentro del labio, en las dos primeras filas.
      if (y < 2 && Math.abs(dx) < r - 1) filas[y][x] = "boca";
      else if (dx < -r * 0.35) filas[y][x] = "luz";
      else if (dx > r * 0.4) filas[y][x] = "sombra";
      else filas[y][x] = "base";
    }
  });
  // Asa: anillo a la derecha, a la altura de la panza. Por dentro queda transparente.
  for (let y = 13; y <= 25; y++)
    for (let x = CX + 8; x <= CX + 15; x++) {
      const d = ((x - (CX + 10)) / 4.5) ** 2 + ((y - 19) / 6) ** 2;
      if (d >= 0.55 && d <= 1 && filas[y][x] === null) filas[y][x] = "sombra";
    }
  return filas;
}

function crearJarra(): Pixeles {
  const filas = jarraFilas();
  const data = new Uint8ClampedArray(ANCHO * ALTO * 4);
  const libre = (x: number, y: number) => x < 0 || y < 0 || x >= ANCHO || y >= ALTO || filas[y][x] === null;
  for (let y = 0; y < ALTO; y++)
    for (let x = 0; x < ANCHO; x++) {
      const pixel = filas[y][x];
      if (pixel === null) continue;
      // El contorno es todo pixel de la pieza que toca lo transparente.
      const borde = libre(x - 1, y) || libre(x + 1, y) || libre(x, y - 1) || libre(x, y + 1);
      const [r, g, b] = borde ? COLOR.contorno : COLOR[pixel];
      data.set([r, g, b, 255], (y * ANCHO + x) * 4);
    }
  return { width: ANCHO, height: ALTO, data };
}

/** La pieza para el reproductor: el mismo contrato que la foto recortada (`crearPieza`). */
export const PIEZA_JARRA = crearPieza(crearJarra());
