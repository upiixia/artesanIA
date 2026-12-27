import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { seCierraCon, type AlmacenPreguntas, type Contexto, type Pregunta } from "./almacen.js";

const COLUMNAS = "q.id, q.proceso_id, q.texto, q.fuente_titulo, q.fuente_url, q.respuesta, q.estado";

const aPregunta = (f: RowDataPacket): Pregunta => ({
  id: f.id,
  procesoId: f.proceso_id,
  texto: f.texto,
  fuenteTitulo: f.fuente_titulo,
  fuenteUrl: f.fuente_url,
  respuesta: f.respuesta,
  estado: f.estado,
});

async function filas(db: Pool | PoolConnection, sql: string, valor: number | string) {
  return (await db.query<RowDataPacket[]>(sql, [valor]))[0];
}

const deLaPieza = async (db: Pool | PoolConnection, piezaId: number) =>
  (await filas(db,
    `SELECT ${COLUMNAS} FROM preguntas q JOIN procesos p ON p.id = q.proceso_id WHERE p.pieza_id = ? ORDER BY q.id`,
    piezaId,
  )).map(aPregunta);

/**
 * Corre `usar` en una transacción con la pieza del proceso bloqueada: altas y respuestas de una pieza pasan una
 * tras otra. La pieza se averigua ANTES de empezar y el candado es la primera sentencia: en REPEATABLE READ,
 * cualquier lectura previa fijaría la foto antes de esperar y no se vería lo que guardó quien iba antes.
 * Devuelve null si el proceso no existe.
 */
async function conLaPieza<T>(pool: Pool, procesoId: number, usar: (c: PoolConnection, piezaId: number) => Promise<T>) {
  const [proceso] = await filas(pool, "SELECT pieza_id FROM procesos WHERE id = ?", procesoId);
  if (!proceso) return null;
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    await filas(c, "SELECT id FROM piezas WHERE id = ? FOR UPDATE", proceso.pieza_id);
    const hecho = await usar(c, proceso.pieza_id);
    await c.commit();
    return hecho;
  } catch (e) {
    await c.rollback().catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}

/** Las preguntas en MySQL 8 (tabla `preguntas` de 001-tablas). */
export function almacenPreguntasMysql(pool: Pool): AlmacenPreguntas {
  return {
    async contexto(procesoId): Promise<Contexto | null> {
      const [p] = await filas(pool,
        `SELECT p.pieza_id, p.estado, p.relato, t.oficio, t.localidad, t.clave_maestro
           FROM procesos p JOIN piezas z ON z.id = p.pieza_id JOIN talleres t ON t.id = z.taller_id WHERE p.id = ?`,
        procesoId);
      if (!p) return null;
      const pasos = await filas(pool, "SELECT titulo, cita FROM pasos WHERE proceso_id = ? ORDER BY orden, id", procesoId);
      return {
        procesoId,
        piezaId: p.pieza_id,
        estado: p.estado,
        relato: p.relato,
        pasos: pasos.map((s) => ({ titulo: s.titulo, cita: s.cita })),
        oficio: p.oficio,
        localidad: p.localidad,
        claveMaestro: p.clave_maestro,
      };
    },

    deLaPieza: (piezaId) => deLaPieza(pool, piezaId),

    async deProceso(procesoId) {
      return (await filas(pool, `SELECT ${COLUMNAS} FROM preguntas q WHERE q.proceso_id = ? ORDER BY q.id`, procesoId)).map(aPregunta);
    },

    async agregar(procesoId, decidir) {
      const hechas = await conLaPieza(pool, procesoId, async (c, piezaId) => {
        const nuevas: Pregunta[] = [];
        for (const n of decidir(await deLaPieza(c, piezaId))) {
          const [r] = await c.query<ResultSetHeader>(
            "INSERT INTO preguntas (proceso_id, texto, fuente_titulo, fuente_url) VALUES (?, ?, ?, ?)",
            [procesoId, n.texto, n.fuenteTitulo, n.fuenteUrl],
          );
          nuevas.push({ ...n, id: r.insertId, procesoId, respuesta: null, estado: "pendiente" });
        }
        return nuevas;
      });
      return hechas ?? [];
    },

    async esClaveDeTaller(clave) {
      return (await filas(pool, "SELECT 1 FROM talleres WHERE clave_maestro = ?", clave)).length > 0;
    },

    async pregunta(id) {
      const [f] = await filas(pool,
        `SELECT ${COLUMNAS}, t.clave_maestro FROM preguntas q JOIN procesos p ON p.id = q.proceso_id
           JOIN piezas z ON z.id = p.pieza_id JOIN talleres t ON t.id = z.taller_id WHERE q.id = ?`,
        id);
      return f ? { ...aPregunta(f), claveMaestro: f.clave_maestro } : null;
    },

    async contestar(id, { estado, respuesta }) {
      const [pedida] = await filas(pool, "SELECT proceso_id FROM preguntas WHERE id = ?", id);
      if (!pedida) return null;
      return conLaPieza(pool, pedida.proceso_id, async (c, piezaId) => {
        const dePieza = await deLaPieza(c, piezaId);
        const q = dePieza.find((p) => p.id === id);
        if (!q || q.estado !== "pendiente") return q ?? null;
        const ids = [q.id, ...dePieza.filter((p) => p.id !== q.id && seCierraCon(q, p)).map((p) => p.id)];
        await c.query("UPDATE preguntas SET estado = ?, respuesta = ? WHERE id IN (?) AND estado = 'pendiente'", [estado, respuesta, ids]);
        return { ...q, estado, respuesta };
      });
    },
  };
}
