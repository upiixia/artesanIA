import { Router, type NextFunction, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { almacenEspaciosMysql, type AlmacenEspacios, type Sembrar } from "../db/consultas-espacios.js";
import { limitar } from "../seguridad/limitar.js";

/** Una visita vive 48 horas. */
export const HORAS_DE_VISITA = 48;

const error = (res: Response, estado: number, codigo: string, mensaje: string) =>
  void res.status(estado).json({ error: { codigo, mensaje } });

/** Crea la copia completa o no deja nada. */
async function copiaNueva(almacen: AlmacenEspacios) {
  const espacio = await almacen.crear();
  try {
    await almacen.sembrar(espacio.id);
    const claves = await almacen.claves(espacio.id);
    if (!claves) throw new Error("La copia de la demo quedó sin taller");
    const venceEn = new Date(espacio.creadoEn.getTime() + HORAS_DE_VISITA * 3_600_000);
    return { espacio: { clave: espacio.clave, venceEn: venceEn.toISOString() }, ...claves };
  } catch (e) {
    await almacen.borrarVisita(espacio.id).catch(() => undefined);
    throw e;
  }
}

export function rutaEspacios({ almacen }: { almacen: AlmacenEspacios | null }): Router {
  const ruta = Router();
  const con = (usar: (almacen: AlmacenEspacios, req: Request, res: Response) => Promise<unknown>) =>
    async (req: Request, res: Response, next: NextFunction) => {
      if (!almacen) return error(res, 503, "sin-base-de-datos", "No hay base de datos configurada. Falta la variable DATABASE_URL.");
      res.set("Cache-Control", "no-store"); // la respuesta trae claves privadas
      try {
        await usar(almacen, req, res);
      } catch (e) {
        next(e);
      }
    };

  // El jurado puede entrar desde una misma red: el límite deja pasar a un salón completo.
  ruta.post("/espacios", limitar({ ventanaMs: 60_000, maximo: 40 }), con(async (a, _req, res) => {
    res.status(201).json(await copiaNueva(a));
  }));

  /** Reiniciar: borra la copia de quien manda su clave en X-Clave-Espacio y le da otra nueva. */
  ruta.post("/espacios/reiniciar", limitar({ ventanaMs: 60_000, maximo: 20 }), con(async (a, req, res) => {
    const clave = req.get("x-clave-espacio") ?? "";
    const actual = /^[0-9a-f]{32}$/.test(clave) ? await a.visitaPorClave(clave) : null;
    if (!actual)
      return error(res, 404, "espacio-no-encontrado", "Tu copia de la demo ya no existe: dura 48 horas. Abre una nueva desde el inicio.");
    // Primero la nueva: si algo falla, la visita conserva la que tenía.
    const nueva = await copiaNueva(a);
    if (!(await a.borrarVisita(actual.id))) {
      // Otro toque reinició primero: se queda la suya, y esta no se deja suelta.
      const sobra = await a.visitaPorClave(nueva.espacio.clave);
      if (sobra) await a.borrarVisita(sobra.id);
      return error(res, 409, "ya-se-reinicio", "Tu copia ya se reinició. Sigue en la que se abrió, o abre otra desde el inicio.");
    }
    res.status(201).json(nueva);
  }));
  return ruta;
}

/** Borra las visitas viejas ahora y cada hora. Devuelve cómo detenerlo. */
export function limpiarVisitas(almacen: Pick<AlmacenEspacios, "borrarVisitasViejas">, cadaMs = 3_600_000): () => void {
  const limpiar = () =>
    almacen.borrarVisitasViejas(HORAS_DE_VISITA).catch((e: unknown) => {
      console.error("No se pudieron borrar las visitas viejas:", e instanceof Error ? e.message : e);
    });
  void limpiar();
  const reloj = setInterval(limpiar, cadaMs);
  reloj.unref(); // no impide que el servidor se apague
  return () => clearInterval(reloj);
}

export default ({ pool }: { pool: Pool | null }): Router => {
  if (!pool) return rutaEspacios({ almacen: null });
  // `sembrar` es de ART-016. Se carga al usarse, para que esta ruta se pueda montar antes de que llegue.
  const sembrar: Sembrar = async (p, espacioId) => {
    const modulo = (await import(new URL("../db/sembrar.js", import.meta.url).href)) as { sembrar: Sembrar };
    return modulo.sembrar(p, espacioId);
  };
  const almacen = almacenEspaciosMysql(pool, sembrar);
  limpiarVisitas(almacen);
  return rutaEspacios({ almacen });
};
