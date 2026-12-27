import { Router, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { almacenEspaciosMysql, type AlmacenEspacios, type DatosPieza } from "../db/consultas-espacios.js";
import { dibujosPublicos } from "./lotes.js";

const error = (res: Response, estado: number, codigo: string, mensaje: string) =>
  void res.status(estado).json({ error: { codigo, mensaje } });

/**
 * Lo que puede ver cualquiera. Se arma campo por campo con lo permitido, nunca quitando lo privado:
 * `libre_por_pieza` y `costo` no tienen por dónde salir.
 */
export function vistaPieza(p: DatosPieza) {
  // El identificador de un paso dice de qué trata ("esmaltar"): uno reservado sale solo con su lugar.
  const visible = new Map((p.proceso?.pasos ?? []).map((s, i) => [s.id, s.reservado ? `reservado-${i + 1}` : s.id]));
  const pasoLimite = p.lote?.pasoLimite ?? null;
  const paraApartar = p.lote ? p.lote.lugares - p.lote.guardados : 0;
  return {
    id: p.id, nombre: p.nombre, color: p.color, precio: p.precio, alturaCm: p.alturaCm, existencias: p.existencias,
    foto: p.foto, glb: p.glb, etiquetaModelo: p.etiquetaModelo,
    taller: { nombre: p.taller.nombre, oficio: p.taller.oficio, localidad: p.taller.localidad, ficticio: p.taller.ficticio },
    proceso: p.proceso && {
      id: p.proceso.id,
      version: p.proceso.version,
      // De un paso reservado solo se sabe que existe: "Hay un paso que el taller prefiere guardar".
      pasos: p.proceso.pasos.map((s) => s.reservado
        ? { id: visible.get(s.id)!, titulo: null, cita: null, duracionDicha: null, reservado: true, escena: null }
        : { id: s.id, titulo: s.titulo, cita: s.cita, duracionDicha: s.duracionDicha, reservado: false, escena: s.escena }),
    },
    // Los dibujos aprobados que no trae la biblioteca base, como en el lote y en Mi pieza.
    dibujos: dibujosPublicos(p.dibujos ?? [], (p.proceso?.pasos ?? []).filter((s) => !s.reservado).map((s) => s.escena)),
    lote: p.lote && {
      id: p.lote.id,
      pasoLimite: pasoLimite && (visible.get(pasoLimite) ?? null),
      lugares: {
        total: p.lote.lugares, guardados: p.lote.guardados, paraApartar,
        apartados: p.lote.ocupados, disponibles: Math.max(0, paraApartar - p.lote.ocupados),
      },
    },
  };
}

export function rutaPiezas({ almacen }: { almacen: Pick<AlmacenEspacios, "pieza"> | null }): Router {
  const ruta = Router();
  ruta.get("/piezas/:id", async (req, res, next) => {
    if (!almacen) return error(res, 503, "sin-base-de-datos", "No hay base de datos configurada. Falta la variable DATABASE_URL.");
    try {
      const id = /^\d{1,15}$/.test(req.params.id) ? Number(req.params.id) : 0;
      const pieza = id > 0 ? await almacen.pieza(id) : null;
      if (!pieza || pieza.estado !== "publicada")
        return error(res, 404, "pieza-no-encontrada", "Esa pieza ya no está. Vuelve al inicio y abre otra copia de la demo.");
      res.json(vistaPieza(pieza));
    } catch (e) {
      next(e);
    }
  });
  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router =>
  rutaPiezas({ almacen: pool && almacenEspaciosMysql(pool, async () => undefined) });
