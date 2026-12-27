/** Lo que se necesita de un paso. Un paso reservado llega del servidor sin título ni frase. */
export type PasoDeLinea = { titulo: string | null; duracionDicha: string | null; reservado: boolean };

/** El punto que confirmó el taller. `numero` empieza en 1. */
export type PuntoDeLinea = { estado: "por-empezar" | "en-curso" | "en-pausa" | "lista"; numero: number };

export type EstadoDePaso = "hecho" | "ahora" | "falta";
export type Renglon = {
  numero: number;
  texto: string;
  estado: EstadoDePaso;
  reservado: boolean;
  /** Se puede volver a ver su escena. Nunca uno que falta ni uno reservado. */
  abrible: boolean;
  /** "suele tardar dos semanas", o la frase del taller citada. Nunca una fecha. */
  duracion: string | null;
};

export const PASO_GUARDADO = "Hay un paso que el taller prefiere guardar";

const CUANTO = "(?:\\d+(?:[.,]\\d+)?|una?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|medi[oa]|un par de|poc[oa]s|vari[oa]s)";
const UNIDAD = "(?:segundos?|minutos?|horas?|d[ií]as?|noches?|mañanas?|tardes?|semanas?|quincenas?|mes(?:es)?|años?)";
/** Solo un tiempo: "dos semanas", "de dos a tres días", "hora y media", "toda la noche". */
const ES_TIEMPO = new RegExp(
  `^(?:(?:(?:de|entre) )?(?:${CUANTO} (?:a|o|y) )?(?:${CUANTO} )?${UNIDAD}(?: y medi[oa])?|tod[oa] (?:el|la) ${UNIDAD})$`, "i");

/** "como dos semanas" → "suele tardar dos semanas". Lo que no es solo un tiempo se cita: "el taller dice: «…»". */
export function sueleTardar(dicho: string | null): string | null {
  const frase = (dicho ?? "").trim().replace(/[.,;]+$/, "");
  let limpio = frase;
  // Lo que la gente dice antes del tiempo: "tarda como", "más o menos", "se lleva casi".
  const relleno = /^(suelen?|se|tardar?n?|duran?|lleva|como|casi|unos|unas|más o menos|mas o menos|aproximadamente|alrededor de|cerca de)\s+/i;
  while (relleno.test(limpio)) limpio = limpio.replace(relleno, "");
  if (!frase) return null;
  return ES_TIEMPO.test(limpio) ? `suele tardar ${limpio.charAt(0).toLowerCase()}${limpio.slice(1)}` : `el taller dice: «${frase}»`;
}

function estadoDe(numero: number, punto: PuntoDeLinea): EstadoDePaso {
  if (punto.estado === "por-empezar" || numero > punto.numero) return "falta";
  return numero === punto.numero && punto.estado === "en-curso" ? "ahora" : "hecho";
}

/** Los renglones de la línea. Sin `punto` (Crear proceso) todavía no hay avance: todos los pasos se pueden ver. */
export function lineaDePasos(pasos: readonly PasoDeLinea[], punto: PuntoDeLinea | null): Renglon[] {
  return pasos.map(({ titulo, duracionDicha, reservado }, i) => {
    const numero = i + 1;
    const estado = punto ? estadoDe(numero, punto) : "hecho";
    const guardado = reservado || titulo === null;
    return {
      numero,
      texto: guardado ? PASO_GUARDADO : titulo,
      estado,
      reservado: guardado,
      abrible: !guardado && estado !== "falta",
      duracion: guardado ? null : sueleTardar(duracionDicha),
    };
  });
}
