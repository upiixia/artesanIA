import { ErrorDeIa, type DibujoComponente, type Faltante, type Ilustrador } from "./interfaces.js";

export const FALTANTES_POR_PASO = 2;
export const FALTANTES_POR_PROCESO = 6;
export const DIBUJOS_A_LA_VEZ = 2;
const INTENTOS = 2;

/**
 * Lo que falta dibujar y el tamaño exacto que debe medir. Las etiquetas dicen qué es el objeto, no en qué paso sale:
 * dos encargos del mismo tipo con las mismas etiquetas son el mismo dibujo.
 */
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
  "diseno", "disenos",
]);

const SIN_PESO = new Set([
  "el", "la", "los", "las", "un", "una", "unos", "unas", "mi", "su", "sus", "esta", "este", "dos", "tres", "varias", "varios",
]);
const mismaPalabra = (a: string, b: string) => a === b || [`${a}s`, `${a}es`].includes(b) || [`${b}s`, `${b}es`].includes(a);

/** La pieza y sus diseños tienen dueño; los símbolos y los rostros tampoco los inventa la IA. */
function prohibido({ slug, descripcion }: Encargo, pieza: string): boolean {
  const dePieza = palabras(pieza);
  return [palabras(slug), palabras(descripcion)].some((texto) => {
    if (texto.some((p) => NO_SE_DIBUJA.has(p))) return true;
    // La primera palabra con peso dice qué es: "la jarra azul" es la pieza; "tina donde se baña la jarra", no.
    const objeto = texto.find((p) => !SIN_PESO.has(p));
    if (objeto && [dePieza[0], "pieza"].some((p) => p && mismaPalabra(p, objeto))) return true;
    // Con su nombre completo se está dibujando, aunque sea dentro de otra cosa.
    return dePieza.length > 1 && dePieza.every((p) => texto.some((t) => mismaPalabra(p, t)));
  });
}

/** Como las pide el contrato: "Tina baja" y "tina-baja" son la misma etiqueta. */
const normalizar = (etiquetas: string[]) =>
  [...new Set(etiquetas.map((e) => palabras(e).join("-").slice(0, 40).replace(/-$/, "")).filter(Boolean))].slice(0, 12);

type Identidad = Pick<DibujoComponente, "slug" | "tipo" | "etiquetas">;
function esElMismo(a: Identidad, b: Identidad): boolean {
  if (a.slug === b.slug) return true;
  const en = new Set(a.etiquetas);
  return a.tipo === b.tipo && en.size > 0 && en.size === new Set(b.etiquetas).size && b.etiquetas.every((e) => en.has(e));
}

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
  if (!Number.isInteger(topeDiario) || topeDiario < 0)
    throw new Error("TOPE_GENERACIONES_DIA debe ser un número entero, 0 o más");
  const enTurno = crearTurnos(DIBUJOS_A_LA_VEZ);
  const dibujando = new Map<Encargo, Promise<Resultado>>();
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
          // Las etiquetas las decide el encargo, no la IA: con ellas se encuentra el dibujo la próxima vez.
          const etiquetas = encargo.etiquetas.length ? encargo.etiquetas : r.datos.etiquetas;
          const componente = { ...r.datos, etiquetas };
          await galeria.guardarBorrador(componente);
          return { estado: "borrador", componente, grabada: r.grabada };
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
    const yaExiste = (await galeria.existentes()).find((c) => esElMismo(c, encargo));
    return yaExiste ? { estado: "reutilizado", componente: yaExiste } : enTurno(() => dibujar(encargo));
  }

  async function ilustrar(pedido: Encargo, { pieza = "" }: { pieza?: string } = {}): Promise<Resultado> {
    const encargo = { ...pedido, etiquetas: normalizar(pedido.etiquetas) };
    if (prohibido(encargo, pieza))
      return { estado: "fallido", sustituto: encargo.sustituto, error: "La IA no dibuja la pieza, símbolos ni rostros" };

    // Quien pide el mismo dibujo espera al que ya lo está haciendo.
    const otro = [...dibujando].find(([e]) => esElMismo(e, encargo))?.[1];
    if (otro) {
      const r = await otro;
      return r.estado === "fallido"
        ? { ...r, sustituto: encargo.sustituto }
        : { estado: "reutilizado", componente: r.componente };
    }
    const trabajo = buscarODibujar(encargo).finally(() => dibujando.delete(encargo));
    dibujando.set(encargo, trabajo);
    return trabajo;
  }

  return { ilustrar };
}
