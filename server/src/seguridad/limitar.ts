import type { Request, RequestHandler } from "express";

export type OpcionesLimite = {
  ventanaMs: number;
  maximo: number;
  /** Reloj en milisegundos. Las pruebas ponen el suyo. */
  ahora?: () => number;
};

// Va dentro de la ruta (`router.post("/procesos/:id", limitar(...), ...)`): así cuenta por
// "/procesos/:id" y cambiar el id no abre otra cuenta.
const claveDe = (req: Request) =>
  `${req.ip} ${req.method} ${req.baseUrl}${req.route ? String(req.route.path) : req.path}`;

/** Máximo de peticiones por dirección y ruta en cada ventana de tiempo. Vive en memoria: se reinicia con el proceso. */
export function limitar({ ventanaMs, maximo, ahora = Date.now }: OpcionesLimite): RequestHandler {
  const cuentas = new Map<string, { cuantas: number; termina: number }>();
  let proximaLimpieza = 0;

  return (req, res, next) => {
    const t = ahora();
    if (t >= proximaLimpieza) {
      for (const [clave, c] of cuentas) if (t >= c.termina) cuentas.delete(clave);
      proximaLimpieza = t + ventanaMs;
    }

    const clave = claveDe(req);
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
