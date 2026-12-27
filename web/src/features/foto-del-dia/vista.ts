// Lo que la pantalla de la foto saca de GET /api/lotes/:id.
import type { Escena } from "../../lib/motor/dibujar";

export type Lote = {
  id: number;
  taller: { ficticio: boolean };
  pieza: { nombre: string };
  pasos: { id: string; titulo: string | null; escena: Escena | null; reservado?: boolean }[];
  punto: { numero: number; total: number; pasoId: string | null; titulo: string | null };
  historial: { id: number; pasoId: string | null; tipo: string; anulado: boolean }[];
};

export const loteDeLaDireccion = (ruta: string): number | null => {
  const n = /^\/foto-del-dia\/([1-9]\d*)\/?$/.exec(ruta)?.[1];
  return n ? Number(n) : null;
};

/** El paso donde va la pieza y el aviso al que se le puede poner foto (el último vigente de ese paso). */
export function pasoActual(lote: Lote) {
  const { numero, total, pasoId, titulo } = lote.punto;
  const paso = numero > 0 ? (lote.pasos[numero - 1] ?? null) : null;
  const aviso = [...lote.historial].reverse().find((e) => e.pasoId === pasoId && e.tipo !== "anulado" && !e.anulado);
  const texto = !paso ? "El taller todavía no empieza." : `Paso ${numero} de ${total}: ${titulo ?? "el taller prefiere guardar este paso"}.`;
  return { paso, texto, pasoId: paso ? pasoId : null, eventoId: paso && aviso ? aviso.id : null };
}
