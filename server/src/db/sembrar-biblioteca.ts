import { BIBLIOTECA, type Componente } from "../../../biblioteca/indice.js";

/** Lo que se usa de una conexión de mysql2 (`await pool.getConnection()`). */
export interface Conexion {
  query(sql: string, valores?: unknown[]): Promise<[unknown, unknown]>;
  beginTransaction(): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
}

/**
 * Guarda la biblioteca base en `componentes`, común a todos los espacios (espacio_id vacío). Repetirla
 * actualiza los dibujos. El índice único no evita duplicados aquí, porque para MySQL dos NULL son distintos:
 * por eso se consulta primero, dentro de la misma transacción.
 */
export async function sembrarBiblioteca(conexion: Conexion, componentes: readonly Componente[] = BIBLIOTECA) {
  await conexion.beginTransaction();
  try {
    const [filas] = await conexion.query("SELECT slug, origen FROM componentes WHERE espacio_id IS NULL FOR UPDATE");
    const hay = new Map((filas as { slug: string; origen: string }[]).map((f) => [f.slug, f.origen]));
    let nuevos = 0, actualizados = 0;
    for (const c of componentes) {
      const valores = [c.tipo, JSON.stringify(c.etiquetas), JSON.stringify(c)];
      if (!hay.has(c.slug)) {
        await conexion.query(
          "INSERT INTO componentes (slug, tipo, etiquetas, datos, origen, estado, espacio_id) VALUES (?, ?, ?, ?, 'base', 'aprobado', NULL)",
          [c.slug, ...valores],
        );
        nuevos++;
      } else if (hay.get(c.slug) === "base") {
        await conexion.query(
          "UPDATE componentes SET tipo = ?, etiquetas = ?, datos = ?, estado = 'aprobado' WHERE espacio_id IS NULL AND origen = 'base' AND slug = ?",
          [...valores, c.slug],
        );
        actualizados++;
      }
    }
    await conexion.commit();
    return { nuevos, actualizados };
  } catch (e) {
    await conexion.rollback();
    throw e;
  }
}
