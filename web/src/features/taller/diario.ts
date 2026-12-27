// Lo que "Mi taller" decide sobre el aviso por voz o texto y la foto del día. Sin React ni red: se prueba con node:test.
import { pasoActual } from "../foto-del-dia/vista";
import type { Lote } from "./logica";

export type AvisoParaFoto = { eventoId: number; pasoId: string; titulo: string | null; reservado: boolean };

/** El aviso al que se le puede poner la foto del día. Null si el paso actual no tiene uno vigente. */
export function avisoParaFoto(lote: Lote): AvisoParaFoto | null {
  // Con la clave del taller la API trae el id de todos los pasos, también de los reservados.
  const pasos = lote.pasos.map((p) => ({ id: p.id ?? "", titulo: p.titulo, escena: null }));
  const { eventoId, pasoId } = pasoActual({ ...lote, pieza: { nombre: "" }, pasos });
  if (eventoId === null || !pasoId) return null;
  const actual = lote.pasos[lote.punto.numero - 1];
  return { eventoId, pasoId, titulo: actual.titulo, reservado: actual.reservado };
}

export type Recarga<T> = {
  cargar: (id: number) => Promise<T>;
  alTener: (lote: T) => void;
  alFallar: () => void;
};

/** Vuelve a pedir un lote después de un aviso. */
export async function recargarLote<T>(id: number, { cargar, alTener, alFallar }: Recarga<T>): Promise<void> {
  try {
    alTener(await cargar(id));
  } catch {
    alFallar();
  }
}

/** Cambia un lote de la lista por su versión nueva; los demás quedan igual. */
export function conLoteNuevo<T extends { id: number }>(lotes: T[], nuevo: T): T[] {
  return lotes.map((l) => (l.id === nuevo.id ? nuevo : l));
}
