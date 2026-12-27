// Reglas de la pantalla "Crear proceso", sin React ni red: se prueban solas.
import type { Escena } from "../../lib/motor/dibujar";

export type Paso = {
  id: string; orden: number; titulo: string; cita: string; duracionDicha: string | null; reservado: boolean; escena: Escena;
};
export type Pregunta = { id: number; texto: string; estado: "pendiente" | "respondida" | "saltada" };
/** Lo que devuelven las rutas de /api/procesos (server/src/rutas/procesos.ts, `vista`). */
export type VistaProceso = {
  id: number;
  piezaId: number;
  version: number;
  estado: "generando" | "borrador" | "aprobado";
  relato: string;
  pasos: Paso[];
  preguntas: Pregunta[];
  grabada: boolean;
};

export const AVISO_RESERVADO = "Hay un paso que el taller prefiere guardar";
/** El mínimo que acepta el servidor para aprobar. */
export const MINIMO_PASOS = 2;
export const MAXIMO_PASOS = 14;
export const CADA_CONSULTA_MS = 3000;

export const puedeAprobar = (p: Pick<VistaProceso, "estado" | "pasos">) =>
  p.estado === "borrador" && p.pasos.length >= MINIMO_PASOS;

export type Aprobacion = "listo" | "confirmando" | "enviando";
export type Toque = "aprobar" | "confirmar" | "cancelar";

/** Tiempo mínimo desde que se abre la pregunta hasta que "Sí, aprobar" acepta un toque. */
export const ESPERA_CONFIRMAR_MS = 600;

/** Un toque de confirmar que llega antes de la espera es el segundo del doble toque sobre "Aprobar el proceso". */
export const confirmacionLista = (abiertaEn: number, ahora: number): boolean => ahora - abiertaEn >= ESPERA_CONFIRMAR_MS;

/** Aprobar no se manda con un solo toque: primero se pregunta. `enviar` es true una sola vez. */
export function tocarAprobacion(fase: Aprobacion, toque: Toque, puedeConfirmar = true): { fase: Aprobacion; enviar: boolean } {
  if (fase === "listo" && toque === "aprobar") return { fase: "confirmando", enviar: false };
  if (fase === "confirmando" && toque === "confirmar") return puedeConfirmar ? { fase: "enviando", enviar: true } : { fase, enviar: false };
  if (fase === "confirmando" && toque === "cancelar") return { fase: "listo", enviar: false };
  return { fase, enviar: false };
}

/** Las frases del relato, para elegir una sin volver a escribirla. El servidor exige que la frase venga del relato. */
export const frases = (relato: string): string[] =>
  (relato.match(/[^.!?;\n]+[.!?;]*/g) ?? [])
    .map((f) => f.trim().slice(0, 280).trim())
    .filter((f) => f.length >= 3);

const numero = (v: string | null) => (v && /^[1-9]\d{0,14}$/.test(v) ? Number(v) : null);

/** La pieza y el proceso viajan en la dirección (/proceso?pieza=3&proceso=12). La clave del taller, nunca. */
export function leerDireccion(busqueda: string): { pieza: number | null; proceso: number | null } {
  const p = new URLSearchParams(busqueda);
  return { pieza: numero(p.get("pieza")), proceso: numero(p.get("proceso")) };
}

export function escribirDireccion(busqueda: string, datos: { pieza: number | null; proceso: number | null }): string {
  const p = new URLSearchParams(busqueda);
  for (const [nombre, valor] of Object.entries(datos)) {
    if (valor === null) p.delete(nombre);
    else p.set(nombre, String(valor));
  }
  const texto = p.toString();
  return texto ? `?${texto}` : "";
}

/** Lo que una escena todavía no tiene dibujado: se ve el sustituto. */
export const sinDibujo = (paso: Paso, dibujados: { has(slug: string): boolean }): string[] =>
  paso.escena.faltantes.filter((f) => !dibujados.has(f.slug)).map((f) => f.descripcion);

/** El servidor guarda una pregunta por cada paso cuya frase no estaba en el relato: se cuentan en una sola nota. */
const SIN_FRASE = /^No encontramos en el relato la frase/;

export function resumirPreguntas(preguntas: Pregunta[]) {
  const pendientes = preguntas.filter((q) => q.estado === "pendiente");
  const otras = pendientes.filter((q) => !SIN_FRASE.test(q.texto));
  const n = pendientes.length - otras.length;
  const nota = n === 0 ? null
    : n === 1 ? "No encontramos la frase de 1 paso: agrégalo a mano."
    : `No encontramos la frase de ${n} pasos: agrégalos a mano.`;
  return { nota, otras };
}
