/** Estado de un lugar del horno. */
export type Lugar = "apartado" | "libre" | "guardado";

/** Cifras de lugares tal como las da la API (`lugares` de GET /api/lotes/:id). */
export type Cifras = { total: number; guardados: number; paraApartar: number; apartados: number; disponibles: number };

/** Cada consulta del lote espera este tiempo, solo con la pestaña visible. */
export const INTERVALO_MS = 3000;

/**
 * Los lugares del horno en orden: primero los apartados (llenan desde el principio), luego los libres
 * y al final los guardados. Así un apartado nuevo ocupa el siguiente lugar libre y no toca los demás.
 * La API no separa guardados para el puesto de los guardados por rotura: aquí solo cuentan como "guardado".
 */
export function lugaresDelHorno(c: Cifras): Lugar[] {
  const total = Math.max(0, c.total);
  const apartados = Math.min(Math.max(0, c.apartados), total);
  const libres = Math.min(Math.max(0, c.disponibles), total - apartados);
  return Array.from({ length: total }, (_, i) =>
    i < apartados ? "apartado" : i < apartados + libres ? "libre" : "guardado",
  );
}

/** Lo que dice la pantalla sobre los lugares, con números reales de la API. */
export function textoDeLugares(c: Cifras): string {
  if (c.disponibles === 0) return `Ya no quedan lugares. ${c.apartados} piezas apartadas en esta quema.`;
  return `Quedan ${c.disponibles} de ${c.paraApartar} lugares. ${c.apartados} piezas apartadas.`;
}

/** Sin la pestaña visible no se consulta: la pantalla vuelve a consultar al regresar. */
export function debeConsultar(visible: boolean): boolean {
  return visible;
}

/** El número de lote sale de la dirección: /lote/12. Null si no es un número de lote válido. */
export function leerIdLote(ruta: string): number | null {
  const pedazo = ruta.split("/").filter(Boolean)[1] ?? "";
  return /^[1-9]\d*$/.test(pedazo) ? Number(pedazo) : null;
}

/** Color de la jarra apartada: el azul del taller es el cobalto de pincel; lo demás, barro crudo. */
export function colorDeJarra(color: string): string {
  return color === "azul" ? "var(--color-accent)" : "var(--color-clay)";
}
