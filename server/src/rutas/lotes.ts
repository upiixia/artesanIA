import { createHash } from "node:crypto";
import { Router, type NextFunction, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { cuentas, puntoActual } from "../../../shared/reglas/reglas.js";
import { paraApartar as lugaresParaApartar } from "../fila/reglas.js";
import { almacenLotesMysql, dibujosDeEscena, type AlmacenLotes, type DatosLote, type Dibujo, type EventoNuevo } from "../db/consultas-lotes.js";

/** Una regla del taller que no deja hacer lo pedido. El mensaje dice qué hacer. */
export class ErrorDeRegla extends Error {
  constructor(readonly codigo: string, mensaje: string, readonly estado = 409) {
    super(mensaje);
  }
}

export const responderError = (res: Response, estado: number, codigo: string, mensaje: string) =>
  res.status(estado).json({ error: { codigo, mensaje } });

/** Envuelve un manejador async: una ErrorDeRegla responde con su código; lo demás va al manejador general. */
export const manejar = (usar: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    usar(req, res).catch((e) => (e instanceof ErrorDeRegla ? responderError(res, e.estado, e.codigo, e.message) : next(e)));
  };

/**
 * Responde JSON con ETag y contesta 304 si el navegador ya tiene esa misma respuesta. Se hace a mano porque
 * un `fetch` que manda If-None-Match agrega "Cache-Control: no-cache", y con eso Express no responde 304.
 */
export function responderConEtag(req: Request, res: Response, cuerpo: unknown) {
  const texto = JSON.stringify(cuerpo);
  const etag = `W/"${createHash("sha1").update(texto).digest("base64url")}"`;
  res.set("ETag", etag);
  res.set("Cache-Control", "no-cache");
  const conocidas = String(req.headers["if-none-match"] ?? "").split(",").map((e) => e.trim());
  if (conocidas.includes(etag) || conocidas.includes("*")) return res.status(304).end();
  res.type("application/json").send(texto);
}

const ACTIVOS = new Set(["apartado", "confirmado", "entregado"]);
const cabecera = (req: Request, nombre: string) => {
  const valor = req.headers[nombre];
  return typeof valor === "string" && valor.length > 0 ? valor : null;
};

/** Eventos que cuentan: ni anulaciones ni eventos anulados. */
function vigentes(lote: DatosLote) {
  const anulados = new Set(lote.eventos.filter((e) => e.tipo === "anulado").map((e) => e.anulaId));
  return { anulados, lista: lote.eventos.filter((e) => e.tipo !== "anulado" && !anulados.has(e.id)).sort((a, b) => a.id - b.id) };
}

/**
 * Los dibujos que puede ver quien ve esas escenas, campo por campo y en orden fijo (para el ETag). El nombre de un
 * dibujo también dice de qué trata un paso: pasa solo las escenas de los pasos que se pueden ver.
 */
export function dibujosPublicos(dibujos: readonly Dibujo[], escenasALaVista: readonly unknown[]) {
  const aLaVista = new Set(escenasALaVista.flatMap(dibujosDeEscena));
  return dibujos
    .filter((d) => aLaVista.has(d.slug))
    .sort((a, b) => (a.slug < b.slug ? -1 : 1))
    .map((d) => ({
      slug: d.slug, tipo: d.tipo, descripcion: d.descripcion, etiquetas: d.etiquetas,
      ancho: d.ancho, alto: d.alto, paleta: d.paleta, cuadros: d.cuadros,
    }));
}

/**
 * Lo que puede ver cualquiera. Se arma campo por campo con lo permitido (nunca quitando lo privado):
 * el costo del lote, lo que le queda a la maestra y su clave no tienen por dónde salir.
 * No incluye nada que dependa de la hora: la misma noticia da la misma respuesta y el mismo ETag.
 */
export function vistaPublica(lote: DatosLote, verReservados = false) {
  const ids = lote.pasos.map((p) => p.id);
  const punto = puntoActual(ids, lote.eventos);
  const paso = punto.indice >= 0 ? lote.pasos[punto.indice] : null;
  const { anulados, lista } = vigentes(lote);
  const ocupados = lote.apartados.filter((a) => ACTIVOS.has(a.estado)).sort((a, b) => a.turno - b.turno);
  // Con más rotas que guardadas por si algo se rompe, hay menos lugares que dar.
  const paraApartar = lugaresParaApartar({ ...lote, rotas: lote.rotas ?? 0, apartados: [] });
  const guardados = lote.lugares - paraApartar;
  const oculto = (reservado: boolean) => reservado && !verReservados;
  // El identificador de un paso dice de qué trata ("esmaltar"): uno reservado sale solo con su lugar, como en la pieza.
  const visible = new Map(lote.pasos.map((p, i) => [p.id, oculto(p.reservado) ? `reservado-${i + 1}` : p.id]));
  const idVisible = (id: string | null) => (id === null ? null : visible.get(id) ?? null);
  const dibujos = dibujosPublicos(lote.dibujos ?? [], lote.pasos.filter((p) => !oculto(p.reservado)).map((p) => p.escena));
  return {
    id: lote.id,
    estado: lote.estado,
    taller: { nombre: lote.taller.nombre, oficio: lote.taller.oficio, localidad: lote.taller.localidad, ficticio: lote.taller.ficticio },
    pieza: { id: lote.pieza.id, nombre: lote.pieza.nombre, color: lote.pieza.color, precio: lote.pieza.precio, alturaCm: lote.pieza.alturaCm },
    lugares: { total: lote.lugares, guardados, paraApartar, apartados: ocupados.length, disponibles: Math.max(0, paraApartar - ocupados.length) },
    ocupados: ocupados.map((a) => ({ turno: a.turno, apodo: a.apodo })),
    pasoLimite: idVisible(lote.pasoLimite),
    // Un paso reservado solo dice que existe: "Hay un paso que el taller prefiere guardar".
    pasos: lote.pasos.map((p) => oculto(p.reservado)
      ? { id: idVisible(p.id), titulo: null, cita: null, duracionDicha: null, reservado: true, escena: null }
      : { id: p.id, titulo: p.titulo, cita: p.cita, duracionDicha: p.duracionDicha, reservado: p.reservado, escena: p.escena }),
    // Los dibujos aprobados que no trae la biblioteca base: la pantalla los suma a la suya, por slug.
    dibujos,
    // El punto sale solo de lo que confirmó el taller. El reloj nunca avanza un paso.
    punto: {
      estado: punto.estado,
      numero: punto.indice + 1,
      total: lote.pasos.length,
      pasoId: idVisible(paso?.id ?? null),
      titulo: paso && !oculto(paso.reservado) ? paso.titulo : null,
      desde: punto.desde ? punto.desde.toISOString() : null,
      confirmo: "el taller",
    },
    ultimaNoticia: lista.length ? lista[lista.length - 1].ocurrioEn.toISOString() : null,
    historial: lote.eventos.map((e) => ({
      id: e.id, pasoId: idVisible(e.pasoId), tipo: e.tipo, anulaId: e.anulaId ?? null,
      ocurrioEn: e.ocurrioEn.toISOString(), anulado: anulados.has(e.id),
    })),
  };
}

/** Solo para quien trae la clave del taller. */
function vistaCuentas(lote: DatosLote) {
  const apartadas = lote.apartados.filter((a) => ACTIVOS.has(a.estado)).length;
  const { sePaga, libre } = cuentas(lote.costo, Array.from({ length: apartadas }, () => lote.pieza.librePorPieza));
  return { costo: lote.costo, librePorPieza: lote.pieza.librePorPieza, apartadas, sePaga, libre };
}

const FECHA_MINIMA = Date.UTC(2020, 0, 1);

export type PedidoDeEvento = { tipo: "empezo" | "termino" | "anulado"; pasoId: string | null; anulaId: number | null; ocurrioEn: Date };

/** Regla pura: con el estado del lote, qué evento se guarda. Lanza ErrorDeRegla si no se puede. */
export function decidirEvento(lote: DatosLote, pedido: PedidoDeEvento): EventoNuevo {
  const ids = lote.pasos.map((p) => p.id);
  const punto = puntoActual(ids, lote.eventos);
  const { anulados, lista } = vigentes(lote);

  // Un aviso no puede ser anterior a la última noticia del lote, ni a una fecha que la base no guarda bien.
  // Solo cuentan los avisos vigentes: tras anular uno con la fecha mal, se puede volver a avisar con la buena.
  // Una anulación no se compara: corrige un aviso, no dice cuándo pasó algo en el taller.
  const ultimaFecha = pedido.tipo === "anulado"
    ? FECHA_MINIMA
    : lista.reduce((max, e) => Math.max(max, e.ocurrioEn.getTime()), FECHA_MINIMA);
  if (!(pedido.ocurrioEn.getTime() >= ultimaFecha))
    throw new ErrorDeRegla("fecha-anterior", "Esa fecha es anterior al último aviso del lote. Revisa la fecha.", 400);

  if (pedido.tipo === "anulado") {
    const ultimo = lista[lista.length - 1];
    if (!ultimo) throw new ErrorDeRegla("nada-que-anular", "Todavía no hay ningún avance que anular.");
    const objetivo = pedido.anulaId ?? ultimo.id;
    if (anulados.has(objetivo)) throw new ErrorDeRegla("ya-anulado", "Ese avance ya estaba anulado.");
    if (objetivo !== ultimo.id)
      throw new ErrorDeRegla("solo-el-ultimo", "Solo se puede anular el último avance. Anula primero los que van después.");
    return { pasoId: ultimo.pasoId, tipo: "anulado", anulaId: ultimo.id, ocurrioEn: pedido.ocurrioEn };
  }

  if (pedido.tipo === "empezo") {
    if (punto.estado === "lista") throw new ErrorDeRegla("proceso-terminado", "La pieza ya está lista: no queda ningún paso por empezar.");
    const esperado = ids[punto.indice + 1];
    if (!esperado) throw new ErrorDeRegla("proceso-terminado", "Ya vas en el último paso. Márcalo como terminado cuando acabe.");
    if (pedido.pasoId && pedido.pasoId !== esperado)
      throw new ErrorDeRegla("paso-fuera-de-orden", `El paso que sigue es "${lote.pasos[punto.indice + 1].titulo}". Los pasos van en orden.`);
    return { pasoId: esperado, tipo: "empezo", ocurrioEn: pedido.ocurrioEn };
  }

  if (punto.estado !== "en-curso")
    throw new ErrorDeRegla("nada-en-curso", "No hay ningún paso en curso que terminar. Empieza el siguiente paso.");
  const actual = ids[punto.indice];
  if (pedido.pasoId && pedido.pasoId !== actual)
    throw new ErrorDeRegla("paso-fuera-de-orden", `El paso en curso es "${lote.pasos[punto.indice].titulo}".`);
  return { pasoId: actual, tipo: "termino", ocurrioEn: pedido.ocurrioEn };
}

const idDe = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw new ErrorDeRegla("id-invalido", "El número de lote no es válido.", 400);
  return id;
};

