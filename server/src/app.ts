import express, { type Express, type NextFunction, type Request, type Response, type Router } from "express";
import { readFileSync } from "node:fs";
import path from "node:path";

export type Registro = { id: number; texto: string; creadoEn: string };

export interface Almacen {
  guardar(texto: string): Promise<Registro>;
  listar(): Promise<Registro[]>;
}

export type Opciones = {
  /** null: no hay base de datos configurada. */
  almacen: Almacen | null;
  /** Carpeta con la interfaz compilada (web/dist). null: solo API. */
  dirWeb: string | null;
  /**
   * Prefijo de la URL pública cuando un proxy sirve la app bajo una ruta (BASE_PATH en Think4ever).
   * Sin él, el servidor pone <base href="/"> para que los archivos relativos carguen en cualquier ruta.
   */
  basePublica?: string | null;
  /** Rutas de server/src/rutas/, ya cargadas por index.ts. */
  rutas?: Router[];
};

/** Archivos de rutas/ que se montan: código compilado, nunca pruebas. */
export const esArchivoDeRuta = (nombre: string) =>
  /\.(js|ts)$/.test(nombre) && !/\.(test|int|d)\.(js|ts)$/.test(nombre) && !/\.int\.test\.(js|ts)$/.test(nombre);

const error = (res: Response, estado: number, codigo: string, mensaje: string) =>
  res.status(estado).json({ error: { codigo, mensaje } });

/**
 * Un error de MySQL trae la consulta con sus valores, y ahí van apodos y claves privadas:
 * de esos solo se guarda qué fue y dónde.
 */
function paraElRegistro(e: unknown): unknown {
  const { code, errno, sql, sqlMessage } = (e ?? {}) as { code?: string; errno?: number; sql?: unknown; sqlMessage?: unknown };
  if (sql === undefined && sqlMessage === undefined) return e;
  const donde = String((e as Error).stack ?? "").split("\n").filter((linea) => /^\s+at /.test(linea));
  return [`Error de MySQL ${code ?? "sin código"} (${errno ?? "sin número"})`, ...donde].join("\n");
}

export function crearApp({ almacen, dirWeb, rutas = [], basePublica = process.env.BASE_PATH ?? null }: Opciones): Express {
  const app = express();
  app.disable("x-powered-by");
  const prefijo = (basePublica ?? "").trim().replace(/^\/+|\/+$/g, "");
  if (prefijo) {
    // El proxy puede entregar la ruta con el prefijo o ya sin él: se aceptan las dos.
    app.use((req, _res, next) => {
      if (req.url === `/${prefijo}` || req.url.startsWith(`/${prefijo}/`) || req.url.startsWith(`/${prefijo}?`))
        req.url = req.url.slice(prefijo.length + 1) || "/";
      if (!req.url.startsWith("/")) req.url = `/${req.url}`;
      next();
    });
  }
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/salud", (_req, res) => {
    res.json({ ok: true, baseDeDatos: almacen !== null });
  });

  const conAlmacen = (usar: (a: Almacen, req: Request, res: Response) => Promise<unknown>) =>
    async (req: Request, res: Response, next: NextFunction) => {
      if (!almacen)
        return error(res, 503, "sin-base-de-datos", "No hay base de datos configurada. Falta la variable DATABASE_URL.");
      try {
        await usar(almacen, req, res);
      } catch (e) {
        next(e);
      }
    };

  app.get("/api/registros", conAlmacen(async (a, _req, res) => res.json(await a.listar())));

  app.post("/api/registros", conAlmacen(async (a, req, res) => {
    const texto = typeof req.body?.texto === "string" ? req.body.texto.trim() : "";
    if (texto.length < 1 || texto.length > 200)
      return error(res, 400, "texto-invalido", "Escribe un texto de 1 a 200 caracteres.");
    res.status(201).json(await a.guardar(texto));
  }));

  for (const ruta of rutas) app.use("/api", ruta);

  app.use("/api", (_req, res) => {
    error(res, 404, "no-encontrado", "Esa ruta no existe.");
  });

  if (dirWeb) {
    // El <base> del proxy puede llegar después de los archivos del index: en /mi-pieza/abc el
    // navegador pide entonces /mi-pieza/assets/x.js. Los archivos compilados salen a cualquier altura.
    app.use((req, _res, next) => {
      const archivo = /^\/.+(\/assets\/[^/?]+)(\?.*)?$/.exec(req.url);
      if (archivo) req.url = archivo[1] + (archivo[2] ?? "");
      next();
    });
    app.use(express.static(dirWeb, { index: false }));
    // Rutas del lado del cliente: lo que no es /api ni un archivo recibe index.html.
    // Sus archivos son relativos: en la raíz los ancla <base href="/">; bajo un prefijo, el <base> del proxy.
    let pagina: string | null = null;
    app.use((req, res, next) => {
      if (req.method !== "GET") return next();
      pagina ??= readFileSync(path.join(dirWeb, "index.html"), "utf8");
      res.type("html").send(prefijo ? pagina : pagina.replace(/<head>/i, '<head><base href="/" />'));
    });
  }

  app.use((e: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const tipo = (e as { type?: string })?.type;
    if (tipo === "entity.parse.failed")
      return error(res, 400, "json-invalido", "El cuerpo de la petición no es JSON válido.");
    if (tipo === "entity.too.large")
      return error(res, 413, "cuerpo-demasiado-grande", "Lo que enviaste pesa demasiado. El máximo es 100 KB.");
    console.error(paraElRegistro(e));
    error(res, 500, "error-interno", "Algo falló de nuestro lado. Intenta de nuevo.");
  });

  return app;
}
