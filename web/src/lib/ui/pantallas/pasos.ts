// Los siete pasos del proceso de la jarra, con sus títulos y citas tal cual de demo/proceso-jarra.json.
export const PASOS = [
  { titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire" },
  { titulo: "Levantar en el torno", cita: "Luego levanto la jarra en el torno" },
  { titulo: "Secando a la sombra", cita: "La dejo secar a la sombra como dos semanas" },
  { titulo: "Primera quema", cita: "Después va la primera quema" },
  { titulo: "Baño de esmalte", cita: "ya quemada la meto al esmalte blanco" },
  { titulo: "Pintar de azul", cita: "la pinto de azul con pincel" },
  { titulo: "Segunda quema", cita: "al final va la segunda quema" },
] as const;

/** Paso actual (base 0). "Secando a la sombra" es el 3 de 7: índice 2. */
export const PASO_ACTUAL = 2;
