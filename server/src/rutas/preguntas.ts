import { Router, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { z } from "zod";
import type { Contexto, Pregunta } from "../preguntas/almacen.js";
import { servicioDePreguntas } from "../preguntas/conectar.js";
import type { ServicioPreguntas } from "../preguntas/servicio.js";
import { ErrorDeRegla, manejar } from "./lotes.js";

const Respuesta = z.union([
  z.object({ respuesta: z.string().trim().min(1).max(400) }).strict(),
  z.object({ saltada: z.literal(true) }).strict(),
]);

const preguntaNoExiste = () => new ErrorDeRegla("pregunta-no-encontrada", "Esa pregunta no existe.", 404);
const procesoNoExiste = () => new ErrorDeRegla("proceso-no-encontrado", "Ese proceso no existe.", 404);

/** El Fake de búsqueda usa example.com: la pantalla dice "Respuesta grabada". */
const grabada = (url: string) => url.startsWith("https://example.com/");

const vista = (p: Pregunta) => ({
  id: p.id,
  texto: p.texto,
  fuente: p.fuenteUrl ? { titulo: p.fuenteTitulo ?? p.fuenteUrl, url: p.fuenteUrl } : null,
  estado: p.estado,
  respuesta: p.respuesta,
  grabada: p.fuenteUrl !== null && grabada(p.fuenteUrl),
});

export function rutaPreguntas(servicio: ServicioPreguntas): Router {
  const { almacen } = servicio;
  const ruta = Router();

  const idDe = (req: Request) => {
    const id = /^\d{1,15}$/.test(String(req.params.id)) ? Number(req.params.id) : 0;
    if (!id) throw new ErrorDeRegla("id-invalido", "Ese número no es válido.", 400);
    return id;
  };

  /** Sin clave, 401. Con una que no abre ningún taller, 403. Se revisa antes que el cuerpo. */
  async function claveDeTaller(req: Request): Promise<string> {
    const clave = req.get("x-clave-maestro");
    if (!clave) throw new ErrorDeRegla("falta-la-clave", "Entra a Mi taller con la clave del taller.", 401);
    if (!(await almacen.esClaveDeTaller(clave)))
      throw new ErrorDeRegla("clave-incorrecta", "Esa clave no es la de este taller.", 403);
    return clave;
  }

  /** De otro taller se contesta igual que si no existiera. */
  async function delTaller(req: Request, id: number): Promise<Contexto> {
    const clave = await claveDeTaller(req);
    const proceso = await almacen.contexto(id);
    if (!proceso || proceso.claveMaestro !== clave) throw procesoNoExiste();
    return proceso;
  }

  const privada = (res: Response) => res.set("Cache-Control", "private, no-store");

  /** Las de toda la pieza: una sin contestar de la versión anterior no se vuelve a crear, así que se enseña aquí. */
  ruta.get("/procesos/:id/preguntas", manejar(async (req, res) => {
    const { piezaId } = await delTaller(req, idDe(req));
    const pendientes = (await almacen.deLaPieza(piezaId)).filter((p) => p.estado === "pendiente");
    privada(res).json({ preguntas: pendientes.map(vista) });
  }));

  /** Públicas cuando el proceso está aprobado; antes, solo para su taller. Van aparte de lo que dijo el taller. */
  ruta.get("/procesos/:id/fuentes", manejar(async (req, res) => {
    const id = idDe(req);
    const proceso = await almacen.contexto(id);
    if (proceso?.estado !== "aprobado") await delTaller(req, id);
    const fuentes = await servicio.fuentesDe(id);
    privada(res).json({
      titulo: "Fuentes consultadas sobre el oficio",
      fuentes: fuentes.map((f) => ({ ...f, grabada: grabada(f.url) })),
    });
  }));

  /** `{ respuesta: "sí" | "no" | texto }` o `{ saltada: true }`. La primera vale: repetir no cambia nada. */
  ruta.post("/preguntas/:id/respuesta", manejar(async (req, res) => {
    const id = idDe(req);
    const clave = await claveDeTaller(req);
    const pregunta = await almacen.pregunta(id);
    if (!pregunta || pregunta.claveMaestro !== clave) throw preguntaNoExiste();
    const cuerpo = Respuesta.safeParse(req.body);
    if (!cuerpo.success)
      throw new ErrorDeRegla("respuesta-invalida", "Contesta con sí, no o un texto de hasta 400 letras, o salta la pregunta.", 400);
    const guardada = await almacen.contestar(
      id,
      "saltada" in cuerpo.data
        ? { estado: "saltada", respuesta: null }
        : { estado: "respondida", respuesta: cuerpo.data.respuesta },
    );
    if (!guardada) throw preguntaNoExiste();
    privada(res).json({ pregunta: vista(guardada) });
  }));

  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router => (pool ? rutaPreguntas(servicioDePreguntas(pool)) : Router());
