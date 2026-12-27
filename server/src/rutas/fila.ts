import { Router, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { almacenFilaMysql, type AlmacenFila, type LoteDeFila, type Movimiento } from "../db/consultas-fila.js";
import { cederLugares, hayQueConfirmar, paraApartar, repartirRotas, type Cambio, type Lugar } from "../fila/reglas.js";
import { ErrorDeRegla, manejar } from "./lotes.js";

const noExiste = () => new ErrorDeRegla("lote-no-encontrado", "Ese lote no existe.", 404);
const tocaConfirmar = (l: LoteDeFila) => hayQueConfirmar(l.pasos, l.eventos, l.pasoLimite);

/** De cada persona, la maestra ve su apodo y su turno. */
const personas = (l: LoteDeFila, cuales: (a: Lugar) => boolean) =>
  l.apartados.filter(cuales).sort((a, b) => a.turno - b.turno).map((a) => ({ id: a.id, turno: a.turno, apodo: a.apodo }));

/** Lo que la maestra necesita para decidir. `sinConfirmar` es la lista que se manda de vuelta al cerrarla. */
const vista = (l: LoteDeFila) => ({
  loteId: l.id,
  rotas: l.rotas,
  paraApartar: paraApartar(l),
  hayQueConfirmar: tocaConfirmar(l),
  sinConfirmar: personas(l, (a) => a.estado === "apartado"),
  enFila: personas(l, (a) => a.estado === "en-fila"),
});

function registrarRotas(l: LoteDeFila, rotas: unknown): Movimiento {
  if (typeof rotas !== "number" || !Number.isInteger(rotas) || rotas < 0 || rotas > l.lugares)
    throw new ErrorDeRegla("rotas-invalidas", `Di cuántas piezas van rotas en total, de 0 a ${l.lugares}.`, 400);
  // Quien se quedó sin pieza ya no la recupera sola: bajar el número dejaría la lista sin cuadrar.
  if (rotas < l.rotas) throw new ErrorDeRegla("ya-habia-mas-rotas", `Ya habías registrado ${l.rotas} piezas rotas. Escribe el total, no solo las de hoy.`);
  return { rotas, cambios: repartirRotas({ ...l, rotas }) };
}

function cerrarLista(l: LoteDeFila, sinConfirmar: unknown): Movimiento {
  if (!Array.isArray(sinConfirmar) || !sinConfirmar.every((id) => Number.isSafeInteger(id) && id > 0))
    throw new ErrorDeRegla("lista-invalida", "Falta la lista de quienes no confirmaron. Vuelve a abrir la fila e intenta otra vez.", 400);
  if (!tocaConfirmar(l))
    throw new ErrorDeRegla("todavia-no-se-confirma", "El lote todavía no llega al paso en el que cada quien confirma.");
  return { cambios: cederLugares(l, sinConfirmar) };
}

export function rutaFila({ almacen }: { almacen: AlmacenFila }): Router {
  const ruta = Router();

  /** Primero quién es: sin la clave del taller no se dice nada del lote ni del cuerpo de la petición. */
  async function loteDelTaller(req: Request): Promise<LoteDeFila> {
    const id = /^\d{1,15}$/.test(String(req.params.id)) ? Number(req.params.id) : 0;
    if (!id) throw new ErrorDeRegla("id-invalido", "El número de lote no es válido.", 400);
    const clave = req.get("x-clave-maestro");
    if (!clave) throw new ErrorDeRegla("falta-la-clave", "Entra a Mi taller con la clave del taller.", 401);
    const lote = await almacen.lote(id);
    if (!lote) throw noExiste();
    if (clave !== lote.claveMaestro) throw new ErrorDeRegla("clave-incorrecta", "Esa clave no es la de este taller.", 403);
    return lote;
  }

  const mover = (decidir: (l: LoteDeFila, cuerpo: Record<string, unknown>) => Movimiento) =>
    async (req: Request, res: Response) => {
      const { id } = await loteDelTaller(req);
      const hecho = await almacen.mover(id, (l) => {
        if (l.estado === "entregado") throw new ErrorDeRegla("lote-entregado", "Este lote ya se entregó: ya no se mueve su lista.");
        return decidir(l, (req.body ?? {}) as Record<string, unknown>);
      });
      if (!hecho) throw noExiste();
      const los = (cual: (c: Cambio) => boolean) => {
        const ids = new Set(hecho.cambios.filter(cual).map((c) => c.id));
        return personas(hecho.lote, (a) => ids.has(a.id));
      };
      res.set("Cache-Control", "private, no-store");
      res.json({
        ...vista(hecho.lote),
        sinPieza: los((c) => c.resultado === "se-rompio"),
        cedieron: los((c) => c.resultado === "no-confirmo"),
        subieron: los((c) => c.estado === "apartado"),
      });
    };

  ruta.get("/lotes/:id/fila", manejar(async (req, res) => {
    const lote = await loteDelTaller(req);
    res.set("Cache-Control", "private, no-store");
    res.json(vista(lote));
  }));
  /** `{ rotas }`: cuántas van rotas en todo el lote, no las de hoy. */
  ruta.post("/lotes/:id/rotas", manejar(mover((l, { rotas }) => registrarRotas(l, rotas))));
  /** `{ sinConfirmar }`: los ids que la maestra vio en su pantalla al tocar el botón. */
  ruta.post("/lotes/:id/cerrar-lista", manejar(mover((l, { sinConfirmar }) => cerrarLista(l, sinConfirmar))));
  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router => (pool ? rutaFila({ almacen: almacenFilaMysql(pool) }) : Router());
