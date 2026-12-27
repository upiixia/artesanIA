import { puntoActual, type EventoPaso } from "../../../shared/reglas/reglas.js";

// Reglas puras de la fila. Ninguna guarda nada: dicen qué cambiaría, y quien las llama lo guarda, con el lote
// bloqueado, cuando una persona toca el botón.

export type Lugar = {
  id: number;
  clienteId: number;
  turno: number;
  estado: "en-fila" | "apartado" | "confirmado" | "cancelado" | "entregado";
};
export type Lote = { lugares: number; guardadosPuesto: number; guardadosRotura: number; apartados: Lugar[] };
/** Un renglón de `apartados` que cambia. `resultado` dice por qué. */
export type Cambio = { id: number; estado: Lugar["estado"]; resultado: "no-confirmo" | "se-rompio" | null };

const porTurno = (a: Lugar, b: Lugar) => a.turno - b.turno;
const tieneLugar = (a: Lugar) => a.estado === "apartado" || a.estado === "confirmado" || a.estado === "entregado";

/** Ya se llegó al paso que eligió la maestra. Sale de lo que confirmó el taller, nunca del reloj. */
export function hayQueConfirmar(pasos: string[], eventos: EventoPaso[], pasoLimite: string | null): boolean {
  if (pasoLimite === null) return false;
  const limite = pasos.indexOf(pasoLimite);
  if (limite < 0) throw new Error("El paso límite no es de este proceso");
  return puntoActual(pasos, eventos).indice >= limite;
}

/**
 * Quienes no confirmaron sueltan su lugar y pasa a los siguientes de la fila, que ahora tienen que confirmar.
 * `sinConfirmar` son los que la maestra vio en su pantalla al tocar el botón: así un segundo toque no le quita
 * el lugar a quien acaba de recibirlo, ni a quien confirmó mientras tanto.
 */
export function cederLugares(lote: Lote, sinConfirmar: number[]): Cambio[] {
  const ceden = lote.apartados.filter((a) => a.estado === "apartado" && sinConfirmar.includes(a.id)).sort(porTurno);
  if (!ceden.length) return [];
  const ocupados = lote.apartados.filter(tieneLugar).length - ceden.length;
  const libres = Math.max(0, lote.lugares - lote.guardadosPuesto - lote.guardadosRotura - ocupados);
  const suben = lote.apartados.filter((a) => a.estado === "en-fila").sort(porTurno).slice(0, libres);
  return [
    ...ceden.map((a): Cambio => ({ id: a.id, estado: "cancelado", resultado: "no-confirmo" })),
    ...suben.map((a): Cambio => ({ id: a.id, estado: "apartado", resultado: null })),
  ];
}

/**
 * `rotas`: cuántas van en todo el lote. Las cubren las guardadas por si algo se rompe y las que no tienen dueño;
 * las del puesto de la maestra no se tocan. Si no alcanzan, se quedan sin pieza quienes apartaron al último.
 * Devuelve a quienes se quedan sin pieza. Vacío: todas quedaron cubiertas.
 */
export function repartirRotas(lote: Lote, rotas: number): Cambio[] {
  if (!Number.isInteger(rotas) || rotas < 0 || rotas > lote.lugares)
    throw new Error(`Las piezas rotas van de 0 a ${lote.lugares}`);
  const conLugar = lote.apartados.filter(tieneLugar);
  const buenas = lote.lugares - lote.guardadosPuesto - rotas;
  const faltan = Math.max(0, conLugar.length - buenas);
  const pendientes = conLugar.filter((a) => a.estado !== "entregado").sort(porTurno);
  return pendientes
    .slice(Math.max(0, pendientes.length - faltan))
    .map((a) => ({ id: a.id, estado: "cancelado", resultado: "se-rompio" }));
}

/** Con quiénes abre el siguiente lote: los que se quedaron sin pieza y dijeron que sí, en el orden en que habían apartado. */
export function primerosDelSiguienteLote(sinPieza: Lugar[], quieren: number[], paraApartar: number) {
  return sinPieza
    .filter((a) => quieren.includes(a.clienteId))
    .sort(porTurno)
    .map((a, i) => ({ clienteId: a.clienteId, turno: i + 1, estado: i < paraApartar ? ("apartado" as const) : ("en-fila" as const) }));
}
