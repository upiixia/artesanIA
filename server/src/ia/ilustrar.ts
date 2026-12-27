import { ErrorDeIa, type DibujoComponente, type Faltante, type Ilustrador } from "./interfaces.js";

export const FALTANTES_POR_PASO = 2;
export const FALTANTES_POR_PROCESO = 6;
export const DIBUJOS_A_LA_VEZ = 2;
const INTENTOS = 2;

/** Lo que falta dibujar, con las etiquetas de su paso y el tamaño exacto que debe medir. */
export type Encargo = Faltante & { etiquetas: string[]; ancho: number; alto: number };

/** Lo que se necesita de la tabla `componentes` y de `llamadas_ia`. */
export interface Galeria {
  /** Los que este espacio puede usar y no están descartados: base, aprobados y sus borradores. */
  existentes(): Promise<DibujoComponente[]>;
  aprobadosDe(tipo: Faltante["tipo"]): Promise<DibujoComponente[]>;
  /** Siempre como `borrador`: solo una persona aprueba. */
  guardarBorrador(componente: DibujoComponente): Promise<void>;
  generacionesDeHoy(): Promise<number>;
}

export type Resultado =
  | { estado: "reutilizado"; componente: DibujoComponente }
  | { estado: "borrador"; componente: DibujoComponente; grabada: boolean }
  /** El sustituto se queda en la escena. `error` es para el trabajo, no para la pantalla. */
  | { estado: "fallido"; sustituto: string; error: string };

/** Los faltantes que se dibujan de un proceso, dentro de los límites. Los demás se quedan con su sustituto. */
export function elegirFaltantes(pasos: readonly (readonly Faltante[])[]): Faltante[] {
  const unicos = new Map<string, Faltante>();
  for (const f of pasos.flatMap((paso) => paso.slice(0, FALTANTES_POR_PASO))) if (!unicos.has(f.slug)) unicos.set(f.slug, f);
  return [...unicos.values()].slice(0, FALTANTES_POR_PROCESO);
}

const palabras = (texto: string) =>
  texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
const NO_SE_DIBUJA = new Set([
  "rostro", "rostros", "cara", "caras", "retrato", "retratos", "simbolo", "simbolos", "iconografia", "emblema",
  "emblemas", "escudo", "escudos", "logotipo", "logotipos", "logo", "logos", "greca", "grecas", "glifo", "glifos",
]);

/** La pieza y sus diseños tienen dueño; los símbolos y los rostros tampoco los inventa la IA. */
function prohibido({ slug, descripcion }: Encargo, pieza: string): boolean {
  if ([...palabras(slug), ...palabras(descripcion)].some((p) => NO_SE_DIBUJA.has(p))) return true;
  // La primera palabra dice qué es: "jarra-azul" es la pieza; "tina donde se baña la jarra", no.
  const objeto = palabras(pieza)[0];
  return objeto !== undefined && (palabras(slug)[0] === objeto || palabras(descripcion)[0] === objeto);
}

const mismasEtiquetas = (a: string[], b: string[]) => {
  const en = new Set(a);
  return en.size > 0 && en.size === new Set(b).size && b.every((e) => en.has(e));
};

function queFalla(c: DibujoComponente, e: Encargo): string | null {
  if (c.slug !== e.slug) return `El slug debe ser "${e.slug}", no "${c.slug}"`;
  if (c.tipo !== e.tipo) return `El tipo debe ser "${e.tipo}", no "${c.tipo}"`;
  if (c.ancho !== e.ancho || c.alto !== e.alto) return `Debe medir ${e.ancho}x${e.alto}, no ${c.ancho}x${c.alto}`;
  return null;
}

/** Deja pasar a `lugares` a la vez; los demás esperan su turno en orden. */
function crearTurnos(lugares: number) {
  const fila: (() => void)[] = [];
  let ocupados = 0;
  return async <T>(tarea: () => Promise<T>): Promise<T> => {
    if (ocupados < lugares) ocupados++;
    else await new Promise<void>((pasa) => fila.push(pasa));
    try {
      return await tarea();
    } finally {
      const siguiente = fila.shift();
      if (siguiente) siguiente();
      else ocupados--;
    }
  };
}

export type OpcionesIlustrador = {
  ia: Ilustrador;
  galeria: Galeria;
  /** TOPE_GENERACIONES_DIA. */
  topeDiario: number;
};

export function crearIlustrador({ ia, galeria, topeDiario }: OpcionesIlustrador) {
  const enTurno = crearTurnos(DIBUJOS_A_LA_VEZ);
  const dibujando = new Map<string, Promise<Resultado>>();
  let enCurso = 0;

  async function dibujar(encargo: Encargo): Promise<Resultado> {
    const { slug, tipo, descripcion, ancho, alto, sustituto } = encargo;
    const ejemplos = (await galeria.aprobadosDe(tipo)).slice(0, 2);
    let error = "";
    for (let intento = 1; intento <= INTENTOS; intento++) {
      enCurso++;
      try {
        if ((await galeria.generacionesDeHoy()) + enCurso > topeDiario) {
          const tope = "Se llegó al tope de dibujos de hoy";
          return { estado: "fallido", sustituto, error: error ? `${error}. ${tope}` : tope };
        }
        const pedido = { slug, tipo, descripcion, ancho, alto, ejemplos };
        const r = await ia.dibujarComponente(error ? { ...pedido, errorAnterior: error } : pedido);
        const falla = queFalla(r.datos, encargo);
        if (!falla) {
          await galeria.guardarBorrador(r.datos);
          return { estado: "borrador", componente: r.datos, grabada: r.grabada };
        }
        error = falla;
      } catch (e) {
        if (!(e instanceof ErrorDeIa)) throw e;
        error = e.message;
      } finally {
        enCurso--;
      }
    }
    return { estado: "fallido", sustituto, error };
  }

  async function buscarODibujar(encargo: Encargo): Promise<Resultado> {
    const yaExiste = (await galeria.existentes()).find(
      (c) => c.slug === encargo.slug || (c.tipo === encargo.tipo && mismasEtiquetas(c.etiquetas, encargo.etiquetas)),
    );
    return yaExiste ? { estado: "reutilizado", componente: yaExiste } : enTurno(() => dibujar(encargo));
  }

  async function ilustrar(encargo: Encargo, { pieza = "" }: { pieza?: string } = {}): Promise<Resultado> {
    if (prohibido(encargo, pieza))
      return { estado: "fallido", sustituto: encargo.sustituto, error: "La IA no dibuja la pieza, símbolos ni rostros" };

    // Quien pide el mismo dibujo espera al que ya lo está haciendo.
    const otro = dibujando.get(encargo.slug);
    if (otro) {
      const r = await otro;
      return r.estado === "fallido"
        ? { ...r, sustituto: encargo.sustituto }
        : { estado: "reutilizado", componente: r.componente };
    }
    const trabajo = buscarODibujar(encargo).finally(() => dibujando.delete(encargo.slug));
    dibujando.set(encargo.slug, trabajo);
    return trabajo;
  }

  return { ilustrar };
}
