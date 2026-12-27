import express, { Router, type ErrorRequestHandler, type NextFunction, type Request, type Response } from "express";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { almacenLotesMysql, type DatosLote } from "../db/consultas-lotes.js";
import { limitar } from "../seguridad/limitar.js";
import { tipoReal } from "../seguridad/tipo-real.js";
import { manejar, responderConEtag, responderError } from "./lotes.js";

export const MAXIMO_BYTES = 10 * 1024 * 1024;

export type Foto = { bytes: Buffer; mime: string };

export interface AlmacenFotos {
  lote(id: number): Promise<DatosLote | null>;
  /** Una foto por aviso: subir otra al mismo aviso la cambia. Devuelve cuándo se subió. */
  guardar(loteId: number, eventoId: number, foto: Foto): Promise<Date>;
  subidas(loteId: number): Promise<{ eventoId: number; subidaEn: Date }[]>;
  leer(loteId: number, eventoId: number): Promise<Foto | null>;
  /** Borra la imagen, no solo la esconde. false: ese aviso no tenía foto. */
  quitar(loteId: number, eventoId: number): Promise<boolean>;
}

// ---------------------------------------------------------------------------------------------
// Quitar la ubicación y demás metadatos. Se arma la imagen otra vez solo con las partes que hacen
// falta para verla. null: el archivo está dañado y no se puede asegurar que quede limpio.

/** La orientación (1 a 8) de un bloque EXIF: sin ella, muchas fotos de celular salen acostadas. */
function orientacion(tiff: Buffer): number | null {
  const le = tiff.toString("latin1", 0, 2) === "II";
  const u16 = (i: number) => (i + 2 > tiff.length ? 0 : le ? tiff.readUInt16LE(i) : tiff.readUInt16BE(i));
  if (tiff.length < 8) return null;
  const inicio = le ? tiff.readUInt32LE(4) : tiff.readUInt32BE(4);
  for (let i = 0; i < u16(inicio); i++) {
    const campo = inicio + 2 + 12 * i;
    if (u16(campo) !== 0x0112) continue;
    const valor = u16(campo + 8);
    return valor >= 1 && valor <= 8 ? valor : null;
  }
  return null;
}

/** Un EXIF nuevo que solo dice la orientación. */
const exifDeOrientacion = (valor: number) => Buffer.from([
  0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8,
  0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, valor, 0, 0, 0, 0, 0, 0,
]);

function limpiarJpeg(b: Buffer): Buffer | null {
  const partes: Buffer[] = [b.subarray(0, 2)];
  let giro: number | null = null;
  let i = 2;
  while (i + 1 < b.length) {
    if (b[i] !== 0xff) return null;
    const marca = b[i + 1];
    if (marca === 0xff) { i++; continue; } // relleno
    if (marca === 0xd9) {
      // Aquí termina la foto. Lo que venga después (video, miniaturas) puede traer ubicación: no se copia.
      if (giro !== null) partes.splice(partes[1]?.[1] === 0xe0 ? 2 : 1, 0, exifDeOrientacion(giro));
      return Buffer.concat([...partes, b.subarray(i, i + 2)]);
    }
    if (marca === 0x01 || (marca >= 0xd0 && marca <= 0xd7)) { partes.push(b.subarray(i, i + 2)); i += 2; continue; }
    if (i + 4 > b.length) return null;
    const fin = i + 2 + b.readUInt16BE(i + 2);
    if (fin < i + 4 || fin > b.length) return null;
    const datos = b.subarray(i + 4, fin);
    if (marca === 0xe1 && datos.toString("latin1", 0, 6) === "Exif\0\0") giro = orientacion(datos.subarray(6)) ?? giro;
    // De los bloques de datos solo quedan JFIF, el perfil de color y el de Adobe; los comentarios no.
    const esDeDatos = (marca >= 0xe0 && marca <= 0xef) || marca === 0xfe;
    const haceFalta = marca === 0xe0 || marca === 0xee || (marca === 0xe2 && datos.toString("latin1", 0, 12) === "ICC_PROFILE\0");
    if (!esDeDatos || haceFalta) partes.push(b.subarray(i, fin));
    i = fin;
    if (marca !== 0xda) continue;
    // Tras SOS vienen los pixeles: siguen hasta la próxima marca (FF00 y los reinicios son parte de ellos).
    let j = i;
    while (j + 1 < b.length && !(b[j] === 0xff && b[j + 1] !== 0 && !(b[j + 1] >= 0xd0 && b[j + 1] <= 0xd7))) j++;
    partes.push(b.subarray(i, j));
    i = j;
  }
  return null;
}

