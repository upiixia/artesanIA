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

export interface RelojDeTransicion {
  ahora(): number;
  pedir(alPintar: () => void): number;
  cancelar(id: number): void;
}

/** Corre la transición desde el principio y avisa cada cuadro; el primero sale de inmediato. */
export function correrTransicion(
  reloj: RelojDeTransicion,
  alCambiar: (cuadro: Cuadro) => void,
  opciones: { omitida?: boolean; reducido?: boolean } = {},
) {
  const inicio = reloj.ahora();
  let pedido: number | null = null;
  const detener = () => {
    if (pedido !== null) reloj.cancelar(pedido);
    pedido = null;
  };
  const avanzar = () => {
    pedido = null;
    const cuadro = cuadroDeTransicion(reloj.ahora() - inicio, opciones);
    alCambiar(cuadro);
    if (!cuadro.termino) pedido = reloj.pedir(avanzar);
  };
  avanzar();
  return {
    detener,
    omitir() {
      detener();
      alCambiar(cuadroDeTransicion(0, { omitida: true }));
    },
  };
}
