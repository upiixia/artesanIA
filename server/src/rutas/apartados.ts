import { Router, type NextFunction, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { puntoActual } from "../../../shared/reglas/reglas.js";
import {
  almacenApartadosMysql, type AlmacenApartados, type Apartado, type EstadoApartado, type LoteBloqueado, type LoteParaApartar,
} from "../db/consultas-apartados.js";
import { limitar } from "../seguridad/limitar.js";

export const MAXIMO_POR_PERSONA = 6;

/** Algo que no se puede hacer. El mensaje dice qué hacer. */
export class NoSePuede extends Error {
  constructor(readonly estado: number, readonly codigo: string, mensaje: string) {
    super(mensaje);
  }
}
const noExiste = () => new NoSePuede(404, "no-encontrado", "No encontramos ese lugar apartado. Abre el enlace con el que lo apartaste.");

const OCUPAN: EstadoApartado[] = ["apartado", "confirmado", "entregado"];
const ocupados = (l: LoteParaApartar) => l.apartados.filter((a) => OCUPAN.includes(a.estado)).length;
const libres = (l: LoteParaApartar) => Math.max(0, l.lugares - l.guardados - ocupados(l));

function vistaLugares(l: LoteParaApartar) {
  return {
    total: l.lugares, guardados: l.guardados, paraApartar: l.lugares - l.guardados,
    apartados: ocupados(l), disponibles: libres(l),
  };
}

/** Lo que recibe quien apartó. `lugarEnLaFila`: 1 es quien sigue. */
function vista(l: LoteParaApartar, a: Apartado) {
  const fila = l.apartados.filter((o) => o.estado === "en-fila").sort((x, y) => x.turno - y.turno);
  return {
    apartado: {
      id: a.id, loteId: l.id, turno: a.turno, apodo: a.cliente.apodo, estado: a.estado,
      lugarEnLaFila: a.estado === "en-fila" ? fila.findIndex((o) => o.id === a.id) + 1 : null,
    },
    lugares: vistaLugares(l),
  };
}

function revisarQueSePuedeApartar(l: LoteParaApartar) {
  if (l.estado !== "abierto") throw new NoSePuede(409, "lote-cerrado", "Este lote ya no recibe apartados. Pide que te avisen del siguiente.");
  if (l.pasoLimite === null) return;
  const limite = l.pasos.indexOf(l.pasoLimite);
  if (limite < 0) throw new Error(`El paso límite del lote ${l.id} no es de su proceso`);
  // Sale de lo que confirmó el taller, nunca del reloj.
  if (puntoActual(l.pasos, l.eventos).indice >= limite)
    throw new NoSePuede(409, "ya-no-se-aparta", "El taller ya pasó el punto hasta el que se podía apartar. Pide que te avisen del siguiente lote.");
}

type Pedido = { apodo: string | null; clave: string | null; llave: string | null };

async function apartar({ lote, ...db }: LoteBloqueado, { apodo, clave, llave }: Pedido) {
  const previo = llave ? lote.apartados.find((a) => a.llave === llave) : undefined;
  if (previo) {
    // El segundo toque recibe lo mismo que el primero, pero solo si es de la misma persona.
    if (clave ? previo.cliente.clave !== clave : previo.cliente.apodo !== apodo)
      throw new NoSePuede(409, "llave-repetida", "Ese intento ya se usó. Vuelve a tocar Apartar.");
    return { ...vista(lote, previo), clave: previo.cliente.clave, repetido: true };
  }

  revisarQueSePuedeApartar(lote);
  let cliente = null;
  if (clave) {
    cliente = await db.clientePorClave(clave);
    if (!cliente) throw new NoSePuede(404, "cliente-no-encontrado", "No reconocemos tu enlace en este taller. Aparta con un apodo.");
    const suyos = lote.apartados.filter((a) => a.cliente.id === cliente!.id && a.estado !== "cancelado").length;
    if (suyos >= MAXIMO_POR_PERSONA)
      throw new NoSePuede(409, "maximo-por-persona", `Ya tienes ${MAXIMO_POR_PERSONA} lugares en este lote, que es el máximo por persona.`);
  }
  cliente ??= await db.crearCliente(apodo!);

  // Con gente esperando, un lugar libre es de quien sigue en la fila, no de quien acaba de llegar.
  const hayFila = lote.apartados.some((a) => a.estado === "en-fila");
  const nuevo = await db.agregar({
    turno: Math.max(0, ...lote.apartados.map((a) => a.turno)) + 1,
    estado: libres(lote) > 0 && !hayFila ? "apartado" : "en-fila",
    cliente, llave,
  });
  const despues = { ...lote, apartados: [...lote.apartados, nuevo] };
  return { ...vista(despues, nuevo), clave: cliente.clave, repetido: false };
}

function elSuyo(l: LoteParaApartar, id: number, clave: string) {
  const a = l.apartados.find((o) => o.id === id);
  // Con la clave de otra persona se contesta igual que si no existiera.
  if (!a || a.cliente.clave !== clave) throw noExiste();
  return a;
}

async function cancelar({ lote, ...db }: LoteBloqueado, id: number, clave: string) {
  const suyo = elSuyo(lote, id, clave);
  if (suyo.estado === "entregado") throw new NoSePuede(409, "ya-entregado", "Esa pieza ya se entregó: ya no se puede cancelar.");
  if (suyo.estado === "cancelado") return vista(lote, suyo);

  const estados = new Map<number, EstadoApartado>([[id, "cancelado"]]);
  const conCambios = () => ({
    ...lote, apartados: lote.apartados.map((a) => ({ ...a, estado: estados.get(a.id) ?? a.estado })),
  });
  // El lugar que se suelta pasa al siguiente de la fila.
  const siguiente = conCambios().apartados.filter((a) => a.estado === "en-fila").sort((a, b) => a.turno - b.turno)[0];
  if (siguiente && lote.estado === "abierto" && libres(conCambios()) > 0) estados.set(siguiente.id, "apartado");
  for (const [otro, estado] of estados) await db.cambiarEstado(otro, estado);
  const despues = conCambios();
  return vista(despues, elSuyo(despues, id, clave));
}

async function confirmar({ lote, ...db }: LoteBloqueado, id: number, clave: string) {
  const suyo = elSuyo(lote, id, clave);
  if (suyo.estado === "en-fila") throw new NoSePuede(409, "sigues-en-la-fila", "Todavía no tienes lugar: sigues en la fila. Te toca cuando alguien suelte el suyo.");
  if (suyo.estado === "cancelado") throw new NoSePuede(409, "ya-cancelado", "Ese lugar ya se canceló. Aparta otro si todavía hay.");
  if (suyo.estado === "apartado") await db.cambiarEstado(id, "confirmado");
  const estado = suyo.estado === "apartado" ? "confirmado" : suyo.estado;
  const despues = { ...lote, apartados: lote.apartados.map((a) => (a.id === id ? { ...a, estado } : a)) };
  return vista(despues, { ...suyo, estado });
}

export const numero = (valor: unknown) => {
  const n = typeof valor === "string" && /^\d+$/.test(valor) ? Number(valor) : valor;
  return typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : null;
};
export const claveDe = (req: Request) => {
  const clave = req.get("x-clave-cliente");
  if (clave === undefined) return null;
  if (!/^[0-9a-f]{32}$/.test(clave)) throw new NoSePuede(400, "clave-invalida", "Tu enlace está incompleto. Ábrelo otra vez como te lo dimos.");
  return clave;
};

/** Solo un apodo: nada de datos que digan quién es. */
export function leerApodo(texto: unknown): string {
  const apodo = typeof texto === "string" ? texto.trim().replace(/\s+/g, " ") : "";
  if (apodo.length < 1 || apodo.length > 40) throw new NoSePuede(400, "apodo-invalido", "Escribe un apodo de 1 a 40 letras.");
  if (apodo.includes("@") || apodo.replace(/\D/g, "").length >= 7)
    throw new NoSePuede(400, "solo-apodo", "Escribe solo un apodo, sin correo ni teléfono.");
  return apodo;
}

function leerPedido(req: Request): Pedido & { loteId: number } {
  const loteId = numero(req.body?.loteId);
  if (!loteId) throw new NoSePuede(400, "lote-invalido", "Falta decir en qué lote quieres apartar.");
  const clave = claveDe(req);
  // La llave abre la respuesta del primer toque, que trae la clave privada: tiene que ser difícil de adivinar.
  // En minúsculas, porque MySQL no distingue mayúsculas al compararla.
  const llave = req.get("idempotency-key")?.toLowerCase() ?? null;
  if (llave !== null && !/^[\w-]{16,80}$/.test(llave))
    throw new NoSePuede(400, "llave-invalida", "La cabecera Idempotency-Key lleva de 16 a 80 letras, números o guiones. Usa un UUID.");
  return { loteId, clave, llave, apodo: clave ? null : leerApodo(req.body?.apodo) };
}

export function rutaApartados({ almacen }: { almacen: AlmacenApartados | null }): Router {
  const ruta = Router();
  const con = (usar: (almacen: AlmacenApartados, req: Request, res: Response) => Promise<unknown>) =>
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!almacen) throw new NoSePuede(503, "sin-base-de-datos", "No hay base de datos configurada. Falta la variable DATABASE_URL.");
        res.set("Cache-Control", "no-store"); // trae la clave privada de quien apartó
        await usar(almacen, req, res);
      } catch (e) {
        if (!(e instanceof NoSePuede)) return next(e);
        res.status(e.estado).json({ error: { codigo: e.codigo, mensaje: e.message } });
      }
    };

  /** Aparta un lugar (uno por petición). Primera vez: `{ loteId, apodo }`. Para otro: `{ loteId }` y la cabecera X-Clave-Cliente. */
  ruta.post("/apartados", limitar({ ventanaMs: 60_000, maximo: 60 }), con(async (a, req, res) => {
    const { loteId, ...pedido } = leerPedido(req);
    const r = await a.conLote(loteId, (l) => apartar(l, pedido));
    if (!r) throw new NoSePuede(404, "lote-no-encontrado", "Ese lote no existe. Vuelve a la pieza y elige el lote abierto.");
    const { repetido, ...cuerpo } = r;
    res.status(repetido ? 200 : 201).json(cuerpo);
  }));

  const sobreElSuyo = (hacer: typeof cancelar) =>
    con(async (a, req, res) => {
      const id = numero(req.params.id);
      const clave = claveDe(req);
      const loteId = id && clave ? await a.loteDelApartado(id) : null;
      const r = loteId ? await a.conLote(loteId, (l) => hacer(l, id!, clave!)) : null;
      if (!r) throw noExiste();
      res.json(r);
    });
  ruta.delete("/apartados/:id", sobreElSuyo(cancelar));
  ruta.post("/apartados/:id/confirmar", sobreElSuyo(confirmar));
  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router => rutaApartados({ almacen: pool && almacenApartadosMysql(pool) });
