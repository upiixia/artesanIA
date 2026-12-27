import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Motor } from "./interfaces.js";

export const MODELO_GRABADO = "respuesta-grabada";

// Los JSON no se compilan: se buscan hacia arriba, así da igual si esto corre desde el código o desde server/dist.
function carpetaRespuestas(): string {
  for (let dir = path.dirname(fileURLToPath(import.meta.url)); ; dir = path.dirname(dir)) {
    const candidata = path.join(dir, "demo", "respuestas");
    if (existsSync(candidata)) return candidata;
    if (dir === path.dirname(dir)) throw new Error("No se encontró la carpeta demo/respuestas/");
  }
}

const leerGrabada = async (uso: string) =>
  JSON.parse(await readFile(path.join(carpetaRespuestas(), `${uso}.json`), "utf8")).salida;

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

/** Contesta siempre lo mismo por uso: la respuesta de `demo/respuestas/<uso>.json`. No usa la red. */
export const crearMotorGrabado = (): Motor => ({
  grabado: true,
  modelo: () => MODELO_GRABADO,
  async llamar(uso, entrada) {
    return { salida: await conLosIdsDados(uso, entrada, await leerGrabada(uso)), tokens: null };
  },
});
