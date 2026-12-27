import type { RequestHandler } from "express";

export type OpcionesLimite = {
  ventanaMs: number;
  maximo: number;
  /** Reloj en milisegundos. Las pruebas ponen el suyo. */
  ahora?: () => number;
};

/**
 * Máximo de peticiones por dirección y ruta en cada ventana de tiempo. Vive en memoria: se reinicia con el proceso.
 * Va dentro de la ruta (`router.post("/procesos", limitar(...), ...)`). Puesto con `use`, todo lo que cubre
 * comparte una cuenta.
 */
export function limitar({ ventanaMs, maximo, ahora = Date.now }: OpcionesLimite): RequestHandler {
  const cuentas = new Map<string, { cuantas: number; termina: number }>();
  // Se cuenta por la ruta registrada, no por el texto de la dirección: cambiar el id o las mayúsculas no abre otra cuenta.
  const rutas = new Map<unknown, number>();
  const numeroDe = (ruta: unknown) => {
    if (!rutas.has(ruta)) rutas.set(ruta, rutas.size);
    return rutas.get(ruta);
  };
  let proximaLimpieza = 0;

  return (req, res, next) => {
    const t = ahora();
    if (t >= proximaLimpieza) {
      for (const [clave, c] of cuentas) if (t >= c.termina) cuentas.delete(clave);
      proximaLimpieza = t + ventanaMs;
    }

    const clave = `${req.ip} ${req.method} ${numeroDe(req.route)}`;
    let cuenta = cuentas.get(clave);
    if (!cuenta || t >= cuenta.termina) {
      cuenta = { cuantas: 0, termina: t + ventanaMs };
      cuentas.set(clave, cuenta);
    }
    if (cuenta.cuantas < maximo) {
      cuenta.cuantas++;
      return next();
    }

    const segundos = Math.ceil((cuenta.termina - t) / 1000);
    res.set("Retry-After", String(segundos)).status(429).json({
      error: {
        codigo: "demasiadas-peticiones",
        mensaje: `Hiciste muchas peticiones seguidas. Espera ${segundos} ${segundos === 1 ? "segundo" : "segundos"} e intenta de nuevo.`,
      },
    });
  };
}
