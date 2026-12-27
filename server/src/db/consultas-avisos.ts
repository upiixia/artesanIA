import { randomBytes } from "node:crypto";
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { EventoPaso } from "../../../shared/reglas/reglas.js";
import { avisosAlTerminar, queHacer, textoDeCambio, textoLista, textoSinDueno, type AvisoNuevo } from "../avisos/reglas.js";
import type { Cambio, Lugar } from "../fila/reglas.js";
import type { DatosLote } from "./consultas-lotes.js";

/** Quién pide: con la clave de su enlace o, la primera vez, con un apodo. */
export type QuienPide = { clave: string } | { apodo: string };
export type Pedido = { clave: string; pieza: string; repetido: boolean };

export interface AlmacenAvisos {
  /** Guarda que esa persona quiere aviso de esa pieza. La misma persona y pieza quedan una sola vez. */
  pedir(piezaId: number, quien: QuienPide): Promise<Pedido | "no-hay-pieza" | "no-hay-cliente">;
}

async function guardar(c: PoolConnection, piezaId: number, avisos: AvisoNuevo[]) {
  if (avisos.length)
    await c.query("INSERT INTO avisos (cliente_id, texto, pieza_id) VALUES ?", [avisos.map((a) => [a.clienteId, a.texto, piezaId])]);
}

/**
 * Los avisos que creó el fin de un lote llevan la hora exacta de ese evento, al milisegundo: así se retiran solo
 * los suyos, sin tocar los de otro lote de la misma pieza.
 */
const DEL_EVENTO = "creado_en = (SELECT registrado_en FROM eventos_paso WHERE id = ?)";

/** Dentro de la transacción que registra `nuevo`, con el lote bloqueado: el avance y sus avisos se guardan juntos o ninguno. */
export async function avisarEvento(c: PoolConnection, lote: DatosLote, nuevo: EventoPaso): Promise<void> {
  const { id: piezaId, nombre } = lote.pieza;
  const accion = queHacer(lote.pasos.map((p) => p.id), lote.eventos, nuevo);
  if (accion === "avisar") {
    const [apartados] = await c.query<RowDataPacket[]>("SELECT id, cliente_id, turno, estado FROM apartados WHERE lote_id = ? ORDER BY turno", [lote.id]);
    const [pedidos] = await c.query<RowDataPacket[]>(
      "SELECT cliente_id FROM avisos_pedidos WHERE pieza_id = ? AND estado = 'pendiente' ORDER BY id FOR UPDATE", [piezaId]);
    const { listas, sinDueno } = avisosAlTerminar(nombre, {
      ...lote, rotas: lote.rotas ?? 0,
      apartados: apartados.map((a): Lugar => ({ id: a.id, clienteId: a.cliente_id, turno: a.turno, estado: a.estado })),
    }, pedidos.map((p) => p.cliente_id));
    for (const a of [...listas, ...sinDueno])
      await c.query("INSERT INTO avisos (cliente_id, texto, pieza_id, creado_en) SELECT ?, ?, ?, registrado_en FROM eventos_paso WHERE id = ?",
        [a.clienteId, a.texto, piezaId, nuevo.id]);
    if (sinDueno.length)
      await c.query("UPDATE avisos_pedidos SET estado = 'avisado' WHERE pieza_id = ? AND cliente_id IN (?)", [piezaId, sinDueno.map((a) => a.clienteId)]);
  }
  if (accion === "retirar") {
    // Solo los que creó el evento anulado, y a quienes habían pedido se les vuelve a deber el suyo.
    await c.query(
      `UPDATE avisos_pedidos SET estado = 'pendiente' WHERE pieza_id = ? AND estado = 'avisado'
          AND cliente_id IN (SELECT cliente_id FROM avisos WHERE pieza_id = ? AND texto = ? AND ${DEL_EVENTO})`,
      [piezaId, piezaId, textoSinDueno(nombre), nuevo.anulaId]);
    await c.query(`DELETE FROM avisos WHERE pieza_id = ? AND texto IN (?, ?) AND ${DEL_EVENTO}`,
      [piezaId, textoLista(nombre), textoSinDueno(nombre), nuevo.anulaId]);
  }
}

