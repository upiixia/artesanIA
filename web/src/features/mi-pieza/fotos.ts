import { ultimaDelPaso, type FotoDeAviso } from "../foto-del-dia/logica";
import type { PasoVista } from "./vista";

type Pedir = (url: string) => Promise<Response>;

/** Las fotos públicas de un lote. null: no se pudo saber, y se conserva lo que ya se veía. */
export async function pedirFotos(_loteId: number, _pedir: Pedir = (url) => fetch(url)): Promise<FotoDeAviso[] | null> {
  return null;
}

/** La foto que acompaña al paso que se está viendo. */
export function fotoDelPasoVisto(_fotos: readonly FotoDeAviso[], _paso: Pick<PasoVista, "id" | "navegable">): FotoDeAviso | null {
  return null;
}
