import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { z } from "zod";
import { Componente as Esquema } from "../shared/contratos/proceso.js";

export type Componente = z.infer<typeof Esquema>;

const CARPETAS = ["fondos", "personas", "herramientas", "efectos"];

// Los JSON no se compilan: se buscan hacia arriba, así da igual si esto corre desde el código o desde server/dist.
function carpetaBiblioteca(): string {
  for (let dir = path.dirname(fileURLToPath(import.meta.url)); ; dir = path.dirname(dir)) {
    const candidata = path.join(dir, "biblioteca");
    if (CARPETAS.every((c) => existsSync(path.join(candidata, c)))) return candidata;
    if (dir === path.dirname(dir)) throw new Error("No se encontró la carpeta biblioteca/ con sus componentes");
  }
}

function leer(archivo: string): Componente {
  const r = Esquema.safeParse(JSON.parse(readFileSync(archivo, "utf8")));
  if (!r.success) throw new Error(`${archivo} no cumple el contrato: ${r.error.message}`);
  return r.data;
}

/** Los componentes dibujados a mano, ya validados. Son comunes a todos los talleres. */
export const BIBLIOTECA: readonly Componente[] = (() => {
  const raiz = carpetaBiblioteca();
  return CARPETAS.flatMap((carpeta) =>
    readdirSync(path.join(raiz, carpeta))
      .filter((archivo) => archivo.endsWith(".json"))
      .sort()
      .map((archivo) => leer(path.join(raiz, carpeta, archivo))),
  );
})();
