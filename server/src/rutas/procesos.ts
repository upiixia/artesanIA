import { timingSafeEqual } from "node:crypto";
import { Router, type NextFunction, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { z } from "zod";
import { limitar } from "../seguridad/limitar.js";
import { crearIa, elegirMotor, registrarEnMysql } from "../ia/proveedor.js";
import { almacenProcesosMysql, bibliotecaMysql } from "../proceso/almacen-mysql.js";
import { crearDibujante, leerTope } from "../proceso/dibujos.js";
import { almacenDibujosMysql } from "../proceso/dibujos-mysql.js";
import { servicioDePreguntas } from "../preguntas/conectar.js";
import { colaMysql } from "../trabajos/cola.js";
import type { PasoDeProceso, Proceso } from "../proceso/almacen.js";
import { ErrorProceso } from "../proceso/errores.js";
import { aprobarProceso, agregarPaso, crearProceso, dibujarFaltantes, editarPaso, generarYCompletar, leerProceso, type Dependencias } from "../proceso/servicio.js";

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

/** La clave de maestro va en la cabecera, como en /api/lotes. Sin ella no hay acceso. */
const claveDe = (req: Request) => {
  const valor = req.headers["x-clave-maestro"];
  return typeof valor === "string" && valor.length > 0 ? valor : null;
};

/** Comparación de claves en tiempo constante. */
const iguales = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Exige la clave del taller dueño de la pieza. Sin cabecera: 401. Si el dueño no existe: 404.
 * Clave de otro taller: 403. Los mismos códigos y mensajes que /api/lotes.
 */
async function exigirClave(req: Request, buscar: () => Promise<string | null>, noExiste: ErrorProceso) {
  const clave = claveDe(req);
  if (clave === null)
    throw new ErrorProceso("falta-la-clave", 401, "Entra a Mi taller con la clave del taller para ver o cambiar este proceso.");
  const esperada = await buscar();
  if (esperada === null) throw noExiste;
  if (!iguales(clave, esperada)) throw new ErrorProceso("clave-incorrecta", 403, "Esa clave no es la de este taller.");
}

const procesoNoExiste = () => new ErrorProceso("no-encontrado", 404, "No existe ese proceso. Revisa el enlace.");

/** Lo que ve el maestro: el proceso con sus pasos, sus preguntas, lo que falta dibujar y si la IA fue grabada. */
async function vista(d: Dependencias, proceso: Proceso) {
  const preguntas = await d.almacen.preguntas(proceso.id);
  const faltantes = d.dibujante
    ? await d.dibujante.sinDibujar(proceso)
    : proceso.pasos.reduce((n, p) => n + p.escena.faltantes.length, 0);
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
    // El motor activo: "Respuesta grabada" en la pantalla cuando no hay un modelo real.
    grabada: d.grabada,
  };
}

/**
 * Rutas de `/api/procesos`. Sin base de datos (`d` null) contestan 503, como el resto de la API.
 * Todas piden `x-clave-maestro`. La generación corre después de contestar el 202.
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

  const autorizarProceso = (deps: Dependencias, req: Request, id: number) =>
    exigirClave(req, () => deps.almacen.clavePorProceso(id), procesoNoExiste());

  // Cada alta gasta IA de paga: se limita por IP, como la transcripción.
  ruta.post("/procesos", limitar({ ventanaMs: 60_000, maximo: 30 }), conDeps(async (deps, req, res) => {
    const cuerpo = NuevoProceso.safeParse(req.body);
    if (!cuerpo.success) return error(res, 400, "datos-invalidos", "Revisa la pieza y el relato: el relato va en texto de hasta 5000 caracteres.");
    await exigirClave(req, () => deps.almacen.clavePorPieza(cuerpo.data.piezaId),
      new ErrorProceso("pieza-no-existe", 404, "No existe esa pieza. Revisa el enlace."));
    const creado = await crearProceso(deps, cuerpo.data);
    // Después de contestar: la IA no hace esperar a la maestra. Un fallo se registra; el proceso vence a borrador.
    void generarYCompletar(deps, creado.id).catch((e: unknown) =>
      console.error(`No se generó el proceso ${creado.id}:`, e instanceof Error ? e.message : e),
    );
    res.status(202).json({ id: creado.id, estado: creado.estado });
  }));

  ruta.get("/procesos/:id", conDeps(async (deps, req, res) => {
    const id = idDe(req, res);
    if (id === null) return;
    await autorizarProceso(deps, req, id);
    const proceso = await leerProceso(deps, id);
    if (!proceso) throw procesoNoExiste();
    const actual = await vista(deps, proceso);
    // Si el servidor se reinició a la mitad, la consulta de la pantalla retoma lo pendiente, sin hacerla esperar.
    if (proceso.estado !== "generando" && actual.avance.faltantesSinDibujar > 0)
      void dibujarFaltantes(deps, proceso).catch((e: unknown) =>
        console.error(`No se retomaron los dibujos del proceso ${id}:`, e instanceof Error ? e.message : e));
    res.json(actual);
  }));

  ruta.post("/procesos/:id/pasos", conDeps(async (deps, req, res) => {
    const id = idDe(req, res);
    if (id === null) return;
    const cuerpo = NuevoPaso.safeParse(req.body);
    if (!cuerpo.success) return error(res, 400, "datos-invalidos", "Escribe un título de 2 a 40 caracteres y una frase del relato de 3 a 280.");
    await autorizarProceso(deps, req, id);
    await agregarPaso(deps, id, cuerpo.data);
    res.status(201).json(await vista(deps, (await leerProceso(deps, id))!));
  }));

  ruta.patch("/procesos/:id/pasos/:pasoId", conDeps(async (deps, req, res) => {
    const id = idDe(req, res);
    if (id === null) return;
    const cuerpo = CambiosPaso.safeParse(req.body);
    if (!cuerpo.success) return error(res, 400, "datos-invalidos", "Revisa los cambios del paso: los campos no son válidos.");
    await autorizarProceso(deps, req, id);
    await editarPaso(deps, id, String(req.params.pasoId), cuerpo.data);
    res.json(await vista(deps, (await leerProceso(deps, id))!));
  }));

  ruta.post("/procesos/:id/aprobar", conDeps(async (deps, req, res) => {
    const id = idDe(req, res);
    if (id === null) return;
    await autorizarProceso(deps, req, id);
    await aprobarProceso(deps, id);
    res.json(await vista(deps, (await leerProceso(deps, id))!));
  }));

  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router => {
  if (!pool) return rutaProcesos(null);
  const motor = elegirMotor(process.env);
  const ia = crearIa({ motor, registrar: registrarEnMysql(pool) });
  const biblioteca = bibliotecaMysql(pool);
  return rutaProcesos({
    almacen: almacenProcesosMysql(pool),
    biblioteca,
    ia,
    grabada: motor.grabado,
    dibujante: crearDibujante({
      almacen: almacenDibujosMysql(pool), biblioteca, cola: colaMysql(pool), ia, grabada: motor.grabado,
      topeDiario: leerTope(process.env.TOPE_GENERACIONES_DIA),
    }),
    preguntar: (id) => servicioDePreguntas(pool).generarParaProceso(id),
  });
};
