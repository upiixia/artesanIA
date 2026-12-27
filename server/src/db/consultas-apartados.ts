import { randomBytes } from "node:crypto";
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { EventoPaso } from "../../../shared/reglas/reglas.js";
import { avisarCambios } from "./consultas-avisos.js";
import { NO_SE_APARTAN } from "./consultas-fila.js";

export type EstadoApartado = "en-fila" | "apartado" | "confirmado" | "cancelado" | "entregado";
export type Cliente = { id: number; apodo: string; clave: string };
export type Apartado = { id: number; turno: number; estado: EstadoApartado; cliente: Cliente; llave: string | null };

/** Lo que hace falta para decidir. No trae el costo ni nada privado del taller. */
export type LoteParaApartar = {
  id: number;
  estado: "abierto" | "cerrado" | "entregado";
  lugares: number;
  /** Los que no se apartan: los del puesto y los de rotura o, si ya son más, las piezas rotas. */
  guardados: number;
  pasoLimite: string | null;
  pasos: string[];
  eventos: EventoPaso[];
  /** Todos, también los cancelados, en orden de turno. */
  apartados: Apartado[];
};

/** El lote ya bloqueado: mientras se usa, nadie más aparta, cancela ni confirma en él. */
export interface LoteBloqueado {
  lote: LoteParaApartar;
  /** Solo encuentra clientes del mismo espacio que el lote. */
  clientePorClave(clave: string): Promise<Cliente | null>;
  crearCliente(apodo: string): Promise<Cliente>;
  agregar(apartado: Omit<Apartado, "id">): Promise<Apartado>;
  cambiarEstado(id: number, estado: EstadoApartado): Promise<void>;
}

export interface AlmacenApartados {
  /** Bloquea el lote y llama a `usar`. Si `usar` lanza, no se guarda nada. null: ese lote no existe. */
  conLote<T>(loteId: number, usar: (l: LoteBloqueado) => Promise<T>): Promise<T | null>;
  loteDelApartado(apartadoId: number): Promise<number | null>;
}

const aCliente = (f: RowDataPacket): Cliente => ({ id: f.id, apodo: f.apodo, clave: f.clave_privada });

async function leer(c: PoolConnection, l: RowDataPacket): Promise<LoteParaApartar> {
  const [pasos] = await c.query<RowDataPacket[]>("SELECT slug FROM pasos WHERE proceso_id = ? ORDER BY orden, id", [l.proceso_id]);
  const [eventos] = await c.query<RowDataPacket[]>(
    "SELECT id, paso_id, tipo, anula_id, ocurrio_en FROM eventos_paso WHERE lote_id = ? ORDER BY id", [l.id]);
  const [apartados] = await c.query<RowDataPacket[]>(
    `SELECT a.id AS apartado_id, a.turno, a.estado, a.llave_idempotencia, c.id, c.apodo, c.clave_privada
       FROM apartados a JOIN clientes c ON c.id = a.cliente_id WHERE a.lote_id = ? ORDER BY a.turno`, [l.id]);
  return {
    id: l.id, estado: l.estado, lugares: l.lugares, guardados: l.guardados, pasoLimite: l.paso_limite,
    pasos: pasos.map((p) => p.slug),
    eventos: eventos.map((e) => ({ id: e.id, pasoId: e.paso_id, tipo: e.tipo, anulaId: e.anula_id ?? undefined, ocurrioEn: e.ocurrio_en })),
    apartados: apartados.map((a) => ({
      id: a.apartado_id, turno: a.turno, estado: a.estado, llave: a.llave_idempotencia, cliente: aCliente(a),
    })),
  };
}

export function almacenApartadosMysql(pool: Pool): AlmacenApartados {
  return {
    async conLote(loteId, usar) {
      const c = await pool.getConnection();
      try {
        await c.beginTransaction();
        // Lo primero de la transacción es el candado: lo que se lee después ya incluye lo que guardó quien iba antes.
        const [[l]] = await c.query<RowDataPacket[]>(
          `SELECT l.id, l.taller_id, l.proceso_id, l.estado, l.lugares, ${NO_SE_APARTAN} AS guardados, l.paso_limite
             FROM lotes l WHERE l.id = ? FOR UPDATE`, [loteId]);
        if (!l) {
          await c.rollback();
          return null;
        }
        const [[{ espacio_id: espacioId }]] = await c.query<RowDataPacket[]>("SELECT espacio_id FROM talleres WHERE id = ?", [l.taller_id]);
        const resultado = await usar({
          lote: await leer(c, l),
          async clientePorClave(clave) {
            const [[f]] = await c.query<RowDataPacket[]>(
              "SELECT id, apodo, clave_privada FROM clientes WHERE clave_privada = ? AND espacio_id = ?", [clave, espacioId]);
            return f ? aCliente(f) : null;
          },
          async crearCliente(apodo) {
            const clave = randomBytes(16).toString("hex");
            const [r] = await c.query<ResultSetHeader>(
              "INSERT INTO clientes (espacio_id, apodo, clave_privada) VALUES (?, ?, ?)", [espacioId, apodo, clave]);
            return { id: r.insertId, apodo, clave };
          },
          async agregar(a) {
            const [r] = await c.query<ResultSetHeader>(
              "INSERT INTO apartados (lote_id, cliente_id, turno, estado, llave_idempotencia) VALUES (?, ?, ?, ?, ?)",
              [loteId, a.cliente.id, a.turno, a.estado, a.llave]);
            return { id: r.insertId, ...a };
          },
          async cambiarEstado(id, estado) {
            await c.query("UPDATE apartados SET estado = ? WHERE id = ? AND lote_id = ?", [estado, id, loteId]);
            // Sube de la fila porque otra persona canceló: tiene que saberlo para poder confirmar.
            if (estado === "apartado") await avisarCambios(c, loteId, [{ id, estado, resultado: null }]);
          },
        });
        await c.commit();
        return resultado;
      } catch (e) {
        await c.rollback().catch(() => undefined);
        throw e;
      } finally {
        c.release();
      }
    },

    async loteDelApartado(apartadoId) {
      const [[f]] = await pool.query<RowDataPacket[]>("SELECT lote_id FROM apartados WHERE id = ?", [apartadoId]);
      return f ? f.lote_id : null;
    },
  };
}
