import type { Uso } from "./interfaces.js";

/**
 * Único lugar con nombres de modelo. null: el equipo todavía no elige proveedor (IDEA.md §13), y ese uso
 * contesta con su respuesta grabada. Antes de poner un nombre, comprueba con una llamada real que existe.
 */
export const MODELOS: Record<Uso, string | null> = {
  transcribir: null,
  "extraer-pasos": null,
  "dirigir-escenas": null,
  "dibujar-componente": null, // el más capaz con salida estructurada
  "revisar-dibujo": null, // con visión
  "reconocer-paso": null, // rápido
};
