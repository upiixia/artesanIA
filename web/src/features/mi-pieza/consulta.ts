import type { RespuestaMiPieza } from "./vista";

export type Resultado =
  | { tipo: "datos"; datos: RespuestaMiPieza; etag: string | null }
  | { tipo: "sin-cambios" }
  | { tipo: "no-encontrada"; mensaje: string }
  | { tipo: "fallo" };

const MENSAJE_NO_ENCONTRADA = "No encontramos una pieza con ese enlace. Revisa que esté completo.";

/** Decide qué hacer con una respuesta de GET /api/mi-pieza/:clave. El 304 va antes que `ok`: no es un éxito con cuerpo. */
export function interpretarRespuesta(status: number, cuerpo: unknown, etag: string | null): Resultado {
  if (status === 304) return { tipo: "sin-cambios" };
  if (status === 404) {
    const mensaje = (cuerpo as { error?: { mensaje?: unknown } } | null)?.error?.mensaje;
    return { tipo: "no-encontrada", mensaje: typeof mensaje === "string" ? mensaje : MENSAJE_NO_ENCONTRADA };
  }
  if (status !== 200) return { tipo: "fallo" };
  const forma = cuerpo as { piezas?: unknown } | null;
  if (!forma || !Array.isArray(forma.piezas)) return { tipo: "fallo" };
  return { tipo: "datos", datos: cuerpo as RespuestaMiPieza, etag };
}
