import { z } from "zod";
import { RespuestaFuentesSchema, type EntradaFuentes, type RespuestaFuentes } from "./esquemas.js";
import type { Fuentes } from "./fuentes.js";

const EntradaCacheSchema = z.object({
  valor: RespuestaFuentesSchema,
  guardadoEn: z.number(),
});

export const VIGENCIA_MS = 7 * 24 * 60 * 60 * 1000;

export interface AlmacenCache {
  leer(clave: string): Promise<{ valor: RespuestaFuentes; guardadoEn: number } | null>;
  guardar(clave: string, valor: RespuestaFuentes, guardadoEn: number): Promise<void>;
}

/** Fake en memoria del almacén de caché. */
export function crearAlmacenCacheEnMemoria(): AlmacenCache {
  const mapa = new Map<string, { valor: RespuestaFuentes; guardadoEn: number }>();
  return {
    async leer(clave) {
      return mapa.get(clave) ?? null;
    },
    async guardar(clave, valor, guardadoEn) {
      mapa.set(clave, { valor, guardadoEn });
    },
  };
}

const normalizar = (texto: string) => texto.trim().toLowerCase().replace(/\s+/g, " ");

const claveDe = (e: EntradaFuentes) => [e.oficio, e.tecnica, e.localidad].map(normalizar).join("|");

/**
 * Guarda 7 días cada respuesta por consulta. No guarda respuestas vacías:
 * un fallo de red no debe quedarse una semana en caché.
 * Nunca lanza: si leer falla o lo leído no valida, se consulta como si no hubiera caché;
 * si guardar falla, se devuelve el resultado igual.
 */
export function conCache(inner: Fuentes, almacen: AlmacenCache, reloj: () => number): Fuentes {
  return {
    async buscar(entrada) {
      const clave = claveDe(entrada);
      const previa = await leerSeguro(almacen, clave);
      if (previa && reloj() - previa.guardadoEn < VIGENCIA_MS) return previa.valor;

      const respuesta = await inner.buscar(entrada);
      if (respuesta.fuentes.length > 0) {
        try {
          await almacen.guardar(clave, respuesta, reloj());
        } catch {
          // Guardar falla (incluso si lanza de forma síncrona): el resultado se devuelve igual.
        }
      }
      return respuesta;
    },
  };
}

async function leerSeguro(almacen: AlmacenCache, clave: string) {
  try {
    const leido = EntradaCacheSchema.safeParse(await almacen.leer(clave));
    return leido.success ? leido.data : null;
  } catch {
    return null;
  }
}
