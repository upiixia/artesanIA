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

/** Contesta siempre lo mismo por uso: la respuesta de `demo/respuestas/<uso>.json`. No usa la red. */
export const crearMotorGrabado = (): Motor => ({
  grabado: true,
  modelo: () => MODELO_GRABADO,
  async llamar(uso) {
    const { salida } = JSON.parse(await readFile(path.join(carpetaRespuestas(), `${uso}.json`), "utf8"));
    return { salida, tokens: null };
  },
});
