import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import type { Almacen } from "../app.js";

/** Devuelve null si no hay DATABASE_URL: el servidor arranca igual y la API lo dice. */
export function crearPool(url: string | undefined): Pool | null {
  if (!url) return null;
  const pool = mysql.createPool({ uri: url, connectionLimit: 5, charset: "utf8mb4", timezone: "Z" });
  // `timezone` solo dice cómo se leen las fechas. Sin esto, las que pone la base (CURRENT_TIMESTAMP)
  // salen en la hora del servidor y se leen corridas.
  pool.pool.on("connection", (conexion) => conexion.query("SET time_zone = '+00:00'"));
  return pool;
}

/** Almacén de la página mínima: una tabla de prueba para comprobar lectura y escritura. */
export function almacenMysql(pool: Pool): Almacen {
  let lista: Promise<unknown> | null = null;
  const tabla = () =>
    (lista ??= pool
      .query(
        `CREATE TABLE IF NOT EXISTS registros_prueba (
           id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
           texto VARCHAR(200) NOT NULL,
           creado_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
      )
      .catch((e) => {
        lista = null; // se reintenta en la siguiente petición
        throw e;
      }));

  type Fila = RowDataPacket & { id: number; texto: string; creado_en: Date };
  const registro = (f: Fila) => ({ id: f.id, texto: f.texto, creadoEn: f.creado_en.toISOString() });

  return {
    async guardar(texto) {
      await tabla();
      const [r] = await pool.execute<ResultSetHeader>("INSERT INTO registros_prueba (texto) VALUES (?)", [texto]);
      const [filas] = await pool.execute<Fila[]>("SELECT id, texto, creado_en FROM registros_prueba WHERE id = ?", [r.insertId]);
      return registro(filas[0]);
    },
    async listar() {
      await tabla();
      const [filas] = await pool.query<Fila[]>("SELECT id, texto, creado_en FROM registros_prueba ORDER BY id DESC LIMIT 20");
      return filas.map(registro);
    },
  };
}
