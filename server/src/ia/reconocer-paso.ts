import { puntoActual, type EventoPaso } from "../../../shared/reglas/reglas.js";
import { ErrorDeIa, type ReconocedorDePaso } from "./interfaces.js";

/** Lo que se le propone al taller. Nada se guarda hasta que toque Confirmar. */
export type Propuesta = { pasoId: string; titulo: string; tipo: "empezo" | "termino" };
export type Interpretacion = { propuesta: Propuesta | null; pregunta: string; grabada: boolean };
export type LoteAInterpretar = { pasos: { id: string; titulo: string }[]; eventos: EventoPaso[] };

const sinPropuesta = (pregunta: string, grabada: boolean): Interpretacion => ({ propuesta: null, pregunta, grabada });
const NO_SE_CUAL = "No supe de qué paso hablas. Elígelo con los botones.";

/**
 * Del aviso del taller a un paso del lote. Solo propone lo que el taller sí podría confirmar:
 * terminar el paso en curso o empezar el que sigue. En cualquier otro caso, pregunta.
 * Si la IA no contesta, lanza `ErrorDeIa`.
 * `motorGrabado`: una respuesta que se descarta no dice de dónde vino; con esto se marca igual que las demás.
 */
export async function proponerPaso(ia: ReconocedorDePaso, aviso: string, lote: LoteAInterpretar, motorGrabado = false): Promise<Interpretacion> {
  const pasos = lote.pasos.map(({ id, titulo }) => ({ id, titulo }));
  let respuesta;
  try {
    respuesta = await ia.reconocerPaso({ aviso, pasos });
  } catch (e) {
    // Contestó, pero con algo que no sirve (como un paso que no es de la lista): se descarta y se pregunta.
    if (e instanceof ErrorDeIa && e.codigo === "no-valida") return sinPropuesta(NO_SE_CUAL, motorGrabado);
    throw e;
  }
  const { datos, grabada } = respuesta;
  const lugar = pasos.findIndex((p) => p.id === datos.pasoId);
  if (lugar < 0) return sinPropuesta(NO_SE_CUAL, grabada);

  const { id: pasoId, titulo } = pasos[lugar];
  const punto = puntoActual(pasos.map((p) => p.id), lote.eventos);
  const tipo = punto.estado === "en-curso" && lugar === punto.indice ? "termino" as const
    : punto.estado !== "lista" && lugar === punto.indice + 1 ? "empezo" as const
    : null;
  if (!tipo) return sinPropuesta(`El paso «${titulo}» no es el que toca ahora. Revisa y avisa con los botones.`, grabada);
  const verbo = tipo === "empezo" ? "Empezó" : "Terminó";
  return { propuesta: { pasoId, titulo, tipo }, pregunta: `¿${verbo} el paso «${titulo}»?`, grabada };
}
