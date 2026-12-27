// Lo que "Mi taller" decide sobre la voz de la maestra en un paso. Sin React ni red: se prueba con node:test.
import type { AudioDePaso } from "../../lib/audio-paso/api";
import type { Lote } from "./logica";

/**
 * El paso al que se le puede poner la voz: el que está en curso, o el siguiente si ninguno lo está.
 * Null si el lote ya está listo, si ese paso es reservado (su audio no se publica) o si no tiene nombre público.
 */
export function pasoParaVoz(lote: Lote): { id: string; titulo: string } | null {
  const { punto } = lote;
  if (punto.estado === "lista") return null;
  const indice = punto.estado === "en-curso" ? punto.numero - 1 : punto.numero;
  const paso = lote.pasos[indice];
  if (!paso || paso.id === null || paso.reservado || paso.titulo === null) return null;
  return { id: paso.id, titulo: paso.titulo };
}

/** La lista de voces del lote con el paso cambiado: se pone la nueva, o se quita si `audio` es null. */
export function conAudioDePaso(antes: AudioDePaso[], pasoId: string, audio: AudioDePaso | null): AudioDePaso[] {
  const sinEste = antes.filter((a) => a.pasoId !== pasoId);
  return audio ? [...sinEste, audio] : sinEste;
}