function leerPedido(cuerpo: unknown, ahora: Date): PedidoDeEvento {
  const c = (cuerpo ?? {}) as Record<string, unknown>;
  if (c.tipo !== "empezo" && c.tipo !== "termino" && c.tipo !== "anulado")
    throw new ErrorDeRegla("tipo-invalido", 'Di qué pasó: "empezo", "termino" o "anulado".', 400);
  if (c.pasoId !== undefined && c.pasoId !== null && typeof c.pasoId !== "string")
    throw new ErrorDeRegla("paso-invalido", "El paso no es válido.", 400);
  if (c.anulaId !== undefined && c.anulaId !== null && !Number.isSafeInteger(c.anulaId))
    throw new ErrorDeRegla("anula-invalido", "El avance que quieres anular no es válido.", 400);
  let ocurrioEn = ahora;
  if (c.ocurrioEn !== undefined && c.ocurrioEn !== null) {
    ocurrioEn = new Date(typeof c.ocurrioEn === "string" ? c.ocurrioEn : NaN);
    if (Number.isNaN(ocurrioEn.getTime())) throw new ErrorDeRegla("fecha-invalida", "La fecha no es válida.", 400);
    if (ocurrioEn.getTime() > ahora.getTime() + 5 * 60_000)
      throw new ErrorDeRegla("fecha-futura", "No se puede avisar algo que todavía no pasa.", 400);
  }
  return { tipo: c.tipo, pasoId: (c.pasoId as string | null | undefined) ?? null, anulaId: (c.anulaId as number | null | undefined) ?? null, ocurrioEn };
}

