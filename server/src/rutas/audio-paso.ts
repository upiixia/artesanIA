// La voz de la maestra en un paso (IDEA.md §9, "Ética y datos"). Se guarda solo con su permiso para ese paso y
// se borra cuando ella quiera. No es la nota del relato: esa se pasa a texto y no se guarda (`transcribir.ts`).
import express, { Router, type ErrorRequestHandler, type NextFunction, type Request, type Response } from "express";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { almacenLotesMysql, type DatosLote } from "../db/consultas-lotes.js";
import { limitar } from "../seguridad/limitar.js";
import { tipoReal } from "../seguridad/tipo-real.js";
import { ErrorDeRegla, manejar, responderConEtag, responderError } from "./lotes.js";

export const MAXIMO_BYTES = 10 * 1024 * 1024;

export type Audio = { bytes: Buffer; mime: string };

export interface AlmacenAudios {
  lote(id: number): Promise<DatosLote | null>;
  /** Un audio por paso: subir otro lo cambia. Devuelve cuándo se subió, que es cuándo dio el permiso. */
  guardar(loteId: number, pasoId: string, audio: Audio): Promise<Date>;
  subidos(loteId: number): Promise<{ pasoId: string; subidoEn: Date }[]>;
  leer(loteId: number, pasoId: string): Promise<Audio | null>;
  /** Borra el audio, no solo lo esconde. false: ese paso no tenía. */
  quitar(loteId: number, pasoId: string): Promise<boolean>;
}

const siNoSeLeyo: ErrorRequestHandler = (e, _req, res, next) => {
  if (e?.type !== "entity.too.large") return next(e);
  responderError(res, 413, "audio-muy-grande", "El audio pesa más de 10 MB. Graba una nota más corta.");
};

const vista = (loteId: number, pasoId: string, subidoEn: Date) =>
  ({ pasoId, url: `/api/lotes/${loteId}/pasos/${pasoId}/audio`, subidoEn: subidoEn.toISOString() });

export function rutaAudioPaso({ almacen }: { almacen: AlmacenAudios }): Router {
  const ruta = Router();

  async function abrir(req: Request): Promise<DatosLote> {
    const id = /^[1-9]\d{0,14}$/.test(String(req.params.id)) ? Number(req.params.id) : 0;
    const lote = id ? await almacen.lote(id) : null;
    if (!lote) throw new ErrorDeRegla("lote-no-encontrado", "Ese lote no existe.", 404);
    return lote;
  }

  /** Primero quién es: sin la clave del taller no se lee el archivo ni se dice qué pasos hay. */
  async function delTaller(req: Request, res: Response) {
    res.set("Cache-Control", "private, no-store");
    const clave = req.get("x-clave-maestro");
    if (!clave) throw new ErrorDeRegla("falta-la-clave", "Entra a Mi taller con la clave del taller.", 401);
    const lote = await abrir(req);
    if (clave !== lote.taller.claveMaestro)
      throw new ErrorDeRegla("clave-incorrecta", "Esa clave no es la de este taller.", 403);
    const paso = lote.pasos.find((p) => p.id === req.params.pasoId);
    if (!paso) throw new ErrorDeRegla("paso-no-encontrado", "Ese paso no es de este lote.", 404);
    return { lote, paso };
  }

  // Público: qué pasos se pueden oír. Uno reservado no sale, aunque tuviera audio.
  ruta.get("/lotes/:id/audios", manejar(async (req, res) => {
    const lote = await abrir(req);
    const publicos = new Set(lote.pasos.filter((p) => !p.reservado).map((p) => p.id));
    const audios = (await almacen.subidos(lote.id)).filter((a) => publicos.has(a.pasoId));
    responderConEtag(req, res, { audios: audios.map((a) => vista(lote.id, a.pasoId, a.subidoEn)) });
  }));

  ruta.get("/lotes/:id/pasos/:pasoId/audio", manejar(async (req, res) => {
    const lote = await abrir(req);
    const paso = lote.pasos.find((p) => p.id === req.params.pasoId && !p.reservado);
    const audio = paso ? await almacen.leer(lote.id, paso.id) : null;
    // Paso inexistente, reservado o sin audio contestan igual: no se revela cuál es.
    if (!audio) return responderError(res, 404, "sin-audio", "Ese paso no tiene la voz del taller.");
    const { bytes, mime } = audio;
    res.set({
      "Content-Type": mime,
      "X-Content-Type-Options": "nosniff",
      "Accept-Ranges": "bytes",
      // Retirado es retirado: el navegador no se queda con una copia.
      "Cache-Control": "no-store",
    });
    // Safari pide el audio por partes y puede no sonar si se le contesta completo.
    const partes = req.range(bytes.length);
    if (partes === -1) return res.status(416).set("Content-Range", `bytes */${bytes.length}`).end();
    if (Array.isArray(partes) && partes.type === "bytes" && partes.length === 1) {
      const { start, end } = partes[0];
      return res.status(206).set("Content-Range", `bytes ${start}-${end}/${bytes.length}`).end(bytes.subarray(start, end + 1));
    }
    res.end(bytes);
  }));

  // El cuerpo es el audio tal cual, sin formulario. La clave y el permiso se revisan antes de leerlo.
  ruta.post(
    "/lotes/:id/pasos/:pasoId/audio",
    limitar({ ventanaMs: 60_000, maximo: 10 }),
    (req: Request, res: Response, next: NextFunction) =>
      manejar(async () => {
        const { lote, paso } = await delTaller(req, res);
        if (req.get("x-permiso-voz") !== "si")
          throw new ErrorDeRegla("falta-permiso", "Para guardar tu voz en este paso, primero di que sí quieres publicarla.", 403);
        if (paso.reservado)
          throw new ErrorDeRegla("paso-reservado", "Este paso lo guardas para ti. Su audio no se publica.");
        res.locals.loteId = lote.id;
        res.locals.pasoId = paso.id;
        next();
      })(req, res, next),
    express.raw({ type: () => true, limit: MAXIMO_BYTES }),
    siNoSeLeyo,
    manejar(async (req, res) => {
      const bytes: unknown = req.body;
      const tipo = Buffer.isBuffer(bytes) ? tipoReal(bytes) : null;
      if (!Buffer.isBuffer(bytes) || tipo?.clase !== "audio")
        return responderError(res, 415, "no-es-audio", "Ese archivo no es un audio. Graba una nota de voz.");
      const { loteId, pasoId } = res.locals as { loteId: number; pasoId: string };
      const subidoEn = await almacen.guardar(loteId, pasoId, { bytes, mime: tipo.mime });
      res.status(201).json({ audio: vista(loteId, pasoId, subidoEn) });
    }),
  );

  // Retirar el permiso es borrar el audio. Tocar dos veces no es un error.
  ruta.delete("/lotes/:id/pasos/:pasoId/audio", manejar(async (req, res) => {
    const { lote, paso } = await delTaller(req, res);
    res.json({ quitado: await almacen.quitar(lote.id, paso.id) });
  }));
  return ruta;
}

