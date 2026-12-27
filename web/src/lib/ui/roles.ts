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

/** Una línea por vista: qué puede hacer ahí quien entra con ese rol. Dice solo lo que vale en cualquier estado (cargando, error, bloqueada). */
export const GUIA: Record<string, string> = {
  pieza: "Puedes ver la pieza y apartar una con tu apodo.",
  "mi-pieza": "Aquí se sigue una pieza apartada, paso a paso, con la dirección que te dio el taller.",
  lote: "Aquí se ve el lote de esta quema y cuántos lugares quedan.",
  taller: "Aquí la maestra avanza los pasos del lote con la clave del taller.",
  proceso: "Aquí se cuenta cómo se hace una pieza y se separa en pasos.",
  permisos: "Aquí se dan o se quitan permisos; si no tocas nada, todo se queda como está.",
};