export function rutaLotes({ almacen, ahora = () => new Date() }: { almacen: AlmacenLotes; ahora?: () => Date }): Router {
  const ruta = Router();

  // Público: lugares y punto actual. Con la clave del taller, también las cuentas y los pasos reservados.
  ruta.get("/lotes/:id", manejar(async (req, res) => {
    const lote = await almacen.lote(idDe(req));
    if (!lote) return responderError(res, 404, "lote-no-encontrado", "Ese lote no existe.");
    const clave = cabecera(req, "x-clave-maestro");
    if (clave === null) return responderConEtag(req, res, vistaPublica(lote));
    if (clave !== lote.taller.claveMaestro) return responderError(res, 403, "clave-incorrecta", "Esa clave no es la de este taller.");
    res.set("Cache-Control", "private, no-store");
    res.json({ ...vistaPublica(lote, true), cuentas: vistaCuentas(lote) });
  }));

  // Solo el taller registra un avance, y siempre por un botón que confirma.
  ruta.post("/lotes/:id/eventos", manejar(async (req, res) => {
    const id = idDe(req);
    // Primero quién es: sin la clave del taller no se dice nada sobre el cuerpo de la petición.
    const clave = cabecera(req, "x-clave-maestro");
    if (clave === null) return responderError(res, 401, "falta-la-clave", "Entra a Mi taller con la clave del taller para avisar un avance.");
    const lote = await almacen.lote(id);
    if (!lote) return responderError(res, 404, "lote-no-encontrado", "Ese lote no existe.");
    if (clave !== lote.taller.claveMaestro) return responderError(res, 403, "clave-incorrecta", "Esa clave no es la de este taller.");
    const pedido = leerPedido(req.body, ahora());
    const llave = cabecera(req, "idempotency-key");
    if (llave !== null && llave.length > 80)
      return responderError(res, 400, "llave-invalida", "La llave de idempotencia admite 80 caracteres como máximo.");

    const hecho = await almacen.registrarEvento(id, llave, (actual) => decidirEvento(actual, pedido));
    if (!hecho) return responderError(res, 404, "lote-no-encontrado", "Ese lote no existe.");
    const e = hecho.evento;
    res.status(hecho.repetido ? 200 : 201).json({
      evento: { id: e.id, pasoId: e.pasoId, tipo: e.tipo, anulaId: e.anulaId ?? null, ocurrioEn: e.ocurrioEn.toISOString() },
    });
  }));

  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router => {
  const ruta = Router();
  if (pool) ruta.use(rutaLotes({ almacen: almacenLotesMysql(pool) }));
  return ruta;
};
