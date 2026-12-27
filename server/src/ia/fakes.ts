import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { citaExiste } from "../../../shared/reglas/reglas.js";
import type { Motor, Uso } from "./interfaces.js";

export const MODELO_GRABADO = "respuesta-grabada";

// Los JSON no se compilan: se buscan hacia arriba, así da igual si esto corre desde el código o desde server/dist.
function carpetaRespuestas(): string {
  for (let dir = path.dirname(fileURLToPath(import.meta.url)); ; dir = path.dirname(dir)) {
    const candidata = path.join(dir, "demo", "respuestas");
    if (existsSync(candidata)) return candidata;
    if (dir === path.dirname(dir)) throw new Error("No se encontró la carpeta demo/respuestas/");
  }
}

const leerGrabada = async (uso: string, carpeta = "respuestas") =>
  JSON.parse(await readFile(path.join(carpetaRespuestas(), "..", carpeta, `${uso}.json`), "utf8")).salida;

/** Del tapete se reconoce su relato por las frases grabadas, y sus pasos por la frase o por el id. */
async function esDelTapete(entrada: unknown): Promise<boolean> {
  const { relato, pasos } = entrada as { relato?: string; pasos?: { id: string; cita?: string }[] };
  if (relato === undefined && !pasos) return false;
  const citas: string[] = (await leerGrabada("extraer-pasos", "tapete")).pasos.map((p: { cita: string }) => p.cita);
  if (relato !== undefined) return citas.some((cita) => citaExiste(cita, relato));
  const escenas: { pasoId: string }[] = (await leerGrabada("dirigir-escenas", "tapete")).escenas;
  const ids = escenas.map((e) => e.pasoId);
  return pasos!.some((p) => ids.includes(p.id) || citas.includes(p.cita ?? ""));
}

/** Lo que se contesta del tapete en los usos que no tienen grabación suya: nada. Nunca lo de la cerámica. */
const SIN_GRABACION_DEL_TAPETE: Partial<Record<Uso, unknown>> = {
  "reconocer-paso": { pasoId: null },
  "generar-preguntas": { preguntas: [] },
};

/** La grabación que toca: la del tapete si la entrada es suya y, si no, la de `demo/respuestas/`. */
async function grabacion(uso: Uso, entrada: unknown): Promise<unknown> {
  const tieneLaSuya = uso === "extraer-pasos" || uso === "dirigir-escenas";
  if ((tieneLaSuya || uso in SIN_GRABACION_DEL_TAPETE) && (await esDelTapete(entrada))) {
    return tieneLaSuya ? leerGrabada(uso, "tapete") : SIN_GRABACION_DEL_TAPETE[uso];
  }
  return leerGrabada(uso);
}

/**
 * La grabación nombra los pasos a su manera y cada proceso a la suya. Si el proceso trae la misma cantidad
 * de pasos que la grabación, cada id grabado se cambia por el del paso que ocupa su mismo lugar.
 * Si los ids ya son los grabados, en cualquier orden, no se cambia nada: cada paso conserva su escena.
 * Con otra cantidad no se adivina: la respuesta sale tal cual y el proveedor la rechaza.
 */
async function conLosIdsDados(uso: string, entrada: unknown, salida: unknown): Promise<unknown> {
  if (uso !== "dirigir-escenas" && uso !== "reconocer-paso") return salida;
  const dados = (entrada as { pasos?: { id: string }[] }).pasos?.map((p) => p.id) ?? [];
  const escenas: { pasoId: string }[] = uso === "dirigir-escenas"
    ? (salida as { escenas: { pasoId: string }[] }).escenas
    : (await leerGrabada("dirigir-escenas")).escenas;
  const grabados = escenas.map((e) => e.pasoId);
  if (grabados.length !== dados.length || grabados.every((id) => dados.includes(id))) return salida;
  const propio = (id: string | null) => (id === null ? null : dados[grabados.indexOf(id)] ?? id);
  if (uso === "reconocer-paso") return { ...(salida as object), pasoId: propio((salida as { pasoId: string | null }).pasoId) };
  return { ...(salida as object), escenas: escenas.map((e) => ({ ...e, pasoId: propio(e.pasoId) })) };
}

/** Contesta con lo grabado en `demo/`: la jarra, o el tapete si la entrada es del tapete. No usa la red. */
export const crearMotorGrabado = (): Motor => ({
  grabado: true,
  modelo: () => MODELO_GRABADO,
  async llamar(uso, entrada) {
    return { salida: await conLosIdsDados(uso, entrada, await grabacion(uso, entrada)), tokens: null };
  },
});
