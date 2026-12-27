import type { AlmacenProcesos, Pregunta, Proceso } from "./almacen.js";

/** Fake en memoria con la misma interfaz que el almacén de MySQL. Sirve para las pruebas, sin red ni base. */
export function crearAlmacenMemoria(): AlmacenProcesos {
  const procesos = new Map<number, Proceso>();
  const preguntas = new Map<number, Pregunta[]>(); // sin filas: la pregunta llega de la base cuando exista
  let siguiente = 1;

  const copia = (p: Proceso): Proceso => structuredClone(p);

  return {
    async crear(piezaId, relato) {
      const version = 1 + Math.max(0, ...[...procesos.values()].filter((p) => p.piezaId === piezaId).map((p) => p.version));
      const proceso: Proceso = { id: siguiente++, piezaId, version, relato, estado: "generando", pasos: [] };
      procesos.set(proceso.id, copia(proceso));
      return copia(proceso);
    },
    async leer(id) {
      const p = procesos.get(id);
      return p ? copia(p) : null;
    },
    async guardar(proceso) {
      if (!procesos.has(proceso.id)) throw new Error(`No existe el proceso ${proceso.id}`);
      procesos.set(proceso.id, copia(proceso));
    },
    async preguntas(id) {
      return (preguntas.get(id) ?? []).map((p) => ({ ...p }));
    },
  };
}
