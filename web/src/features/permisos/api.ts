import type { Permisos, Respuesta } from "./logica";

/** Lo que el taller respondió que no. `estado` 0 es que no hubo respuesta. */
export class Rechazo extends Error {
  constructor(mensaje: string, readonly estado: number) {
    super(mensaje);
  }
}

async function pedir(procesoId: number, clave: string, init: RequestInit = {}): Promise<Respuesta> {
  let r: Response;
  try {
    r = await fetch(`/api/procesos/${procesoId}/permisos`, {
      ...init,
      cache: "no-store",
      headers: { "x-clave-maestro": clave, ...(init.body ? { "content-type": "application/json" } : {}) },
    });
  } catch {
    throw new Rechazo("No hubo conexión. Revisa tu internet y vuelve a intentarlo.", 0);
  }
  const cuerpo = await r.json().catch(() => null);
  if (!r.ok || !cuerpo?.permisos)
    throw new Rechazo(cuerpo?.error?.mensaje ?? "El taller no respondió. Vuelve a intentarlo en un momento.", r.status);
  return cuerpo as Respuesta;
}

export const leerPermisos = (procesoId: number, clave: string) => pedir(procesoId, clave);
export const guardarPermiso = (procesoId: number, clave: string, cambio: Partial<Permisos>) =>
  pedir(procesoId, clave, { method: "PATCH", body: JSON.stringify(cambio) });
