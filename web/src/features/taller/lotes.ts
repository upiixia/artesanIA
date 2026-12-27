// Qué lotes abre "Mi taller" cuando la dirección no los trae. Funciones puras: el navegador se toca en ruta.tsx.

/** Llave propia de esta pestaña: el último conjunto de lotes que se abrió (sessionStorage). */
export const CLAVE_SESION_LOTES = "artesania.taller.lotes";
/** Misma llave y forma que escriben la portada y La pieza: el lote de la demostración de este navegador. */
export const CLAVE_ESPACIO_DEMO = "artesania.pieza.espacio";

export type OrigenLotes = "direccion" | "sesion" | "demo" | "ninguno";

const esIdValido = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0;

/** "1,2" → [1, 2]. Lo que no sea un entero seguro positivo se descarta. */
export function lotesDeTexto(crudo: string | null): number[] {
  if (!crudo) return [];
  return crudo
    .split(",")
    .map((t) => t.trim())
    .filter((t) => /^\d+$/.test(t))
    .map(Number)
    .filter(esIdValido);
}

/** La lista que se guardó la última vez que se abrieron lotes. Corrupta o ausente: vacía. */
export function lotesGuardados(texto: string | null): number[] {
  if (texto === null) return [];
  try {
    const v: unknown = JSON.parse(texto);
    return Array.isArray(v) ? v.filter(esIdValido) : [];
  } catch {
    return [];
  }
}

export function textoDeLotesAbiertos(ids: number[]): string {
  return JSON.stringify(ids);
}

/** El lote de la demostración: `{ piezaId, loteId }`, con los dos enteros seguros positivos. Otra cosa: vacío. */
export function loteDeLaDemo(texto: string | null): number[] {
  if (texto === null) return [];
  try {
    const v = JSON.parse(texto) as { piezaId?: unknown; loteId?: unknown } | null;
    if (!v || typeof v !== "object") return [];
    return esIdValido(v.piezaId) && esIdValido(v.loteId) ? [v.loteId] : [];
  } catch {
    return [];
  }
}

/** Orden: (1) la dirección; (2) lo abierto en esta pestaña; (3) el lote de la demostración. */
export function decidirLotes(d: { direccion: string | null; sesion: string | null; demo: string | null }): { ids: number[]; origen: OrigenLotes } {
  const direccion = lotesDeTexto(d.direccion);
  if (direccion.length > 0) return { ids: direccion, origen: "direccion" };
  const sesion = lotesGuardados(d.sesion);
  if (sesion.length > 0) return { ids: sesion, origen: "sesion" };
  const demo = loteDeLaDemo(d.demo);
  if (demo.length > 0) return { ids: demo, origen: "demo" };
  return { ids: [], origen: "ninguno" };
}

/** La consulta que deja la dirección con esos lotes: "?lotes=1,2". */
export function consultaDeLotes(ids: number[]): string {
  return `?lotes=${ids.join(",")}`;
}
