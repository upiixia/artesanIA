import type { Uso } from "./interfaces.js";

/**
 * Único lugar con nombres de modelo. El proveedor es Claude. null: ese uso contesta con su respuesta grabada.
 * Antes de cambiar un nombre, comprueba con una llamada real que existe: `scripts/probar-ia.ts`.
 */
export const MODELOS: Record<Uso, string | null> = {
  transcribir: null, // Claude no recibe audio: falta elegir otro servicio para la voz
  "extraer-pasos": "claude-opus-5-6",
  "dirigir-escenas": "claude-opus-5-6",
  "dibujar-componente": "claude-opus-5-6",
  "revisar-dibujo": "claude-opus-5-6",
  "reconocer-paso": "claude-opus-5-6",
  "generar-preguntas": "claude-opus-5-6",
};