/** Dentro de la transacción que mueve la fila: cada quien se entera de por qué perdió o ganó su lugar. */
export async function avisarCambios(c: PoolConnection, loteId: number, cambios: Cambio[]): Promise<void> {
  if (!cambios.length) return;
  const [filas] = await c.query<RowDataPacket[]>(
    `SELECT a.id, a.cliente_id, a.turno, p.id AS pieza_id, p.nombre
       FROM apartados a JOIN lotes l ON l.id = a.lote_id JOIN piezas p ON p.id = l.pieza_id
      WHERE a.lote_id = ? AND a.id IN (?) ORDER BY a.turno`, [loteId, cambios.map((m) => m.id)]);
  const avisos = filas.flatMap((f): AvisoNuevo[] => {
    const texto = textoDeCambio(f.nombre, f.turno, cambios.find((m) => m.id === f.id)!);
    return texto === null ? [] : [{ clienteId: f.cliente_id, texto }];
  });
  if (filas.length) await guardar(c, filas[0].pieza_id, avisos);
}

export function almacenAvisosMysql(pool: Pool): AlmacenAvisos {
  const almacen: AlmacenAvisos = {
    async pedir(piezaId, quien) {
      // Sin bloquear a la persona: el aviso de la última quema también la usa, y se esperarían uno al otro.
      const c = await pool.getConnection();
      try {
        await c.beginTransaction();
        const [[pieza]] = await c.query<RowDataPacket[]>(
          `SELECT p.nombre, t.espacio_id FROM piezas p JOIN talleres t ON t.id = p.taller_id
            WHERE p.id = ? AND p.estado = 'publicada'`, [piezaId]);
        if (!pieza) {
          await c.rollback();
          return "no-hay-pieza";
        }
        let id: number, clave: string;
        if ("clave" in quien) {
          const [[cliente]] = await c.query<RowDataPacket[]>(
            "SELECT id FROM clientes WHERE clave_privada = ? AND espacio_id = ?", [quien.clave, pieza.espacio_id]);
          if (!cliente) {
            await c.rollback();
            return "no-hay-cliente";
          }
          [id, clave] = [cliente.id, quien.clave];
        } else {
          clave = randomBytes(16).toString("hex");
          const [alta] = await c.query<ResultSetHeader>(
            "INSERT INTO clientes (espacio_id, apodo, clave_privada) VALUES (?, ?, ?)", [pieza.espacio_id, quien.apodo, clave]);
          id = alta.insertId;
        }
        const [[previo]] = await c.query<RowDataPacket[]>(
          "SELECT estado FROM avisos_pedidos WHERE cliente_id = ? AND pieza_id = ?", [id, piezaId]);
        // Quien ya recibió su aviso puede pedir otro: su renglón vuelve a quedar pendiente.
        await c.query(
          "INSERT INTO avisos_pedidos (cliente_id, pieza_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE estado = 'pendiente'", [id, piezaId]);
        await c.commit();
        return { clave, pieza: pieza.nombre, repetido: previo?.estado === "pendiente" };
      } catch (e) {
        await c.rollback().catch(() => undefined);
        throw e;
      } finally {
        c.release();
      }
    },
  };
  return {
    // Varios toques a la vez sobre el mismo renglón: MySQL cancela uno sin guardar nada y pide repetirlo.
    async pedir(piezaId, quien) {
      for (let intento = 1; ; intento++) {
        try {
          return await almacen.pedir(piezaId, quien);
        } catch (e) {
          if ((e as { code?: string }).code !== "ER_LOCK_DEADLOCK" || intento === 5) throw e;
        }
      }
    },
  };
}
