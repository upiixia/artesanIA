// Dos roles. Cada vista de la app pertenece a uno de ellos (o a ninguno: se ve por su dirección y no cambia el rol).
// La barra solo muestra las vistas del rol activo; una dirección directa fija el rol según su vista.

export type Rol = "clienta" | "maestra";

export const ROLES: Record<Rol, { nombre: string; pregunta: string; entrada: string; vistas: string[] }> = {
  clienta: {
    nombre: "Clienta",
    pregunta: "Quieres apartar una pieza o ver en qué va la tuya.",
    entrada: "pieza",
    vistas: ["pieza", "mi-pieza", "lote"],
  },
  maestra: {
    nombre: "Maestra del taller",
    pregunta: "Llevas el horno, avanzas los pasos y das permisos.",
    entrada: "taller",
    vistas: ["taller", "proceso", "permisos"],
  },
};

const DE_ROL: Record<string, Rol> = {};
for (const rol of Object.keys(ROLES) as Rol[]) for (const v of ROLES[rol].vistas) DE_ROL[v] = rol;

/** El rol al que pertenece una vista; undefined si es compartida (inicio, avisos, etc.). */
export const rolDeVista = (id: string): Rol | undefined => DE_ROL[id];

/** Las vistas que muestra la barra para ese rol. */
export const vistasDelRol = (rol: Rol): string[] => [...ROLES[rol].vistas];

/** El rol que dice una dirección ("/mi-pieza/abc" → clienta). La raíz o una vista compartida no eligen rol. */
export const rolDeLaDireccion = (ruta: string): Rol | undefined => rolDeVista(ruta.split("/")[1] ?? "");

/** Una línea por vista: qué puede hacer ahí quien entra con ese rol y cuál es el siguiente paso. */
export const GUIA: Record<string, string> = {
  pieza: "Aquí ves la pieza y apartas una con tu apodo. Siguiente paso: pulsa Apartar.",
  "mi-pieza": "Aquí sigues tu pieza paso a paso. Siguiente paso: mira en qué va o pide el aviso del horno.",
  lote: "Aquí ves el lote de esta quema y cuántos lugares quedan. Siguiente paso: elige una pieza para apartar.",
  taller: "Aquí avanzas los pasos del lote con un toque. Siguiente paso: confirma lo que pasó en el taller.",
  proceso: "Aquí cuentas cómo haces tu pieza y la separamos en pasos. Siguiente paso: revisa los pasos y guárdalos.",
  permisos: "Aquí das o quitas permisos. Siguiente paso: marca lo que quieras; si no tocas nada, todo sigue igual.",
};
