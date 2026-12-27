// Lógica de La pieza: sin React, para probarla con node:test. La página la usa tal cual.

export type Pedir = (
  ruta: string,
  opciones: { metodo: string; cuerpo: unknown; cabeceras: Record<string, string> },
) => Promise<{ status: number; cuerpo: unknown }>;

export type PasoPublico = { id: string; titulo: string | null; cita: string | null; reservado: boolean };

/** Mismas reglas que el servidor (rutas/apartados.ts): un apodo, nunca un correo ni un teléfono. */
export function validarApodo(texto: string): string | null {
  const apodo = texto.trim().replace(/\s+/g, " ");
  if (apodo.length < 1 || apodo.length > 40) return "Escribe un apodo de 1 a 40 letras.";
  if (apodo.includes("@") || apodo.replace(/\D/g, "").length >= 7) return "Escribe solo un apodo, sin correo ni teléfono.";
  return null;
}

export const rutaMiPieza = (clave: string): string => `/mi-pieza/${encodeURIComponent(clave)}`;

/**
 * Aparta un lugar. La llave (Idempotency-Key) la pone quien llama: una por toque, y la misma si reintenta.
 * Un error del servidor llega con su mensaje; una caída de red lanza excepción y la llave se conserva.
 * `mismaLlave`: el lugar pudo quedar apartado aunque la respuesta no llegó bien; solo un 4xx dice que no.
 */
export async function apartar(p: {
  loteId: number;
  apodo: string;
  llave: string;
  pedir: Pedir;
}): Promise<{ ok: true; destino: string } | { ok: false; mensaje: string; mismaLlave: boolean }> {
  const error = validarApodo(p.apodo);
  if (error) return { ok: false, mensaje: error, mismaLlave: false };
  const r = await p.pedir("/api/apartados", {
    metodo: "POST",
    cuerpo: { loteId: p.loteId, apodo: p.apodo.trim().replace(/\s+/g, " ") },
    cabeceras: { "Idempotency-Key": p.llave },
  });
  const cuerpo = (r.cuerpo ?? {}) as { clave?: string; error?: { mensaje?: string } };
  if (r.status >= 200 && r.status < 300 && typeof cuerpo.clave === "string")
    return { ok: true, destino: rutaMiPieza(cuerpo.clave) };
  return {
    ok: false,
    mensaje: cuerpo.error?.mensaje ?? "No pudimos confirmar tu lugar. Vuelve a tocar Apartar: no se aparta dos veces.",
    mismaLlave: r.status < 400 || r.status >= 500,
  };
}

/** Sin lugares libres (o lote cerrado) el botón pide aviso en vez de apartar. */
export function textoBoton(lugares: { disponibles: number }, abierto: boolean): string {
  return lugares.disponibles > 0 && abierto ? "Apartar" : "Avísame";
}

export const PASO_RESERVADO = "Un paso que el taller prefiere guardar";

/** Los pasos en orden, con la frase de la maestra. Un paso reservado solo dice que existe. */
export function pasosParaMostrar(pasos: PasoPublico[]): { numero: number; titulo: string; cita: string | null }[] {
  return pasos.map((p, i) =>
    p.reservado ? { numero: i + 1, titulo: PASO_RESERVADO, cita: null } : { numero: i + 1, titulo: p.titulo ?? "", cita: p.cita },
  );
}

/** Dónde quedó guardada la copia de la demo de esta persona (localStorage), para que recargar no pierda lo apartado. */
export const CLAVE_ESPACIO = "artesania.pieza.espacio";
export type EspacioGuardado = { piezaId: number; loteId: number };

export function leerEspacioGuardado(texto: string | null): EspacioGuardado | null {
  if (texto === null) return null;
  try {
    const v = JSON.parse(texto) as Partial<EspacioGuardado>;
    const entero = (n: unknown) => typeof n === "number" && Number.isSafeInteger(n) && n > 0;
    return entero(v.piezaId) && entero(v.loteId) ? { piezaId: v.piezaId!, loteId: v.loteId! } : null;
  } catch {
    return null;
  }
}
