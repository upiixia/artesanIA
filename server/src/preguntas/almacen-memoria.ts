import { seCierraCon, type AlmacenPreguntas, type Contexto, type Pregunta } from "./almacen.js";

/** Fake en memoria. `procesos` son los que existen; las preguntas se van guardando. */
export function almacenPreguntasEnMemoria(procesos: Contexto[]): AlmacenPreguntas {
  const preguntas: Pregunta[] = [];
  const contexto = (id: number) => procesos.find((p) => p.procesoId === id) ?? null;
  const deLaPieza = (piezaId: number) =>
    preguntas.filter((q) => contexto(q.procesoId)?.piezaId === piezaId).map((q) => ({ ...q }));

  return {
    async contexto(id) {
      return contexto(id);
    },
    async deLaPieza(piezaId) {
      return deLaPieza(piezaId);
    },
    async deProceso(id) {
      return preguntas.filter((q) => q.procesoId === id).map((q) => ({ ...q }));
    },
    async agregar(procesoId, decidir) {
      const proceso = contexto(procesoId);
      if (!proceso) return [];
      const nuevas = decidir(deLaPieza(proceso.piezaId)).map(
        (n, i): Pregunta => ({ ...n, id: preguntas.length + i + 1, procesoId, respuesta: null, estado: "pendiente" }),
      );
      preguntas.push(...nuevas);
      return nuevas.map((q) => ({ ...q }));
    },
    async esClaveDeTaller(clave) {
      return procesos.some((p) => p.claveMaestro === clave);
    },
    async pregunta(id) {
      const q = preguntas.find((p) => p.id === id);
      return q ? { ...q, claveMaestro: contexto(q.procesoId)!.claveMaestro } : null;
    },
    async contestar(id, cambio) {
      const q = preguntas.find((p) => p.id === id);
      if (!q) return null;
      if (q.estado === "pendiente") {
        const piezaId = contexto(q.procesoId)!.piezaId;
        const iguales = preguntas.filter((p) => contexto(p.procesoId)?.piezaId === piezaId && seCierraCon(q, p));
        for (const p of [q, ...iguales]) Object.assign(p, cambio);
      }
      return { ...q };
    },
  };
}
