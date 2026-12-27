import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";

export type Encargo = {
  tipo: string;
  entrada: unknown;
  /** Lo que lo hace único, por ejemplo `dibujar:3:tina-de-esmalte`. Repetirla no encola otro. 190 caracteres como máximo. */
  llaveUnica: string;
};
/** `intentos` cuenta este. También sirve de comprobante: quien se pasó del vencimiento ya no puede cerrar el trabajo. */
export type Trabajo = { id: number; tipo: string; entrada: unknown; intentos: number };

export type AlTomar = {
  /** Solo los tipos que quien toma sabe hacer. */
  tipos: string[];
  /** Cuántos puede haber en curso, contando los de todos. */
  maximo: number;
  venceMs: number;
  maximoIntentos: number;
};

export interface Cola {
  /** false: ya había uno con esa llave. */
  encolar(encargo: Encargo): Promise<boolean>;
  /** El siguiente en orden, o uno que se quedó a medias y ya venció. null: no hay, o ya hay `maximo` en curso. */
  tomar(opciones: AlTomar): Promise<Trabajo | null>;
  terminar(trabajo: Trabajo): Promise<void>;
  /** `reintentar`: vuelve a la fila. Si no, queda como fallido. */
  fallar(trabajo: Trabajo, error: string, reintentar: boolean): Promise<void>;
}

export const VENCIDO = "Se quedó a medias demasiadas veces";

type Fila = RowDataPacket & { id: number; tipo: string; entrada: string; intentos: number };

export function colaMysql(pool: Pool): Cola {
  // Un candado con nombre, propio de esta base: sin él, dos que toman a la vez podrían pasarse del máximo.
  async function conCandado<T>(usar: (c: PoolConnection) => Promise<T>): Promise<T> {
    const conexion = await pool.getConnection();
    const nombre = "CONCAT(LEFT(DATABASE(), 40), '_trabajos')";
    try {
      const [[{ tomado }]] = await conexion.query<RowDataPacket[]>(`SELECT GET_LOCK(${nombre}, 5) AS tomado`);
      if (tomado !== 1) throw new Error("No se pudo tomar el candado de los trabajos en 5 segundos");
      try {
        return await usar(conexion);
      } finally {
        await conexion.query(`SELECT RELEASE_LOCK(${nombre})`);
      }
    } finally {
      conexion.release();
    }
  }

  return {
    async encolar({ tipo, entrada, llaveUnica }) {
      try {
        await pool.query("INSERT INTO trabajos (tipo, entrada, llave_unica) VALUES (?, ?, ?)", [
          tipo, JSON.stringify(entrada), llaveUnica,
        ]);
        return true;
      } catch (e) {
        if ((e as { code?: string }).code === "ER_DUP_ENTRY") return false;
        throw e;
      }
    },

    tomar: ({ tipos, maximo, venceMs, maximoIntentos }) =>
      conCandado(async (c) => {
        if (!tipos.length) return null;
        await c.beginTransaction();
        try {
          const [[{ enCurso }]] = await c.query<RowDataPacket[]>(
            "SELECT COUNT(*) AS enCurso FROM trabajos WHERE estado = 'tomado' AND tomado_hasta > NOW(3)",
          );
          let trabajo: Trabajo | null = null;
          if (enCurso < maximo) {
            // Uno que se cae siempre a la mitad no puede ocupar la fila para siempre.
            await c.query(
              `UPDATE trabajos SET estado = 'fallido', tomado_hasta = NULL, error = ?
                WHERE estado = 'tomado' AND tomado_hasta <= NOW(3) AND intentos >= ?`,
              [VENCIDO, maximoIntentos],
            );
            const [[f]] = await c.query<Fila[]>(
              `SELECT id, tipo, CAST(entrada AS CHAR) AS entrada, intentos FROM trabajos
                WHERE tipo IN (?) AND (estado = 'pendiente' OR (estado = 'tomado' AND tomado_hasta <= NOW(3)))
                ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`,
              [tipos],
            );
            if (f) {
              await c.query(
                `UPDATE trabajos SET estado = 'tomado', intentos = intentos + 1,
                        tomado_hasta = NOW(3) + INTERVAL ? MICROSECOND WHERE id = ?`,
                [venceMs * 1000, f.id],
              );
              // Se pide como texto: mysql2 ya entrega leído el JSON, y así un texto no se distingue de su contenido.
              trabajo = { id: f.id, tipo: f.tipo, entrada: JSON.parse(f.entrada), intentos: f.intentos + 1 };
            }
          }
          await c.commit();
          return trabajo;
        } catch (e) {
          await c.rollback().catch(() => undefined);
          throw e;
        }
      }),

    async terminar({ id, intentos }) {
      await pool.query(
        `UPDATE trabajos SET estado = 'hecho', tomado_hasta = NULL, error = NULL
          WHERE id = ? AND estado = 'tomado' AND intentos = ?`,
        [id, intentos],
      );
    },

    async fallar({ id, intentos }, error, reintentar) {
      await pool.query(
        "UPDATE trabajos SET estado = ?, tomado_hasta = NULL, error = ? WHERE id = ? AND estado = 'tomado' AND intentos = ?",
        [reintentar ? "pendiente" : "fallido", error.slice(0, 2000), id, intentos],
      );
    },
  };
}
