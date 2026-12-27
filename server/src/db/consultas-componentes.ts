import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { z } from "zod";
import type { Escena as EsquemaEscena } from "../../../shared/contratos/proceso.js";

export type Escena = z.infer<typeof EsquemaEscena>;
export type Estado = "borrador" | "aprobado" | "descartado";

/** Un renglón de `componentes`. `espacioId` null: biblioteca común. `datos` sin validar. */
export type FilaComponente = {
  id: number;
  slug: string;
  origen: "base" | "ia";
  estado: Estado;
  espacioId: number | null;
  datos: unknown;
};

export type ProcesoDibujado = { id: number; piezaId: number; escenas: Escena[] };

export interface AlmacenComponentes {
  /** El espacio del taller que tiene esa clave; null si ninguno la tiene. */
  espacioDeClave(clave: string): Promise<number | null>;
  /** Los procesos de las piezas del espacio, del más viejo al más nuevo. */
  procesos(espacioId: number): Promise<ProcesoDibujado[]>;
  /** Los renglones comunes y del espacio con esos slugs. */
  porSlugs(espacioId: number, slugs: string[]): Promise<FilaComponente[]>;
  /**
   * Con candado, busca el componente `id` (común o del espacio). Si el espacio ya tiene su renglón con ese slug,
   * `decidir` recibe ese. El estado que devuelva se guarda solo en el espacio: un renglón común se copia, nunca se
   * cambia. null: no se guarda nada. Si lanza, tampoco. Devuelve cómo quedó, o null si el espacio no ve ese `id`.
   */
  decidir(espacioId: number, id: number, decidir: (vigente: FilaComponente) => Estado | null): Promise<FilaComponente | null>;
}

const COLUMNAS = "id, slug, origen, estado, espacio_id, datos";
/** Los que ve un espacio: la biblioteca común y los suyos. */
const VISIBLES = "(espacio_id IS NULL OR espacio_id = ?)";

const comoObjeto = (valor: unknown) => (typeof valor === "string" ? JSON.parse(valor) : valor);
const aFila = (f: RowDataPacket): FilaComponente => ({
  id: f.id, slug: f.slug, origen: f.origen, estado: f.estado, espacioId: f.espacio_id, datos: comoObjeto(f.datos),
});

async function filas(db: Pool | PoolConnection, donde: string, valores: unknown[]): Promise<FilaComponente[]> {
  const [r] = await db.query<RowDataPacket[]>(`SELECT ${COLUMNAS} FROM componentes WHERE ${donde}`, valores);
  return r.map(aFila);
}

export function almacenComponentesMysql(pool: Pool): AlmacenComponentes {
  return {
    async espacioDeClave(clave) {
      const [r] = await pool.query<RowDataPacket[]>("SELECT espacio_id, clave_maestro FROM talleres WHERE clave_maestro = ?", [clave]);
      // La base compara sin distinguir mayúsculas; la clave tiene que ser exacta.
      return r[0]?.clave_maestro === clave ? r[0].espacio_id : null;
    },

    async procesos(espacioId) {
      const [r] = await pool.query<RowDataPacket[]>(
        `SELECT pr.id, pr.pieza_id, s.escena FROM procesos pr
           JOIN piezas p ON p.id = pr.pieza_id JOIN talleres t ON t.id = p.taller_id
           LEFT JOIN pasos s ON s.proceso_id = pr.id
          WHERE t.espacio_id = ? ORDER BY pr.id, s.orden, s.id`,
        [espacioId],
      );
      const procesos = new Map<number, ProcesoDibujado>();
      for (const f of r) {
        const proceso: ProcesoDibujado = procesos.get(f.id) ?? { id: f.id, piezaId: f.pieza_id, escenas: [] };
        procesos.set(f.id, proceso);
        if (f.escena !== null) proceso.escenas.push(comoObjeto(f.escena) as Escena);
      }
      return [...procesos.values()];
    },

    porSlugs: async (espacioId, slugs) =>
      slugs.length ? filas(pool, `slug IN (?) AND ${VISIBLES}`, [slugs, espacioId]) : [],

    async decidir(espacioId, id, decidir) {
      const c = await pool.getConnection();
      try {
        await c.beginTransaction();
        // Lo primero es el candado del espacio: dos toques van uno después del otro y el segundo ya ve lo guardado.
        await c.query("SELECT id FROM espacios WHERE id = ? FOR UPDATE", [espacioId]);
        const [pedida] = await filas(c, `id = ? AND ${VISIBLES}`, [id, espacioId]);
        if (!pedida) {
          await c.rollback();
          return null;
        }
        const [propia] = await filas(c, "espacio_id = ? AND slug = ?", [espacioId, pedida.slug]);
        let vigente = propia ?? pedida;
        const estado = decidir(vigente);
        if (estado) {
          if (vigente.espacioId === null) {
            const [r] = await c.query<ResultSetHeader>(
              `INSERT INTO componentes (slug, tipo, etiquetas, datos, origen, estado, espacio_id)
               SELECT slug, tipo, etiquetas, datos, origen, ?, ? FROM componentes WHERE id = ?`,
              [estado, espacioId, vigente.id],
            );
            vigente = { ...vigente, id: r.insertId, espacioId, estado };
          } else {
            await c.query("UPDATE componentes SET estado = ? WHERE id = ?", [estado, vigente.id]);
            vigente = { ...vigente, estado };
          }
        }
        await c.commit();
        return vigente;
      } catch (e) {
        await c.rollback().catch(() => undefined);
        throw e;
      } finally {
        c.release();
      }
    },
  };
}
