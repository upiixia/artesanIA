// Uso: DATABASE_URL=... npx tsx scripts/migrar.ts
import { crearPool } from "../server/src/db/conexion.js";
import { migrar } from "../server/src/db/migrar.js";

const pool = crearPool(process.env.DATABASE_URL);
if (!pool) {
  console.error("Falta la variable DATABASE_URL.");
  process.exit(1);
}
try {
  const aplicadas = await migrar(pool);
  console.log(aplicadas.length ? `Migraciones aplicadas: ${aplicadas.join(", ")}` : "No había migraciones pendientes.");
} finally {
  await pool.end();
}
