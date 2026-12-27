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

export type ResultadoApartar =
  | { ok: true; destino: string; enFila?: true }
  | { ok: false; mensaje: string; reintentable: boolean };

/**
 * Aparta un lugar. La llave (Idempotency-Key) la pone quien llama: una por toque, y se conserva en cada reintento
 * (un 5xx o una respuesta ilegible puede haber guardado ya el lugar). Solo se descarta tras un éxito o un 4xx.
 * Una caída de red lanza excepción: quien llama conserva la llave.
 */
export async function apartar(p: {
  loteId: number;
  apodo: string;
  llave: string;
  pedir: Pedir;
}): Promise<ResultadoApartar> {
  const error = validarApodo(p.apodo);
  if (error) return { ok: false, mensaje: error, reintentable: false };
  const r = await p.pedir("/api/apartados", {
    metodo: "POST",
    cuerpo: { loteId: p.loteId, apodo: p.apodo.trim().replace(/\s+/g, " ") },
    cabeceras: { "Idempotency-Key": p.llave },
  });
  const cuerpo = (r.cuerpo ?? null) as { clave?: unknown; apartado?: { estado?: string }; error?: { mensaje?: string } } | null;
  if (r.status >= 200 && r.status < 300) {
    if (cuerpo && typeof cuerpo.clave === "string") {
      // En la fila no hay lugar todavía: quien llega espera turno; no se le dice que tiene uno.
      return cuerpo.apartado?.estado === "en-fila"
        ? { ok: true, destino: rutaMiPieza(cuerpo.clave), enFila: true }
        : { ok: true, destino: rutaMiPieza(cuerpo.clave) };
    }
    return { ok: false, mensaje: "No pudimos confirmar tu lugar. Vuelve a tocar Apartar.", reintentable: true };
  }
  if (r.status >= 500)
    return { ok: false, mensaje: "El taller no respondió. Vuelve a tocar Apartar para confirmar tu lugar.", reintentable: true };
  return {
    ok: false,
    mensaje: cuerpo?.error?.mensaje ?? "No pudimos apartar tu lugar. Revisa los datos e intenta de nuevo.",
    reintentable: false,
  };
}

/**
 * Qué hacer con la copia guardada al volver a /pieza: solo un 404 (ya no existe) crea una nueva.
 * Un 5xx o una caída de red es error: no se toca lo guardado.
 */
export function decidirCargaGuardada(estado: number | "red"): "usar" | "crear" | "error" {
  if (estado === 200) return "usar";
  if (estado === 404) return "crear";
  return "error";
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

/**
 * Mientras una carga sigue en curso, las demás reciben esa misma promesa: StrictMode monta dos veces
 * y sin esto se creaban dos copias de la demo. Al terminar (bien o mal) la siguiente vuelve a leer.
 */
export function compartirEnCurso<T>(cargar: () => Promise<T>): () => Promise<T> {
  let enCurso: Promise<T> | null = null;
  return () =>
    (enCurso ??= cargar().finally(() => {
      enCurso = null;
    }));
}
