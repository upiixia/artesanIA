import * as m001 from "./001-tablas.js";
import * as m002 from "./002-rotas.js";

export type Migracion = { nombre: string; sentencias: string[] };

/** En orden. Una migración publicada no se edita: los cambios van en un archivo nuevo, con el número siguiente. */
export const migraciones: Migracion[] = [m001, m002];
