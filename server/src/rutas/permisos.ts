// Los dos permisos de la maestra (IDEA.md §9, "Ética y datos"): publicar el proceso y compartir sus dibujos.
import { Router, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { z } from "zod";
import {
  almacenPermisosMysql, type AlmacenPermisos, type CambioDePermisos, type Permisos, type ProcesoConPermisos,
} from "../db/consultas-permisos.js";
import { ErrorDeRegla, manejar } from "./lotes.js";

const Pedido = z.object({ publicar: z.boolean().optional(), biblioteca: z.boolean().optional() }).strict()
  .refine((p) => p.publicar !== undefined || p.biblioteca !== undefined);

const noExiste = () => new ErrorDeRegla("proceso-no-encontrado", "Ese proceso no existe.", 404);

/** Cada permiso cambia solo si se pidió ese: dar uno nunca da el otro. */
export function decidirPermisos(p: ProcesoConPermisos, pedido: Partial<Permisos>): CambioDePermisos {
  if (pedido.publicar && p.estado !== "aprobado")
    throw new ErrorDeRegla("falta-aprobar", "Primero revisa y aprueba los pasos. Después decides si se publican.");
  const permisos = { publicar: pedido.publicar ?? p.permisos.publicar, biblioteca: pedido.biblioteca ?? p.permisos.biblioteca };
  return {
    permisos,
    retirarTodas: pedido.publicar === false,
    // Una visita puede probar el permiso, pero la biblioteca común es de todos y no cambia por eso.
    compartir: permisos.biblioteca && !p.esVisita ? p.dibujos : [],
  };
}

const vista = ({ id, permisos, esVisita }: ProcesoConPermisos) => ({
  procesoId: id,
  permisos: { publicar: permisos.publicar, biblioteca: permisos.biblioteca },
  // En la copia de una visita el permiso se guarda, pero ningún dibujo sale de ahí.
  soloEnTuCopia: esVisita,
});

export function rutaPermisos({ almacen }: { almacen: AlmacenPermisos }): Router {
  const ruta = Router();

  /** Primero quién es: sin la clave del taller no se dice nada del cuerpo. */
  async function delTaller(req: Request, res: Response): Promise<number> {
    res.set("Cache-Control", "private, no-store");
    const id = /^[1-9]\d{0,14}$/.test(String(req.params.id)) ? Number(req.params.id) : 0;
    if (!id) throw new ErrorDeRegla("id-invalido", "Ese número no es válido.", 400);
    const clave = req.get("x-clave-maestro");
    if (!clave) throw new ErrorDeRegla("falta-la-clave", "Entra a Mi taller con la clave del taller.", 401);
    const suya = await almacen.claveDe(id);
    if (suya === null) throw noExiste();
    if (suya !== clave) throw new ErrorDeRegla("clave-incorrecta", "Esa clave no es la de este taller.", 403);
    return id;
  }

  ruta.get("/procesos/:id/permisos", manejar(async (req, res) => {
    const proceso = await almacen.leer(await delTaller(req, res));
    if (!proceso) throw noExiste();
    res.json(vista(proceso));
  }));

  /** `{ publicar?, biblioteca? }`. `publicar: false` retira el relato: los lotes en curso conservan su versión. */
  ruta.patch("/procesos/:id/permisos", manejar(async (req, res) => {
    const id = await delTaller(req, res);
    const pedido = Pedido.safeParse(req.body);
    if (!pedido.success)
      throw new ErrorDeRegla("datos-invalidos", "Di sí o no a publicar el proceso, o a compartir sus dibujos.", 400);
    const proceso = await almacen.cambiar(id, (p) => decidirPermisos(p, pedido.data));
    if (!proceso) throw noExiste();
    res.json(vista(proceso));
  }));
  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router =>
  pool ? rutaPermisos({ almacen: almacenPermisosMysql(pool) }) : Router();
