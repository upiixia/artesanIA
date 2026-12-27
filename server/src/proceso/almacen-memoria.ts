import { type AlmacenProcesos, type Cambio, VENCE_GENERANDO_SEGUNDOS, type Pregunta, type Proceso } from "./almacen.js";
import { ErrorProceso } from "./errores.js";

/** La clave del taller de prueba de la pieza 1. */
export const CLAVE_PRUEBA = "clave-de-prueba-1";

/**
 * Fake en memoria con la misma interfaz que el almacén de MySQL. Sin red ni base.
 * Las operaciones se serializan una tras otra, igual que el candado de fila en MySQL.
 * `reloj` es inyectable: así las pruebas adelantan el tiempo para ver el vencimiento.
 */
export function crearAlmacenMemoria(
  claves: ReadonlyMap<number, string> = new Map([[1, CLAVE_PRUEBA]]),
  reloj: () => Date = () => new Date(),
): AlmacenProcesos {
  const procesos = new Map<number, Proceso>();
  const altas = new Map<number, number>();
  const preguntas = new Map<number, Pregunta[]>();
  let siguiente = 1;
  let cola: Promise<unknown> = Promise.resolve();
  const enFila = <T>(tarea: () => Promise<T> | T): Promise<T> => {
    const r = cola.then(() => tarea());
    cola = r.catch(() => undefined);
    return r;
  };

  const copia = (p: Proceso): Proceso => structuredClone(p);
  const conVencimiento = (p: Proceso): Proceso => ({
    ...copia(p),
    vencido: p.estado === "generando" && reloj().getTime() - (altas.get(p.id) ?? 0) > VENCE_GENERANDO_SEGUNDOS * 1000,
  });

  return {
    crear: (piezaId, relato) =>
      enFila(() => {
        if (!claves.has(piezaId)) throw new ErrorProceso("pieza-no-existe", 404, "No existe esa pieza. Revisa el enlace.");
        const version = 1 + Math.max(0, ...[...procesos.values()].filter((p) => p.piezaId === piezaId).map((p) => p.version));
        const proceso: Proceso = { id: siguiente++, piezaId, version, relato, estado: "generando", pasos: [], vencido: false };
        procesos.set(proceso.id, copia(proceso));
        altas.set(proceso.id, reloj().getTime());
        return copia(proceso);
      }),

    leer: async (id) => {
      const p = procesos.get(id);
      return p ? conVencimiento(p) : null;
    },

    modificar: (id, cambiar) =>
      enFila(() => {
        const actual = procesos.get(id);
        if (!actual) return null;
        const { proceso, preguntasNuevas = [] }: Cambio = cambiar(conVencimiento(actual));
        procesos.set(id, copia(proceso));
        const lista = preguntas.get(id) ?? [];
        for (const texto of preguntasNuevas)
          lista.push({ id: lista.length + 1, texto, fuenteTitulo: null, fuenteUrl: null, respuesta: null, estado: "pendiente" });
        preguntas.set(id, lista);
        return copia(proceso);
      }),

    preguntas: async (id) => (preguntas.get(id) ?? []).map((p) => ({ ...p })),

    clavePorPieza: async (piezaId) => claves.get(piezaId) ?? null,

    clavePorProceso: async (id) => {
      const p = procesos.get(id);
      return p ? (claves.get(p.piezaId) ?? null) : null;
    },
  };
}
