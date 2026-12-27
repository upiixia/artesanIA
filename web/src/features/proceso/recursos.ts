import type { Componente, Escena } from "../../lib/motor/dibujar";
import { crearPieza, type Pixeles } from "../../lib/motor/pieza";

// La biblioteca base son dibujos del repo (los mismos que siembra la API): no se piden en vivo.
const BIBLIOTECA = import.meta.glob<Componente>("../../../../biblioteca/{fondos,personas,herramientas,efectos}/*.json", {
  eager: true,
  import: "default",
});
export const COMPONENTES: ReadonlyMap<string, Componente> = new Map(Object.values(BIBLIOTECA).map((c) => [c.slug, c]));

// Vasija de muestra: mientras no hay foto de la pieza, la escena enseña una forma sencilla.
// Radio en cada fila, de la boca al pie.
const RADIO = [6, 6, 5, 4, 4, 4, 5, 6, 8, 9, 10, 11, 11, 11, 11, 11, 11, 10, 10, 9, 9, 8, 7, 7, 7, 6];
const ANCHO = 24;

function vasija(): Pixeles {
  const data = new Uint8ClampedArray(ANCHO * RADIO.length * 4);
  RADIO.forEach((radio, y) => {
    for (let x = ANCHO / 2 - radio; x < ANCHO / 2 + radio; x++) {
      const borde = x === ANCHO / 2 - radio || x === ANCHO / 2 + radio - 1 || y === 0 || y === RADIO.length - 1;
      const sombra = x > ANCHO / 2 + radio / 3;
      data.set([...(borde ? [16, 26, 69] : sombra ? [26, 53, 150] : [36, 70, 200]), 255], (y * ANCHO + x) * 4);
    }
  });
  return { width: ANCHO, height: RADIO.length, data };
}

export const PIEZA_MUESTRA = crearPieza(vasija());

/** Lo que se ve mientras se separa el relato: alguien en el torno. Es un dibujo de muestra, no un paso. */
export const ESCENA_DE_ESPERA: Escena = {
  version: 1,
  fondo: "taller-interior",
  capas: [
    { componente: "persona-sentada", x: 42, y: 52, movimiento: { tipo: "cuadros", fps: 4 } },
    { componente: "torno", x: 70, y: 62, movimiento: { tipo: "cuadros", fps: 8 } },
  ],
  pieza: { aspecto: "silueta", x: 75, y: 23, copias: 1 },
  luz: "interior",
  faltantes: [],
};
