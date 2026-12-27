export type Fuente = { titulo: string; url: string; grabada: boolean };
export type Pregunta = { id: number; texto: string; fuente: { titulo: string; url: string } | null; grabada: boolean };
export type Respuesta = { respuesta: string } | { saltada: true };

/** Error que se muestra tal cual: el servidor ya dice qué hacer. */
export class ErrorDelTaller extends Error {
  constructor(mensaje: string, readonly codigo?: string) {
    super(mensaje);
  }
}
export const esDeClave = (e: unknown) =>
  e instanceof ErrorDelTaller && (e.codigo === "clave-incorrecta" || e.codigo === "falta-la-clave");

export const MAXIMO_LETRAS = 400;

/** Solo enlaces web: un título ajeno no puede traer otra cosa. null: se enseña el título sin enlace. */
export function enlaceSeguro(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}
export const sitio = (url: string) => (enlaceSeguro(url) ? new URL(url).hostname.replace(/^www\./, "") : "");

/** El número del proceso en /preguntas/<número>. */
export const procesoDeLaDireccion = (ruta: string) => {
  const n = ruta.split("/")[2] ?? "";
  return /^[1-9]\d{0,14}$/.test(n) ? Number(n) : null;
};
