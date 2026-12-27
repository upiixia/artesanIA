import { z } from "zod";
import { conCache, crearAlmacenCacheEnMemoria, type AlmacenCache } from "./cache.js";
import { crearFuentesTavily, type ClienteMcp } from "./tavily.js";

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
  grabada: z.boolean(),
});

export type EntradaFuentes = z.infer<typeof EntradaSchema>;
export type Fuente = z.infer<typeof FuenteSchema>;
/** true en grabada: la respuesta viene de una grabación de demostración, no de una búsqueda real. */
export type RespuestaFuentes = z.infer<typeof RespuestaFuentesSchema>;

export interface Fuentes {
  buscar(entrada: EntradaFuentes): Promise<RespuestaFuentes>;
}

const FUENTE_GRABADA: Fuente = {
  titulo: "Fuente grabada de demostración (no es una búsqueda real)",
  url: "https://example.com/demo-quema",
  extracto: "Describe dos quemas en el oficio: una para cocer el barro y otra para fijar el color.",
};

/** Fake: una fuente grabada que describe dos quemas. Para avanzar sin llave. */
export function crearFuentesFake(): Fuentes {
  return {
    async buscar() {
      return { fuentes: [FUENTE_GRABADA], grabada: true };
    },
  };
}

export type OpcionesFuentes = {
  /** Solo para pruebas: reemplaza la conexión real al MCP de Tavily. */
  crearCliente?: (apiKey: string) => Promise<ClienteMcp>;
  almacen?: AlmacenCache;
  reloj?: () => number;
};

/**
 * Elige la implementación: sin TAVILY_API_KEY o con DEMO_MODE=1 usa el Fake.
 * Siempre queda detrás de la caché de 7 días.
 */
export function crearFuentes(env: Record<string, string | undefined>, opciones: OpcionesFuentes = {}): Fuentes {
  const apiKey = env.TAVILY_API_KEY?.trim();
  const base =
    !apiKey || env.DEMO_MODE === "1"
      ? crearFuentesFake()
      : crearFuentesTavily({ apiKey, crearCliente: opciones.crearCliente });
  return conCache(base, opciones.almacen ?? crearAlmacenCacheEnMemoria(), opciones.reloj ?? Date.now);
}
