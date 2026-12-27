import { Router } from "express";
import type { Pool } from "mysql2/promise";
import { almacenLotesMysql, type AlmacenLotes } from "../db/consultas-lotes.js";
import { manejar, responderConEtag, responderError, vistaPublica } from "./lotes.js";

export function rutaMiPieza({ almacen }: { almacen: AlmacenLotes }): Router {
  const ruta = Router();

  // La clave privada de la persona es su llave: sin cuenta, correo ni teléfono.
  ruta.get("/mi-pieza/:clave", manejar(async (req, res) => {
    const clave = String(req.params.clave);
    const datos = /^[0-9a-z]{16,64}$/i.test(clave) ? await almacen.miPieza(clave) : null;
    if (!datos) return responderError(res, 404, "pieza-no-encontrada", "No encontramos una pieza con ese enlace. Revisa que esté completo.");
    const piezas = [];
    for (const apartado of datos.apartados) {
      const lote = await almacen.lote(apartado.loteId);
      if (lote) piezas.push({ apartadoId: apartado.id, turno: apartado.turno, estado: apartado.estado, lote: vistaPublica(lote) });
    }
    responderConEtag(req, res, {
      apodo: datos.apodo,
      piezas,
      avisos: datos.avisos.map((a) => ({ id: a.id, texto: a.texto, creadoEn: a.creadoEn.toISOString(), leidoEn: a.leidoEn ? a.leidoEn.toISOString() : null })),
    });
  }));

  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router => {
  const ruta = Router();
  if (pool) ruta.use(rutaMiPieza({ almacen: almacenLotesMysql(pool) }));
  return ruta;
};
