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
  const apartadas = plural(c.apartados, "pieza apartada", "piezas apartadas");
  if (c.disponibles === 0) return `Ya no quedan lugares. ${apartadas} en esta quema.`;
  return `Quedan ${c.disponibles} de ${c.paraApartar} lugares. ${apartadas}.`;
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

/** Clave de sessionStorage con el último lote abierto (sobrevive a ir a otra vista y volver). */
export const CLAVE_ULTIMO_LOTE = "artesania-lote-ultimo";

/**
 * El lote de la pantalla: el de la dirección si lo trae; si no, el último que se abrió (la barra navega a /lote sin id).
 * Null si no hay ninguno válido.
 */
export function resolverIdLote(ruta: string, guardado: string | null): number | null {
  return leerIdLote(ruta) ?? leerIdLote(`/lote/${guardado ?? ""}`);
}

/** Singular o plural según la cuenta: "1 pieza apartada" y "2 piezas apartadas". */
export function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

/** Los últimos `max` nombres que apartaron, y cuántos quedan fuera: "Ana, Beto, Cruz y 2 más". */
export function nombresQueApartaron(apodos: string[], max = 4): string {
  if (apodos.length === 0) return "";
  if (apodos.length <= max) return apodos.join(", ");
  const ultimos = apodos.slice(-max);
  return `${ultimos.join(", ")} y ${apodos.length - max} más`;
}

/** Índice del lugar recién apartado (el último en llenarse), o null si no hubo apartado nuevo. */
export function lugarRecien(antes: number | undefined, ahora: number): number | null {
  if (antes === undefined || ahora <= antes) return null;
  return ahora - 1;
}
