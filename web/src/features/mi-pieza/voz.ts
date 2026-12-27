import type { AudioDePaso } from "../../lib/audio-paso/api";
import type { PasoVista } from "./vista";

type Pedir = (url: string) => Promise<Response>;

/** Las voces publicadas del lote. null: no se pudo saber, y se conserva lo que ya se oía. */
export async function pedirVoces(loteId: number, pedir: Pedir = (url) => fetch(url)): Promise<AudioDePaso[] | null> {
  try {
    const res = await pedir(`/api/lotes/${loteId}/audios`);
    if (!res.ok) return null;
    const { audios } = (await res.json()) as { audios?: AudioDePaso[] };
    return Array.isArray(audios) ? audios : null;
  } catch {
    return null;
  }
}

/** La voz del taller para el paso visto. Un paso reservado o sin voz publicada no lleva nada. */
export function vozDelPasoVisto(voces: readonly AudioDePaso[], paso: Pick<PasoVista, "id" | "navegable">): string | null {
  if (!paso.navegable || paso.id === null) return null;
  return voces.find((v) => v.pasoId === paso.id)?.url ?? null;
}
