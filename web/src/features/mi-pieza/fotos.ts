import { ultimaDelPaso, type FotoDeAviso } from "../foto-del-dia/logica";
import type { PasoVista } from "./vista";

type Pedir = (url: string) => Promise<Response>;

/** Las fotos públicas de un lote. null: no se pudo saber, y se conserva lo que ya se veía. */
export async function pedirFotos(loteId: number, pedir: Pedir = (url) => fetch(url)): Promise<FotoDeAviso[] | null> {
  try {
    const res = await pedir(`/api/lotes/${loteId}/fotos`);
    if (!res.ok) return null;
    const { fotos } = (await res.json()) as { fotos?: FotoDeAviso[] };
    return Array.isArray(fotos) ? fotos : null;
  } catch {
    return null;
  }
}

/** La foto que acompaña al paso que se está viendo. Un paso reservado o que falta nunca lleva foto. */
export function fotoDelPasoVisto(fotos: readonly FotoDeAviso[], paso: Pick<PasoVista, "id" | "navegable">): FotoDeAviso | null {
  return paso.navegable && paso.id !== null ? ultimaDelPaso(fotos, paso.id) : null;
}
