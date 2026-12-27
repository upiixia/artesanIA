import { Router } from "express";
import type { Pool } from "mysql2/promise";
import { almacenAvisosMysql, type AlmacenAvisos } from "../db/consultas-avisos.js";
import { limitar } from "../seguridad/limitar.js";
import { claveDe, leerApodo, NoSePuede, numero } from "./apartados.js";

export function rutaAvisos({ almacen }: { almacen: AlmacenAvisos | null }): Router {
  const ruta = Router();
  /** "Avísame". Primera vez: `{ piezaId, apodo }`. Quien ya tiene enlace: `{ piezaId }` y la cabecera X-Clave-Cliente. */
  ruta.post("/avisos-pedidos", limitar({ ventanaMs: 60_000, maximo: 60 }), async (req, res, next) => {
    try {
      if (!almacen) throw new NoSePuede(503, "sin-base-de-datos", "No hay base de datos configurada. Falta la variable DATABASE_URL.");
      const piezaId = numero(req.body?.piezaId);
      if (!piezaId) throw new NoSePuede(400, "pieza-invalida", "Falta decir de qué pieza quieres el aviso.");
      const clave = claveDe(req);
      const r = await almacen.pedir(piezaId, clave ? { clave } : { apodo: leerApodo(req.body?.apodo) });
      if (r === "no-hay-pieza") throw new NoSePuede(404, "pieza-no-encontrada", "Esa pieza ya no está. Vuelve al inicio y elige otra.");
      if (r === "no-hay-cliente") throw new NoSePuede(404, "cliente-no-encontrado", "No reconocemos tu enlace en este taller. Pide el aviso con un apodo.");
      res.set("Cache-Control", "no-store"); // trae la clave privada de quien pidió
      res.status(r.repetido ? 200 : 201).json({ pedido: { piezaId, pieza: r.pieza }, clave: r.clave });
    } catch (e) {
      if (!(e instanceof NoSePuede)) return next(e);
      res.status(e.estado).json({ error: { codigo: e.codigo, mensaje: e.message } });
    }
  });
  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router => rutaAvisos({ almacen: pool && almacenAvisosMysql(pool) });
