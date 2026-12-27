import type { Router } from "express";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Pool } from "mysql2/promise";
import { crearApp } from "./app.js";
import { almacenMysql, crearPool } from "./db/conexion.js";

const aqui = path.dirname(fileURLToPath(import.meta.url));

// Cada archivo de rutas/ exporta por defecto (deps) => Router. Se montan solos bajo /api.
async function cargarRutas(deps: { pool: Pool | null }): Promise<Router[]> {
  const dir = path.join(aqui, "rutas");
  if (!existsSync(dir)) return [];
  const archivos = readdirSync(dir).filter((a) => a.endsWith(".js")).sort();
  return Promise.all(
    archivos.map(async (a) => (await import(pathToFileURL(path.join(dir, a)).href)).default(deps) as Router),
  );
}

const pool = crearPool(process.env.DATABASE_URL);
const dirWeb = path.resolve(aqui, "../../web/dist");
const app = crearApp({
  almacen: pool ? almacenMysql(pool) : null,
  dirWeb: existsSync(dirWeb) ? dirWeb : null,
  rutas: await cargarRutas({ pool }),
});

const puerto = Number(process.env.PORT) || 3000;
app.listen(puerto, () => {
  console.log(`ArtesanIA en el puerto ${puerto} · base de datos: ${pool ? "configurada" : "falta DATABASE_URL"}`);
});
