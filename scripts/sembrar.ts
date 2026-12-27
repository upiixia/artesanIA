// Crea un espacio de presentación con su copia de la demo y enseña sus claves.
// Uso: DATABASE_URL=... npx tsx scripts/sembrar.ts
import { randomBytes } from "node:crypto";
import type { ResultSetHeader } from "mysql2/promise";
import { crearPool } from "../server/src/db/conexion.js";
import { migrar } from "../server/src/db/migrar.js";
import { sembrar } from "../server/src/db/sembrar.js";
import { sembrarBiblioteca } from "../server/src/db/sembrar-biblioteca.js";

const pool = crearPool(process.env.DATABASE_URL);
if (!pool) {
  console.error("Falta la variable DATABASE_URL.");
  process.exit(1);
}
try {
  await migrar(pool);
  const conexion = await pool.getConnection();
  try {
    await sembrarBiblioteca(conexion);
  } finally {
    conexion.release();
  }

  const clave = randomBytes(16).toString("hex");
  const [espacio] = await pool.query<ResultSetHeader>("INSERT INTO espacios (clave, tipo) VALUES (?, 'presentacion')", [clave]);
  try {
    const s = await sembrar(pool, espacio.insertId);
    console.log(`Espacio de presentación ${espacio.insertId} (Ejemplo ficticio)`);
    console.log(`  clave del espacio: ${clave}`);
    console.log(`  clave del taller:  ${s.claveMaestro}`);
    for (const c of s.clientes) console.log(`  clave de ${c.apodo}: ${c.clavePrivada}`);
  } catch (e) {
    await pool.query("DELETE FROM espacios WHERE id = ?", [espacio.insertId]); // no dejar un espacio vacío
    throw e;
  }
} finally {
  await pool.end();
}
