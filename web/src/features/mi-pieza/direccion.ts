// La clave privada viaja en la dirección: /mi-pieza/<clave>. Si la dirección no la trae (por ejemplo al volver
// de otra pantalla), se usa la última clave que esta misma pestaña vio, y la dirección se corrige sin recargar.
export const CLAVE_PATRON = /^[0-9a-z]{16,64}$/i;
export const CLAVE_GUARDADA = "artesania.mi-pieza.clave";

export type Direccion = {
  /** null: esta pantalla no tiene clave que mostrar (por ejemplo, la raíz de la app). */
  clave: string | null;
  /** true: la clave salió de la memoria de la pestaña y la dirección debe llevarla. */
  reescribir: boolean;
};

/** Decide la clave con la dirección actual y la última guardada. Sin efectos: quien llama hace el cambio. */
export function resolverDireccion(ruta: string, guardada: string | null): Direccion {
  const [, carpeta, clave = ""] = ruta.split("/");
  if (carpeta !== "mi-pieza") return { clave: null, reescribir: false };
  // Una clave escrita en la dirección gana aunque sea inválida: la pantalla dirá que no se encontró.
  if (clave !== "") return { clave, reescribir: false };
  if (guardada !== null && CLAVE_PATRON.test(guardada)) return { clave: guardada, reescribir: true };
  return { clave: null, reescribir: false };
}
