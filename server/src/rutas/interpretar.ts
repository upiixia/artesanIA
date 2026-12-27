import { Router } from "express";
import type { Pool } from "mysql2/promise";
import { almacenLotesMysql, type AlmacenLotes } from "../db/consultas-lotes.js";
import { ErrorDeIa, type ReconocedorDePaso } from "../ia/interfaces.js";
import { crearIa, elegirMotor, registrarEnMysql } from "../ia/proveedor.js";
import { proponerPaso } from "../ia/reconocer-paso.js";
import { limitar } from "../seguridad/limitar.js";
import { manejar, responderError } from "./lotes.js";

export const MAXIMO_LETRAS = 500;

/**
 * `POST /api/lotes/:id/interpretar`: del aviso del taller (texto o voz ya transcrita) a un paso propuesto.
 * Nunca registra un evento: eso lo hace el botón Confirmar con `POST /api/lotes/:id/eventos`.
 */
export function rutaInterpretar({ almacen, ia, grabada = false }: { almacen: AlmacenLotes; ia: ReconocedorDePaso; grabada?: boolean }): Router {
  const ruta = Router();
  ruta.post("/lotes/:id/interpretar", limitar({ ventanaMs: 60_000, maximo: 10 }), manejar(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return responderError(res, 400, "id-invalido", "El número de lote no es válido.");
    // Primero quién es: sin la clave del taller no se dice nada sobre el cuerpo de la petición.
    const clave = req.headers["x-clave-maestro"];
    if (typeof clave !== "string" || !clave)
      return responderError(res, 401, "falta-la-clave", "Entra a Mi taller con la clave del taller para avisar un avance.");
    const lote = await almacen.lote(id);
    if (!lote) return responderError(res, 404, "lote-no-encontrado", "Ese lote no existe.");
    if (clave !== lote.taller.claveMaestro)
      return responderError(res, 403, "clave-incorrecta", "Esa clave no es la de este taller.");

    const dicho: unknown = req.body?.texto;
    const texto = typeof dicho === "string" ? dicho.trim() : "";
    if (!texto || texto.length > MAXIMO_LETRAS)
      return responderError(res, 400, "texto-invalido", `Di o escribe qué hiciste, en ${MAXIMO_LETRAS} letras como máximo.`);

    try {
      res.json(await proponerPaso(ia, texto, lote, grabada));
    } catch (e) {
      if (!(e instanceof ErrorDeIa)) throw e;
      console.error("No se pudo interpretar el aviso:", e.codigo);
      responderError(res, 503, "sin-interpretacion", "Ahora no se puede entender el aviso. Avisa con los botones.");
    }
  }));
  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router => {
  const ruta = Router();
  if (pool) {
    const motor = elegirMotor(process.env);
    ruta.use(rutaInterpretar({
      almacen: almacenLotesMysql(pool),
      ia: crearIa({ motor, registrar: registrarEnMysql(pool) }),
      grabada: motor.grabado,
    }));
  }
  return ruta;
};
