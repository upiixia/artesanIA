import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import type { EventoPaso } from "../../../shared/reglas/reglas.js";
import type { Cambio, Lote, Lugar } from "../fila/reglas.js";
import { avisarCambios } from "./consultas-avisos.js";

/**
 * Cuántos lugares del lote `l` no se apartan. Es `lugares - paraApartar()` de fila/reglas.ts, en SQL: apartar y la
 * página de la pieza cuentan igual que la fila.
 */
export const NO_SE_APARTAN = "LEAST(l.lugares, l.guardados_puesto + GREATEST(l.guardados_rotura, l.rotas))";

/** Lo que hace falta para mover la fila. Trae la clave del taller: nunca se envía tal cual. */
export type LoteDeFila = Omit<Lote, "apartados"> & {
  id: number;
  estado: "abierto" | "cerrado" | "entregado";
  claveMaestro: string;
  pasoLimite: string | null;
  pasos: string[];
  eventos: EventoPaso[];
  apartados: (Lugar & { apodo: string })[];
};

/** Lo que se guarda junto: el total de rotas, si cambió, y los renglones de `apartados` que se mueven. */
export type Movimiento = { rotas?: number; cambios: Cambio[] };

export interface AlmacenFila {
  lote(id: number): Promise<LoteDeFila | null>;
  /** Con el lote bloqueado, lee su estado y guarda lo que diga `decidir`. Si lanza, no se guarda nada. Devuelve cómo quedó. */
  mover(id: number, decidir: (lote: LoteDeFila) => Movimiento): Promise<{ lote: LoteDeFila; cambios: Cambio[] } | null>;
}

async function leer(db: Pool | PoolConnection, id: number, bloquear = false): Promise<LoteDeFila | null> {
  const buscar = async (sql: string, valor: number) => (await db.query<RowDataPacket[]>(sql, [valor]))[0];
  const [l] = await buscar(
    `SELECT l.id, l.estado, l.lugares, l.guardados_puesto, l.guardados_rotura, l.rotas, l.paso_limite, l.proceso_id, t.clave_maestro
       FROM lotes l JOIN talleres t ON t.id = l.taller_id WHERE l.id = ?${bloquear ? " FOR UPDATE OF l" : ""}`, id);
  if (!l) return null;
  const pasos = await buscar("SELECT slug FROM pasos WHERE proceso_id = ? ORDER BY orden, id", l.proceso_id);
  const eventos = await buscar("SELECT id, paso_id, tipo, anula_id, ocurrio_en FROM eventos_paso WHERE lote_id = ? ORDER BY id", id);
  const apartados = await buscar(
    `SELECT a.id, a.cliente_id, a.turno, a.estado, c.apodo FROM apartados a JOIN clientes c ON c.id = a.cliente_id
      WHERE a.lote_id = ? ORDER BY a.turno`, id);
  return {
    id: l.id, estado: l.estado, claveMaestro: l.clave_maestro, pasoLimite: l.paso_limite,
    lugares: l.lugares, guardadosPuesto: l.guardados_puesto, guardadosRotura: l.guardados_rotura, rotas: l.rotas,
    pasos: pasos.map((p) => p.slug),
    eventos: eventos.map((e) => ({ id: e.id, pasoId: e.paso_id, tipo: e.tipo, anulaId: e.anula_id ?? undefined, ocurrioEn: e.ocurrio_en })),
    apartados: apartados.map((a) => ({ id: a.id, clienteId: a.cliente_id, turno: a.turno, estado: a.estado, apodo: a.apodo })),
  };
}

export function almacenFilaMysql(pool: Pool): AlmacenFila {
  return {
    lote: (id) => leer(pool, id),

    async mover(id, decidir) {
      const c = await pool.getConnection();
      try {
        await c.beginTransaction();
        // Lo primero de la transacción es el candado: lo que se lee después ya incluye lo que guardó quien iba antes.
        const lote = await leer(c, id, true);
        if (!lote) {
          await c.rollback();
          return null;
        }
        const { rotas = lote.rotas, cambios } = decidir(lote);
        if (rotas !== lote.rotas) await c.query("UPDATE lotes SET rotas = ? WHERE id = ?", [rotas, id]);
        for (const m of cambios)
          await c.query("UPDATE apartados SET estado = ?, resultado = ? WHERE id = ? AND lote_id = ?", [m.estado, m.resultado, m.id, id]);
        await avisarCambios(c, id, cambios);
        await c.commit();
        const nuevos = new Map(cambios.map((m) => [m.id, m.estado]));
        return { lote: { ...lote, rotas, apartados: lote.apartados.map((a) => ({ ...a, estado: nuevos.get(a.id) ?? a.estado })) }, cambios };
      } catch (e) {
        await c.rollback().catch(() => undefined);
        throw e;
      } finally {
        c.release();
      }
    },
  };
}
