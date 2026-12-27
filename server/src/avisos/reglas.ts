import { puntoActual, type EventoPaso } from "../../../shared/reglas/reglas.js";
import type { Cambio, Lote } from "../fila/reglas.js";

// Reglas puras de los avisos: a quién y con qué palabras. Quien las llama los guarda.
export type AvisoNuevo = { clienteId: number; texto: string };

/** "Tu jarra está lista". Si no se sabe cómo concuerda el nombre, no se adivina. */
export function textoLista(pieza: string): string {
  const nombre = pieza.trim().split(/\s+/)[0].toLowerCase();
  if (nombre.endsWith("a")) return `Tu ${nombre} está lista`;
  if (nombre.endsWith("o")) return `Tu ${nombre} está listo`;
  return `Tu pieza está lista: ${pieza}`;
}
// Sin cuántas quedaron: el número cambia, y con el mismo texto se puede retirar.
export const textoSinDueno = (pieza: string): string => `Quedaron piezas sin dueño: ${pieza}. Pediste que te avisáramos.`;

/** Por qué cambió el lugar de una persona. null: ese cambio no se avisa. */
export function textoDeCambio(pieza: string, turno: number, { estado, resultado }: Pick<Cambio, "estado" | "resultado">): string | null {
  if (resultado === "se-rompio")
    return `Se rompieron más piezas de las guardadas y tu lugar ${turno} de ${pieza} se quedó sin la suya. Puedes pedir que te avisemos si hay otra.`;
  if (resultado === "no-confirmo") return `Tu lugar ${turno} de ${pieza} quedó libre porque no se confirmó.`;
  if (estado === "apartado") return `Ya tienes lugar en el lote de ${pieza}. Confirma si lo quieres.`;
  return null;
}

/** Terminar el último paso avisa; anular ese fin retira el aviso, porque dejó de ser cierto. */
export function queHacer(pasos: string[], antes: EventoPaso[], nuevo: EventoPaso): "avisar" | "retirar" | null {
  const estabaLista = puntoActual(pasos, antes).estado === "lista";
  const estaLista = puntoActual(pasos, [...antes, nuevo]).estado === "lista";
  return estabaLista === estaLista ? null : estaLista ? "avisar" : "retirar";
}

/**
 * Un aviso por persona con lugar. Y si salieron bien piezas que no son de nadie ni del puesto de la maestra,
 * también a quienes pidieron que les avisaran y no tienen la suya.
 */
export function avisosAlTerminar(pieza: string, lote: Lote, pedidos: number[]): { listas: AvisoNuevo[]; sinDueno: AvisoNuevo[] } {
  const conLugar = lote.apartados.filter((a) => a.estado === "apartado" || a.estado === "confirmado" || a.estado === "entregado");
  const duenos = new Set(conLugar.map((a) => a.clienteId));
  const sobran = lote.lugares - lote.guardadosPuesto - lote.rotas - conLugar.length;
  return {
    listas: [...duenos].map((clienteId) => ({ clienteId, texto: textoLista(pieza) })),
    sinDueno: sobran > 0
      ? pedidos.filter((id) => !duenos.has(id)).map((clienteId) => ({ clienteId, texto: textoSinDueno(pieza) }))
      : [],
  };
}
