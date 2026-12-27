import type { Router } from "express";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Pool } from "mysql2/promise";
import { crearApp, esArchivoDeRuta } from "./app.js";
import { almacenMysql, crearPool } from "./db/conexion.js";

const aqui = path.dirname(fileURLToPath(import.meta.url));

// La raíz del repo es la carpeta más cercana hacia arriba con package.json:
// así da igual si esto corre compilado (server/dist/server/src) o desde el código.
function raizDelRepo(desde: string): string {
  let dir = desde;
  while (!existsSync(path.join(dir, "package.json"))) {
    const arriba = path.dirname(dir);
    if (arriba === dir) return desde;
    dir = arriba;
  }
  return dir;
}

// Cada archivo de rutas/ exporta por defecto (deps) => Router. Se montan solos bajo /api.
async function cargarRutas(deps: { pool: Pool | null }): Promise<Router[]> {
  const dir = path.join(aqui, "rutas");
  if (!existsSync(dir)) return [];
  const archivos = readdirSync(dir).filter(esArchivoDeRuta).sort();
  return Promise.all(
    archivos.map(async (a) => {
      const modulo = await import(pathToFileURL(path.join(dir, a)).href);
      if (typeof modulo.default !== "function")
        throw new Error(`rutas/${a} debe exportar por defecto una función (deps) => Router`);
      return modulo.default(deps) as Router;
    }),
  );
}

const pool = crearPool(process.env.DATABASE_URL);
const dirWeb = path.join(raizDelRepo(aqui), "web", "dist");
const app = crearApp({
  almacen: pool ? almacenMysql(pool) : null,
  dirWeb: existsSync(dirWeb) ? dirWeb : null,
  rutas: await cargarRutas({ pool }),
});

const puerto = Number(process.env.PORT) || 3000;
// Express 5 llama a este callback también cuando el puerto no se pudo abrir.
app.listen(puerto, (e?: Error) => {
  if (e) {
    console.error(`No se pudo abrir el puerto ${puerto}: ${e.message}`);
    process.exit(1);
  }
  console.log(`ArtesanIA en el puerto ${puerto} · base de datos: ${pool ? "configurada" : "falta DATABASE_URL"}`);
});
