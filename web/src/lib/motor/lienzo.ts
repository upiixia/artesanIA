export const ANCHO = 176;
export const ALTO = 112;

/** Matriz de pixeles RGBA. Un `ImageData` del navegador cabe aquí tal cual. */
export type Pixeles = { readonly width: number; readonly height: number; readonly data: Uint8ClampedArray };

/** Lo único que el reproductor le pide al canvas: así las pruebas usan un lienzo en memoria. */
export interface Contexto {
  createImageData(ancho: number, alto: number): Pixeles;
  putImageData(imagen: Pixeles, x: number, y: number): void;
}

export const crearPixeles = (width: number, height: number): Pixeles => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4),
});

export interface Lienzo extends Contexto {
  /** Lo último que se pintó. */
  readonly pixeles: Pixeles;
  /** Color "#rrggbb" de un pixel, o null si es transparente. */
  color(x: number, y: number): string | null;
}

/** Fake del canvas: una matriz en memoria, sin DOM. */
export function crearLienzo(): Lienzo {
  let pixeles = crearPixeles(ANCHO, ALTO);
  return {
    get pixeles() {
      return pixeles;
    },
    createImageData: crearPixeles,
    putImageData(imagen, x, y) {
      if (x !== 0 || y !== 0 || imagen.width !== ANCHO || imagen.height !== ALTO)
        throw new Error("El lienzo de prueba solo recibe cuadros completos");
      pixeles = { width: ANCHO, height: ALTO, data: imagen.data.slice() };
    },
    color(x, y) {
      const i = (y * ANCHO + x) * 4;
      const [r, g, b, a] = pixeles.data.subarray(i, i + 4);
      return a === 0 ? null : `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
    },
  };
}
