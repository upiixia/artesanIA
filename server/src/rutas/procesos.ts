import { Router, type NextFunction, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { z } from "zod";
import { limitar } from "../seguridad/limitar.js";
import { bibliotecaMysql, almacenProcesosMysql } from "../proceso/almacen-mysql.js";
import type { PasoDeProceso, Proceso } from "../proceso/almacen.js";
import { ErrorProceso } from "../proceso/errores.js";
import { aprobarProceso, agregarPaso, crearProceso, editarPaso, generarProceso, leerProceso, type Dependencias } from "../proceso/servicio.js";
import { crearIa, elegirMotor, registrarEnMysql } from "../ia/proveedor.js";

const error = (res: Response, estado: number, codigo: string, mensaje: string) =>
  res.status(estado).json({ error: { codigo, mensaje } });

const Id = z.string().regex(/^[1-9]\d*$/).transform(Number);
const Texto = (min: number, max: number) => z.string().trim().min(min).max(max);

const NuevoProceso = z.object({ piezaId: z.number().int().positive(), relato: z.string().max(5000) }).strict();
const NuevoPaso = z.object({ titulo: Texto(2, 40), cita: Texto(3, 280) }).strict();
const CambiosPaso = z.object({
  titulo: Texto(2, 40).optional(),
  cita: Texto(3, 280).optional(),
  duracionDicha: z.string().trim().max(40).nullable().optional(),
  reservado: z.boolean().optional(),
  orden: z.number().int().min(0).max(13).optional(),
  quitar: z.boolean().optional(),
}).strict();

/** Lo que ve el maestro: el proceso con sus pasos, sus preguntas y lo que falta dibujar. */
async function vista(d: Dependencias, proceso: Proceso) {
  const preguntas = await d.almacen.preguntas(proceso.id);
  const faltantes = proceso.pasos.reduce((n, p) => n + p.escena.faltantes.length, 0);
  return {
    id: proceso.id,
    piezaId: proceso.piezaId,
    version: proceso.version,
    estado: proceso.estado,
    relato: proceso.relato,
    pasos: proceso.pasos.map((p: PasoDeProceso) => ({
      id: p.id, orden: p.orden, titulo: p.titulo, cita: p.cita,
      duracionDicha: p.duracionDicha, reservado: p.reservado, escena: p.escena,
    })),
    preguntas,
    avance: { faltantesSinDibujar: faltantes },
  };
}

/**
 * Rutas de `/api/procesos`. Sin base de datos (`d` null) contestan 503, como el resto de la API.
 * La generación corre después de contestar el 202: el cliente consulta el proceso hasta que termina.
 */
export function rutaProcesos(d: Dependencias | null): Router {
  const ruta = Router();

  const conDeps = (usar: (deps: Dependencias, req: Request, res: Response) => Promise<unknown>) =>
    async (req: Request, res: Response, next: NextFunction) => {
      if (!d) return error(res, 503, "sin-base-de-datos", "No hay base de datos configurada. Falta la variable DATABASE_URL.");
      try {
        await usar(d, req, res);
      } catch (e) {
        if (e instanceof ErrorProceso) return error(res, e.estado, e.codigo, e.message);
        next(e);
      }
    };

  const idDe = (req: Request, res: Response): number | null => {
    const r = Id.safeParse(req.params.id);
    if (!r.success) error(res, 400, "id-invalido", "El identificador del proceso no es válido.");
    return r.success ? r.data : null;
  };

  // Cada alta gasta IA de paga: se limita por IP, como la transcripción.
  ruta.post("/procesos", limitar({ ventanaMs: 60_000, maximo: 10 }), conDeps(async (deps, req, res) => {
    const cuerpo = NuevoProceso.safeParse(req.body);
    if (!cuerpo.success) return error(res, 400, "datos-invalidos", "Revisa la pieza y el relato: el relato va en texto de hasta 5000 caracteres.");
    const creado = await crearProceso(deps, cuerpo.data);
    // Después de contestar: la IA no hace esperar a la maestra.
    void generarProceso(deps, creado.id).catch((e: unknown) =>
      console.error(`No se generó el proceso ${creado.id}:`, e instanceof Error ? e.message : e),
    );
    res.status(202).json({ id: creado.id, estado: creado.estado });
  }));

  ruta.get("/procesos/:id", conDeps(async (deps, req, res) => {
    const id = idDe(req, res);
    if (id === null) return;
    const proceso = await leerProceso(deps, id);
    if (!proceso) return error(res, 404, "no-encontrado", "No existe ese proceso. Revisa el enlace.");
    res.json(await vista(deps, proceso));
  }));

  ruta.post("/procesos/:id/pasos", conDeps(async (deps, req, res) => {
    const id = idDe(req, res);
    if (id === null) return;
    const cuerpo = NuevoPaso.safeParse(req.body);
    if (!cuerpo.success) return error(res, 400, "datos-invalidos", "Escribe un título de 2 a 40 caracteres y una frase del relato de 3 a 280.");
    await agregarPaso(deps, id, cuerpo.data);
    const proceso = await leerProceso(deps, id);
    res.status(201).json(await vista(deps, proceso!));
  }));

  ruta.patch("/procesos/:id/pasos/:pasoId", conDeps(async (deps, req, res) => {
    const id = idDe(req, res);
    if (id === null) return;
    const cuerpo = CambiosPaso.safeParse(req.body);
    if (!cuerpo.success) return error(res, 400, "datos-invalidos", "Revisa los cambios del paso: los campos no son válidos.");
    await editarPaso(deps, id, String(req.params.pasoId), cuerpo.data);
    const proceso = await leerProceso(deps, id);
    res.json(await vista(deps, proceso!));
  }));

  ruta.post("/procesos/:id/aprobar", conDeps(async (deps, req, res) => {
    const id = idDe(req, res);
    if (id === null) return;
    await aprobarProceso(deps, id);
    const proceso = await leerProceso(deps, id);
    res.json(await vista(deps, proceso!));
  }));

  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router =>
  rutaProcesos(
    pool
      ? {
          almacen: almacenProcesosMysql(pool),
          biblioteca: bibliotecaMysql(pool),
          ia: crearIa({ motor: elegirMotor(process.env), registrar: registrarEnMysql(pool) }),
        }
      : null,
  );