const SOBRAN_PNG = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);

function limpiarPng(b: Buffer): Buffer | null {
  const partes: Buffer[] = [b.subarray(0, 8)];
  for (let i = 8; i + 12 <= b.length; ) {
    const fin = i + 12 + b.readUInt32BE(i);
    const tipo = b.toString("latin1", i + 4, i + 8);
    if (fin > b.length || (i === 8 && tipo !== "IHDR")) return null;
    if (!SOBRAN_PNG.has(tipo)) partes.push(b.subarray(i, fin));
    if (tipo === "IEND") return Buffer.concat(partes);
    i = fin;
  }
  return null;
}

function limpiarWebp(b: Buffer): Buffer | null {
  if (b.length < 20) return null;
  const total = 8 + b.readUInt32LE(4);
  if (total > b.length) return null;
  const partes: Buffer[] = [Buffer.from(b.subarray(0, 12))];
  let i = 12;
  while (i + 8 <= total) {
    const tipo = b.toString("latin1", i, i + 4);
    const largo = b.readUInt32LE(i + 4);
    const fin = i + 8 + largo + (largo % 2);
    if (fin > total) return null;
    if (tipo !== "EXIF" && tipo !== "XMP ") {
      const trozo = Buffer.from(b.subarray(i, fin));
      if (tipo === "VP8X" && largo >= 1) trozo[8] &= ~0x0c; // ya no dice que trae EXIF ni XMP
      partes.push(trozo);
    }
    i = fin;
  }
  if (i !== total || partes.length === 1) return null;
  const limpia = Buffer.concat(partes);
  limpia.writeUInt32LE(limpia.length - 8, 4);
  return limpia;
}

/** Solo JPEG, PNG y WebP, reconocidos por sus primeros bytes. SVG, GIF y lo demás: null. */
const LIMPIADORES: Record<string, (b: Buffer) => Buffer | null> = {
  "image/jpeg": limpiarJpeg, "image/png": limpiarPng, "image/webp": limpiarWebp,
};

export function prepararFoto(archivo: Buffer): Foto | null {
  const mime = tipoReal(archivo)?.mime;
  const bytes = mime ? LIMPIADORES[mime]?.(archivo) : null;
  return mime && bytes ? { bytes, mime } : null;
}

// ---------------------------------------------------------------------------------------------
// Rutas

const numero = (texto: unknown) => {
  const n = Number(texto);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
};

/** Los avisos que pueden tener foto: ni anulaciones ni avisos anulados; los reservados, solo para el taller. */
function avisosVisibles(lote: DatosLote, verReservados: boolean) {
  const anulados = new Set(lote.eventos.filter((e) => e.tipo === "anulado").map((e) => e.anulaId));
  const pasos = new Map(lote.pasos.map((p) => [p.id, p]));
  return new Map(lote.eventos
    .filter((e) => e.tipo !== "anulado" && !anulados.has(e.id))
    .filter((e) => verReservados || pasos.get(e.pasoId)?.reservado === false)
    .map((e) => [e.id, e]));
}

const vistaFoto = (loteId: number, e: { id: number; pasoId: string; ocurrioEn: Date }, subidaEn: Date) => ({
  eventoId: e.id, pasoId: e.pasoId, url: `/api/lotes/${loteId}/eventos/${e.id}/foto`,
  fecha: e.ocurrioEn.toISOString(), subidaEn: subidaEn.toISOString(),
});

