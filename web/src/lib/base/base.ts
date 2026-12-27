// La URL pública puede vivir bajo un prefijo (Think4ever sirve la app en /project-x/y/ y
// pone <base href>). La app escribe sus rutas desde la raíz ("/pieza", "/api/lotes/1");
// estas funciones las llevan al prefijo y de regreso.

/** Deja el prefijo con una diagonal al inicio y otra al final. "" y "/" son la raíz. */
export const normalizar = (base: string | null | undefined): string => {
  const limpio = (base ?? "").trim().replace(/^\/+|\/+$/g, "");
  return limpio ? `/${limpio}/` : "/";
};

/** Pone el prefijo a una ruta que empieza en la raíz. Lo demás queda igual. */
export const conBase = (base: string, ruta: string): string => {
  if (base === "/" || !ruta.startsWith("/") || ruta.startsWith("//")) return ruta;
  const raiz = base.slice(0, -1);
  if (ruta === raiz || ruta.startsWith(base) || ruta.startsWith(`${raiz}?`) || ruta.startsWith(`${raiz}#`)) return ruta;
  return raiz + ruta;
};

/** Quita el prefijo de la ruta de la dirección; la app sigue leyendo "/pieza". */
export const sinBase = (base: string, ruta: string): string => {
  if (base === "/") return ruta;
  if (ruta === base.slice(0, -1)) return "/";
  return ruta.startsWith(base) ? `/${ruta.slice(base.length)}` : ruta;
};