// ---------------------------------------------------------------------------------------------
// MySQL. El audio cuelga del renglón de su paso (migración 005): se borra junto con el espacio.

const DEL_LOTE = "FROM lotes l JOIN pasos p ON p.proceso_id = l.proceso_id";

export function almacenAudiosMysql(pool: Pool): AlmacenAudios {
  const lotes = almacenLotesMysql(pool);
  return {
    lote: (id) => lotes.lote(id),

    async guardar(loteId, pasoId, { bytes, mime }) {
      const subidoEn = new Date();
      const [pasos] = await pool.query<RowDataPacket[]>(
        `SELECT p.id ${DEL_LOTE} WHERE l.id = ? AND p.slug = ?`, [loteId, pasoId]);
      if (!pasos[0]) throw new ErrorDeRegla("paso-no-encontrado", "Ese paso no es de este lote.", 404);
      // `execute` manda los bytes tal cual; `query` los escribiría en hexadecimal, al doble de tamaño.
      await pool.execute(
        `INSERT INTO audios_paso (paso_id, datos, mime, subido_en) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE datos = VALUES(datos), mime = VALUES(mime), subido_en = VALUES(subido_en)`,
        [pasos[0].id, bytes, mime, subidoEn]);
      return subidoEn;
    },

    async subidos(loteId) {
      const [filas] = await pool.query<RowDataPacket[]>(
        `SELECT p.slug, a.subido_en ${DEL_LOTE} JOIN audios_paso a ON a.paso_id = p.id WHERE l.id = ? ORDER BY p.orden, p.id`, [loteId]);
      return filas.map((f) => ({ pasoId: f.slug as string, subidoEn: f.subido_en as Date }));
    },

    async leer(loteId, pasoId) {
      const [filas] = await pool.query<RowDataPacket[]>(
        `SELECT a.datos, a.mime ${DEL_LOTE} JOIN audios_paso a ON a.paso_id = p.id WHERE l.id = ? AND p.slug = ?`, [loteId, pasoId]);
      return filas[0] ? { bytes: filas[0].datos as Buffer, mime: filas[0].mime as string } : null;
    },

    async quitar(loteId, pasoId) {
      const [r] = await pool.query<ResultSetHeader>(
        `DELETE a ${DEL_LOTE} JOIN audios_paso a ON a.paso_id = p.id WHERE l.id = ? AND p.slug = ?`, [loteId, pasoId]);
      return r.affectedRows > 0;
    },
  };
}

export default ({ pool }: { pool: Pool | null }): Router =>
  pool ? rutaAudioPaso({ almacen: almacenAudiosMysql(pool) }) : Router();
