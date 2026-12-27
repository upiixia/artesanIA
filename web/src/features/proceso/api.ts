// Las rutas de /api que usa esta pantalla. La clave del taller va en x-clave-maestro, como en /api/lotes.
import type { Componente } from "../../lib/motor/dibujar";
import type { VistaProceso } from "./logica";

/** Trae el mensaje del servidor, que ya dice qué hacer. `estado` es 0 si no hubo conexión. */
export class ErrorDelTaller extends Error {
  readonly estado: number;
  constructor(mensaje: string, estado: number) {
    super(mensaje);
    this.estado = estado;
  }
}

export type Ejemplo = { taller: { claveMaestro: string }; piezas: { id: number; nombre: string }[] };
export type PiezaDelTaller = { nombre: string; taller: { nombre: string; ficticio: boolean } };
export type CambiosPaso = {
  titulo?: string; cita?: string; duracionDicha?: string | null; reservado?: boolean; orden?: number; quitar?: boolean;
};

export function crearApi(base = "") {
  async function pedir<T>(ruta: string, { clave, metodo = "GET", cuerpo }: { clave?: string; metodo?: string; cuerpo?: unknown } = {}) {
    let r: Response;
    try {
      r = await fetch(`${base}/api${ruta}`, {
        method: metodo,
        cache: "no-store",
        headers: {
          ...(cuerpo === undefined ? {} : { "Content-Type": "application/json" }),
          ...(clave === undefined ? {} : { "x-clave-maestro": clave }),
        },
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      });
    } catch {
      throw new ErrorDelTaller("No pudimos conectar con el taller. Revisa tu conexión y vuelve a intentarlo.", 0);
    }
    const json = (await r.json().catch(() => null)) as (T & { error?: { mensaje?: string } }) | null;
    if (!r.ok || json === null)
      throw new ErrorDelTaller(json?.error?.mensaje ?? "El taller no respondió como esperábamos. Vuelve a intentarlo.", r.status);
    return json as T;
  }

  const paso = (id: number, pasoId: string) => `/procesos/${id}/pasos/${encodeURIComponent(pasoId)}`;
  return {
    /** Una copia de la demo con sus claves: el "Ejemplo ficticio". */
    ejemplo: () => pedir<Ejemplo>("/espacios", { metodo: "POST" }),
    pieza: (id: number) => pedir<PiezaDelTaller>(`/piezas/${id}`),
    crear: (clave: string, piezaId: number, relato: string) =>
      pedir<{ id: number }>("/procesos", { clave, metodo: "POST", cuerpo: { piezaId, relato } }),
    leer: (clave: string, id: number) => pedir<VistaProceso>(`/procesos/${id}`, { clave }),
    agregar: (clave: string, id: number, cuerpo: { titulo: string; cita: string }) =>
      pedir<VistaProceso>(`/procesos/${id}/pasos`, { clave, metodo: "POST", cuerpo }),
    cambiar: (clave: string, id: number, pasoId: string, cuerpo: CambiosPaso) =>
      pedir<VistaProceso>(paso(id, pasoId), { clave, metodo: "PATCH", cuerpo }),
    aprobar: (clave: string, id: number) => pedir<VistaProceso>(`/procesos/${id}/aprobar`, { clave, metodo: "POST" }),
    /** Los dibujos nuevos que ya se aprobaron entran en lugar de su sustituto. */
    dibujos: (clave: string, id: number) =>
      pedir<{ dibujos: { slug: string; estado: string; dibujo: Componente }[] }>(`/procesos/${id}/como-se-dibujo`, { clave }),
  };
}
