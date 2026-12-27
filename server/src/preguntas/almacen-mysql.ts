import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { AlmacenPreguntas, Contexto, Pregunta } from "./almacen.js";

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
      const c = await pool.getConnection();
      try {
        await c.beginTransaction();
        // Candado en la pieza, antes de leer nada: dos altas de la misma pieza pasan una tras otra.
        const [pieza] = await filas(c,
          "SELECT z.id FROM procesos p JOIN piezas z ON z.id = p.pieza_id WHERE p.id = ? FOR UPDATE OF z", procesoId);
        if (!pieza) {
          await c.rollback();
          return [];
        }
        const nuevas: Pregunta[] = [];
        for (const n of decidir(await deLaPieza(c, pieza.id))) {
          const [r] = await c.query<ResultSetHeader>(
            "INSERT INTO preguntas (proceso_id, texto, fuente_titulo, fuente_url) VALUES (?, ?, ?, ?)",
            [procesoId, n.texto, n.fuenteTitulo, n.fuenteUrl],
          );
          nuevas.push({ ...n, id: r.insertId, procesoId, respuesta: null, estado: "pendiente" });
        }
        await c.commit();
        return nuevas;
      } catch (e) {
        await c.rollback().catch(() => undefined);
        throw e;
      } finally {
        c.release();
      }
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
      await pool.query("UPDATE preguntas SET estado = ?, respuesta = ? WHERE id = ? AND estado = 'pendiente'", [estado, respuesta, id]);
      const [f] = await filas(pool, `SELECT ${COLUMNAS} FROM preguntas q WHERE q.id = ?`, id);
      return f ? aPregunta(f) : null;
    },
  };
}
