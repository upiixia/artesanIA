export type AudioDePaso = { pasoId: string; url: string; subidoEn: string };

async function pedir(ruta: string, opciones?: RequestInit): Promise<any> {
  const r = await fetch(ruta, opciones).catch(() => null);
  if (!r) throw new Error("No hay conexión. Inténtalo otra vez.");
  const cuerpo = await r.json().catch(() => null);
  if (!r.ok || !cuerpo) throw new Error(cuerpo?.error?.mensaje ?? "No se pudo completar. Inténtalo otra vez.");
  return cuerpo;
}

const rutaDe = (loteId: number, pasoId: string) => `/api/lotes/${loteId}/pasos/${encodeURIComponent(pasoId)}/audio`;

/** Qué pasos del lote se pueden oír. */
export const audiosDelLote = async (loteId: number): Promise<AudioDePaso[]> =>
  (await pedir(`/api/lotes/${loteId}/audios`)).audios;

/** Solo se llama cuando la maestra dijo que sí para este paso: el servidor rechaza el audio sin ese permiso. */
export const publicarVoz = async (loteId: number, pasoId: string, clave: string, audio: Blob): Promise<AudioDePaso> =>
  (await pedir(rutaDe(loteId, pasoId), {
    method: "POST", body: audio, headers: { "x-clave-maestro": clave, "x-permiso-voz": "si" },
  })).audio;

export const retirarVoz = async (loteId: number, pasoId: string, clave: string): Promise<void> =>
  void (await pedir(rutaDe(loteId, pasoId), { method: "DELETE", headers: { "x-clave-maestro": clave } }));
