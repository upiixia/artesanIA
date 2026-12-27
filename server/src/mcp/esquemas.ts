// Esquemas y tipos de la búsqueda de fuentes. Sin dependencias de otros módulos de mcp/:
// así no hay ciclos de import (fuentes -> cache -> esquemas).
import { z } from "zod";

// Lo único que sale del servidor hacia la búsqueda: oficio, técnica y localidad.
// Zod descarta cualquier otro campo (nombres, relato, datos de clientes).
export const EntradaSchema = z.object({
  oficio: z.string().trim().min(1).max(100),
  tecnica: z.string().trim().min(1).max(100),
  localidad: z.string().trim().min(1).max(100),
});

export const FuenteSchema = z.object({
  titulo: z.string().min(1).max(300),
  // Solo http y https: un enlace javascript:, data: o file: no llega a la pantalla.
  url: z
    .url()
    .max(2000)
    .refine((u) => /^https?:\/\//i.test(u), "solo http o https"),
  extracto: z.string().max(1000),
});

export const RespuestaFuentesSchema = z.object({
  fuentes: z.array(FuenteSchema),
  // true: la respuesta viene de una grabación de demostración, no de una búsqueda real.
  grabada: z.boolean(),
});

export type EntradaFuentes = z.infer<typeof EntradaSchema>;
export type Fuente = z.infer<typeof FuenteSchema>;
export type RespuestaFuentes = z.infer<typeof RespuestaFuentesSchema>;
