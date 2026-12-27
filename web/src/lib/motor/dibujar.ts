import type { z } from "zod";
import type { Componente as EsquemaComponente, Escena as EsquemaEscena } from "../../../../shared/contratos/proceso.js";
import { ALTO, ANCHO, type Contexto, type Pixeles } from "./lienzo.js";

export type Componente = z.infer<typeof EsquemaComponente>;
export type Escena = z.infer<typeof EsquemaEscena>;
type Capa = Escena["capas"][number];
type Luz = readonly [r: number, g: number, b: number];

export type Aspecto = Exclude<Escena["pieza"]["aspecto"], "oculta">;
/** Da la pieza ya reducida a pixeles, como se ve en ese aspecto y momento. null: todavía no hay imagen. */
export type Pieza = (aspecto: Aspecto, tiempoMs: number) => Pixeles | null;

// Cuánto deja pasar cada luz de rojo, verde y azul.
const LUCES: Record<Escena["luz"], Luz> = {
  interior: [1, 0.96, 0.88],
  dia: [1, 1, 1],
  noche: [0.45, 0.5, 0.72],
  fuego: [1, 0.74, 0.54],
};
const SEPARACION_COPIAS = 2;

const cuadroEn = (c: Componente, { movimiento: m }: Capa, t: number) =>
  c.cuadros[m.tipo === "cuadros" ? Math.floor((t * m.fps) / 1000) % c.cuadros.length : 0];

/** Sale de su lugar, llega a la amplitud a medio periodo y regresa. "Sube" es hacia arriba; "lado" es a la derecha. */
function desplazamiento({ movimiento: m }: Capa, t: number) {
  if (m.tipo !== "sube-baja" && m.tipo !== "lado-a-lado") return { dx: 0, dy: 0 };
  const d = Math.round((m.amplitud * (1 - Math.cos((2 * Math.PI * t) / m.periodoMs))) / 2);
  return m.tipo === "sube-baja" ? { dx: 0, dy: -d } : { dx: d, dy: 0 };
}

/**
 * Decide qué dibujo lleva cada capa. Un faltante usa su sustituto; cuando su dibujo ya existe,
 * toma el lugar de la primera capa que lo sustituía, centrado y apoyado en el mismo piso.
 */
function resolverCapas({ capas, faltantes }: Escena, componentes: ReadonlyMap<string, Componente>) {
  const pendientes = faltantes.filter(
    (f) => componentes.has(f.slug) && !capas.some((c) => c.componente === f.slug),
  );
  return capas.flatMap((capa) => {
    const falta = faltantes.find((f) => f.slug === capa.componente);
    const actual = componentes.get(capa.componente) ?? (falta && componentes.get(falta.sustituto));
    const i = pendientes.findIndex((f) => f.sustituto === capa.componente);
    const nuevo = i < 0 ? undefined : componentes.get(pendientes.splice(i, 1)[0].slug);
    if (nuevo) {
      const x = actual ? capa.x + Math.round((actual.ancho - nuevo.ancho) / 2) : capa.x;
      const y = actual ? capa.y + actual.alto - nuevo.alto : capa.y;
      return [{ capa, componente: nuevo, x, y }];
    }
    return actual ? [{ capa, componente: actual, x: capa.x, y: capa.y }] : [];
  });
}

/**
 * Pinta un cuadro completo de la escena, de atrás hacia adelante: fondo, capas en su orden y la pieza.
 * Las coordenadas son la esquina superior izquierda. Es pura: el mismo tiempo da el mismo dibujo.
 */
export function dibujar(
  ctx: Contexto,
  escena: Escena,
  componentes: ReadonlyMap<string, Componente>,
  pieza: Pieza,
  tiempoMs: number,
): void {
  const t = Math.max(0, tiempoMs);
  const imagen = ctx.createImageData(ANCHO, ALTO);
  const luz = LUCES[escena.luz];

  const punto = (x: number, y: number, r: number, g: number, b: number, [lr, lg, lb]: Luz) => {
    if (x < 0 || x >= ANCHO || y < 0 || y >= ALTO) return;
    const i = (y * ANCHO + x) * 4;
    imagen.data[i] = r * lr;
    imagen.data[i + 1] = g * lg;
    imagen.data[i + 2] = b * lb;
    imagen.data[i + 3] = 255;
  };

  const estampar = (c: Componente, cuadro: string[], x: number, y: number) => {
    const suLuz = c.slug === "fuego" ? LUCES.dia : luz; // el fuego brilla: ninguna luz lo apaga
    const paleta = c.paleta.map((color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)));
    cuadro.forEach((renglon, j) => {
      for (let i = 0; i < renglon.length; i++) {
        if (renglon[i] === ".") continue;
        const [r, g, b] = paleta[parseInt(renglon[i], 12)];
        punto(x + i, y + j, r, g, b, suLuz);
      }
    });
  };

  const fondo = componentes.get(escena.fondo);
  if (fondo) estampar(fondo, fondo.cuadros[0], 0, 0);

  for (const { capa, componente, x, y } of resolverCapas(escena, componentes)) {
    const { dx, dy } = desplazamiento(capa, t);
    estampar(componente, cuadroEn(componente, capa, t), x + dx, y + dy);
  }

  const { aspecto, x, y, copias } = escena.pieza;
  const p = aspecto === "oculta" ? null : pieza(aspecto, t);
  if (p)
    for (let copia = 0; copia < copias; copia++)
      for (let j = 0; j < p.height; j++)
        for (let i = 0; i < p.width; i++) {
          const k = (j * p.width + i) * 4;
          if (p.data[k + 3] < 128) continue; // pixel art: un pixel está o no está
          punto(x + copia * (p.width + SEPARACION_COPIAS) + i, y + j, p.data[k], p.data[k + 1], p.data[k + 2], luz);
        }

  ctx.putImageData(imagen, 0, 0);
}