const siNoSeLeyo: ErrorRequestHandler = (e, _req, res, next) => {
  if (e?.type !== "entity.too.large") return next(e);
  responderError(res, 413, "foto-muy-grande", "La foto pesa más de 10 MB. Tómala en menor tamaño o recórtala.");
};

export function rutaFotos({ almacen }: { almacen: AlmacenFotos }): Router {
  const ruta = Router();

  /** El lote y si quien pide es el taller. Con una clave que no es, responde y devuelve null. */
  async function abrir(req: Request, res: Response) {
    const id = numero(req.params.id);
    const lote = id === null ? null : await almacen.lote(id);
    if (!lote) return void responderError(res, 404, "lote-no-encontrado", "Ese lote no existe.");
    const clave = req.get("x-clave-maestro");
    if (clave && clave !== lote.taller.claveMaestro)
      return void responderError(res, 403, "clave-incorrecta", "Esa clave no es la de este taller.");
    return { lote, esTaller: Boolean(clave) };
  }

  // Público: qué avisos tienen foto y de qué fecha es cada una.
  ruta.get("/lotes/:id/fotos", manejar(async (req, res) => {
    const abierto = await abrir(req, res);
    if (!abierto) return;
    const { lote, esTaller } = abierto;
    const visibles = avisosVisibles(lote, esTaller);
    const fotos = (await almacen.subidas(lote.id)).flatMap(({ eventoId, subidaEn }) => {
      const aviso = visibles.get(eventoId);
      return aviso ? [vistaFoto(lote.id, aviso, subidaEn)] : [];
    });
    if (!esTaller) return responderConEtag(req, res, { fotos });
    res.set("Cache-Control", "private, no-store");
    res.json({ fotos });
  }));

  ruta.get("/lotes/:id/eventos/:eventoId/foto", manejar(async (req, res) => {
    const abierto = await abrir(req, res);
    if (!abierto) return;
    const { lote, esTaller } = abierto;
    const eventoId = numero(req.params.eventoId);
    // Sin foto y foto de un paso reservado contestan igual: no se revela que existe.
    const foto = eventoId !== null && avisosVisibles(lote, esTaller).has(eventoId) ? await almacen.leer(lote.id, eventoId) : null;
    if (!foto) return responderError(res, 404, "sin-foto", "Ese aviso no tiene una foto para mostrar.");
    res.set({
      "Content-Type": foto.mime,
      "X-Content-Type-Options": "nosniff",
      // Siempre se vuelve a preguntar: una foto cambiada o de un aviso anulado no se queda guardada.
      "Cache-Control": esTaller ? "private, no-store" : "no-cache",
    });
    res.send(foto.bytes);
  }));

  // El cuerpo es la imagen tal cual, sin formulario. Primero se revisa quién es; el archivo se lee después.
  ruta.post(
    "/lotes/:id/eventos/:eventoId/foto",
    limitar({ ventanaMs: 60_000, maximo: 10 }),
    (req: Request, res: Response, next: NextFunction) => {
      void (async () => {
        if (!req.get("x-clave-maestro"))
          return responderError(res, 401, "falta-la-clave", "Entra a Mi taller con la clave del taller para agregar una foto.");
        const abierto = await abrir(req, res);
        if (!abierto) return;
        const eventoId = numero(req.params.eventoId);
        const aviso = abierto.lote.eventos.find((e) => e.id === eventoId);
        if (!aviso) return responderError(res, 404, "evento-no-encontrado", "Ese aviso no es de este lote.");
        if (!avisosVisibles(abierto.lote, true).has(aviso.id))
          return responderError(res, 409, "aviso-anulado", "Ese aviso se anuló. Agrega la foto a un aviso vigente.");
        res.locals.loteId = abierto.lote.id;
        res.locals.aviso = aviso;
        next();
      })().catch(next);
    },
    express.raw({ type: () => true, limit: MAXIMO_BYTES }),
    siNoSeLeyo,
    manejar(async (req, res) => {
      const archivo: unknown = req.body;
      const foto = Buffer.isBuffer(archivo) ? prepararFoto(archivo) : null;
      if (!foto) return responderError(res, 415, "no-es-imagen", "Ese archivo no es una foto. Sube una imagen JPG, PNG o WebP.");
      const { loteId, aviso } = res.locals as { loteId: number; aviso: DatosLote["eventos"][number] };
      const subidaEn = await almacen.guardar(loteId, aviso.id, foto);
      res.status(201).json({ foto: vistaFoto(loteId, aviso, subidaEn) });
    }),
  );

  // Se borra la imagen. También la de un aviso anulado, que ya no se ve pero seguía guardada.
  ruta.delete("/lotes/:id/eventos/:eventoId/foto", manejar(async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    if (!req.get("x-clave-maestro"))
      return responderError(res, 401, "falta-la-clave", "Entra a Mi taller con la clave del taller para quitar una foto.");
    const abierto = await abrir(req, res);
    if (!abierto) return;
    const eventoId = numero(req.params.eventoId);
    if (eventoId === null || !abierto.lote.eventos.some((e) => e.id === eventoId))
      return responderError(res, 404, "evento-no-encontrado", "Ese aviso no es de este lote.");
    // Tocar dos veces no es un error: la segunda vez ya no había nada que quitar.
    res.json({ quitada: await almacen.quitar(abierto.lote.id, eventoId) });
  }));
  return ruta;
}

