/** El límite es 1200: queda margen para un celular que pinta lento. */
export const DURACION_MS = 800;

/** Opacidades de las dos capas: los pixeles van encima y se desvanecen; el modelo aparece debajo antes de que se vayan. */
export type Cuadro = { pixeles: number; modelo: number; termino: boolean };

export function cuadroDeTransicion(ms: number, opciones: { omitida?: boolean; reducido?: boolean } = {}): Cuadro {
  if (ms >= DURACION_MS || opciones.omitida || opciones.reducido) return { pixeles: 0, modelo: 1, termino: true };
  const k = Math.max(0, ms) / DURACION_MS;
  const suave = k * k * (3 - 2 * k);
  return { pixeles: 1 - suave, modelo: Math.min(1, suave * 2), termino: false };
}
