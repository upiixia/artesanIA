import express, { Router, type ErrorRequestHandler, type NextFunction, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { ErrorDeIa, type Transcriptor } from "../ia/interfaces.js";
import { crearIa, elegirMotor, registrarEnMysql } from "../ia/proveedor.js";
import { limitar } from "../seguridad/limitar.js";
import { tipoReal } from "../seguridad/tipo-real.js";

export const MAXIMO_BYTES = 10 * 1024 * 1024;

const error = (res: Response, estado: number, codigo: string, mensaje: string) =>
  void res.status(estado).json({ error: { codigo, mensaje } });

const siNoSeLeyo: ErrorRequestHandler = (e, _req, res, next) => {
  if (e?.type !== "entity.too.large") return next(e);
  error(res, 413, "audio-muy-grande", "El audio pesa más de 10 MB. Graba una nota más corta o escribe el texto.");
};

/**
 * `POST /api/transcribir`: el cuerpo es el audio tal cual, sin formulario.
 * El audio vive solo en memoria: no se escribe en ningún lado y se borra al contestar.
 */
export function rutaTranscribir({ ia }: { ia: Transcriptor }): Router {
  const ruta = Router();
  ruta.post(
    "/transcribir",
    limitar({ ventanaMs: 60_000, maximo: 10 }),
    express.raw({ type: () => true, limit: MAXIMO_BYTES }),
    siNoSeLeyo,
    async (req: Request, res: Response, next: NextFunction) => {
      const audio: unknown = req.body;
      const tipo = Buffer.isBuffer(audio) ? tipoReal(audio) : null;
      if (!Buffer.isBuffer(audio) || tipo?.clase !== "audio")
        return error(res, 415, "no-es-audio", "Ese archivo no es un audio. Graba una nota de voz o escribe el texto.");
      try {
        const { datos, grabada } = await ia.transcribir({ audio, mime: tipo.mime });
        res.json({ texto: datos.texto, grabada });
      } catch (e) {
        if (!(e instanceof ErrorDeIa)) return next(e);
        console.error("No se pudo transcribir:", e.codigo);
        error(res, 502, "sin-transcripcion", "No se pudo pasar la nota a texto. Inténtalo otra vez o escríbelo.");
      } finally {
        audio.fill(0);
      }
    },
  );
  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router =>
  rutaTranscribir({
    ia: crearIa({ motor: elegirMotor(process.env), registrar: pool ? registrarEnMysql(pool) : undefined }),
  });
