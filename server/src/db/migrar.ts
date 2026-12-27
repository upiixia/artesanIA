import type { Pool, RowDataPacket } from "mysql2/promise";
import { migraciones as todas, type Migracion } from "./migraciones/indice.js";

const CANDADO = "artesania_migrar";

/**
 * Aplica las migraciones pendientes, en orden. Devuelve los nombres de las que aplicó.
 * Correrla dos veces no hace nada la segunda vez; si varios procesos arrancan juntos, un candado
 * de MySQL (GET_LOCK) deja pasar a uno y los demás esperan y encuentran todo hecho.
 */
export async function migrar(pool: Pool, migraciones: Migracion[] = todas): Promise<string[]> {
  const conexion = await pool.getConnection();
  try {
    const [candado] = await conexion.query<RowDataPacket[]>("SELECT GET_LOCK(?, 30) AS tomado", [CANDADO]);
    if (candado[0].tomado !== 1) throw new Error("No se pudo tomar el candado de migraciones en 30 segundos.");
    try {
      await conexion.query(
        `CREATE TABLE IF NOT EXISTS migraciones (
           nombre VARCHAR(80) NOT NULL PRIMARY KEY,
           aplicada_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
      );
      const [filas] = await conexion.query<RowDataPacket[]>("SELECT nombre FROM migraciones");
      const hechas = new Set(filas.map((f) => f.nombre as string));
      const aplicadas: string[] = [];
      for (const m of migraciones) {
        if (hechas.has(m.nombre)) continue;
        for (const sentencia of m.sentencias) await conexion.query(sentencia);
        await conexion.query("INSERT INTO migraciones (nombre) VALUES (?)", [m.nombre]);
        aplicadas.push(m.nombre);
      }
      return aplicadas;
    } finally {
      await conexion.query("SELECT RELEASE_LOCK(?)", [CANDADO]);
    }
  } finally {
    conexion.release();
  }
}