// ---------------------------------------------------------------------------------------------
// MySQL. La foto vive en su renglón de eventos_paso (migración 003): se borra junto con el espacio.

export function almacenFotosMysql(pool: Pool): AlmacenFotos {
  const lotes = almacenLotesMysql(pool);
  return {
    lote: (id) => lotes.lote(id),

    async guardar(loteId, eventoId, { bytes, mime }) {
      const subidaEn = new Date();
      // `execute` manda los bytes tal cual; `query` los escribiría en hexadecimal, al doble de tamaño.
      await pool.execute(
        "UPDATE eventos_paso SET foto = ?, foto_datos = ?, foto_mime = ?, foto_subida_en = ? WHERE id = ? AND lote_id = ?",
        [`/api/lotes/${loteId}/eventos/${eventoId}/foto`, bytes, mime, subidaEn, eventoId, loteId]);
      return subidaEn;
    },

    async subidas(loteId) {
      const [filas] = await pool.query<RowDataPacket[]>(
        "SELECT id, foto_subida_en FROM eventos_paso WHERE lote_id = ? AND foto_subida_en IS NOT NULL ORDER BY id", [loteId]);
      return filas.map((f) => ({ eventoId: f.id as number, subidaEn: f.foto_subida_en as Date }));
    },

    async quitar(loteId, eventoId) {
      const [r] = await pool.query<ResultSetHeader>(
        `UPDATE eventos_paso SET foto = NULL, foto_datos = NULL, foto_mime = NULL, foto_subida_en = NULL
          WHERE id = ? AND lote_id = ? AND foto_datos IS NOT NULL`, [eventoId, loteId]);
      return r.affectedRows > 0;
    },

    async leer(loteId, eventoId) {
      const [filas] = await pool.query<RowDataPacket[]>(
        "SELECT foto_datos, foto_mime FROM eventos_paso WHERE id = ? AND lote_id = ? AND foto_datos IS NOT NULL", [eventoId, loteId]);
      return filas[0] ? { bytes: filas[0].foto_datos as Buffer, mime: filas[0].foto_mime as string } : null;
    },
  };
}

export default ({ pool }: { pool: Pool | null }): Router => {
  const ruta = Router();
  if (pool) ruta.use(rutaFotos({ almacen: almacenFotosMysql(pool) }));
  return ruta;
};
