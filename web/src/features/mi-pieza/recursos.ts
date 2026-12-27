import type { Componente } from "../../lib/motor/dibujar";
import { crearPieza, type Pixeles } from "../../lib/motor/pieza";

// La biblioteca base son dibujos del repo (biblioteca/, los mismos que siembra la API): no se piden en vivo.
const BIBLIOTECA = import.meta.glob<Componente>("../../../../biblioteca/{fondos,personas,herramientas,efectos}/*.json", {
  eager: true,
  import: "default",
});
export const COMPONENTES: ReadonlyMap<string, Componente> = new Map(Object.values(BIBLIOTECA).map((c) => [c.slug, c]));

// Una jarra azul de 14 x 20 pixeles con luz desde la izquierda. La semilla trae foto y 3D en null,
// así que la pieza se dibuja aquí como "Dibujo del paso" hasta que haya imagen real.
const ANCHOS = [6, 6, 8, 10, 10, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 10, 10, 8, 8];
const ANCHO = 14;
const AZUL: [number, number, number] = [36, 70, 200];
const LUZ: [number, number, number] = [84, 118, 228];
const SOMBRA: [number, number, number] = [22, 44, 150];

function crearJarra(): Pixeles {
  const alto = ANCHOS.length;
  const data = new Uint8ClampedArray(ANCHO * alto * 4);
  ANCHOS.forEach((ancho, y) => {
    const x0 = Math.floor((ANCHO - ancho) / 2);
    for (let x = x0; x < x0 + ancho; x++) {
      const rel = (x - x0) / ancho;
      const [r, g, b] = rel < 0.3 ? LUZ : rel > 0.75 ? SOMBRA : AZUL;
      const i = (y * ANCHO + x) * 4;
      data.set([r, g, b, 255], i);
    }
  });
  return { width: ANCHO, height: alto, data };
}

/** La pieza para el reproductor: el mismo contrato que la foto recortada (`crearPieza`). */
export const PIEZA_JARRA = crearPieza(crearJarra());
