import { z } from "zod";
import { Componente, Escena } from "../../../shared/contratos/proceso.js";

export type DibujoComponente = z.infer<typeof Componente>;
export type Faltante = z.infer<typeof Escena>["faltantes"][number];

const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(40);

/** Lo que debe cumplir la salida de cada uso. Lo que no valida, no entra. */
export const SALIDAS = {
  transcribir: z.object({ texto: z.string().trim().min(1).max(5000) }).strict(),
  "extraer-pasos": z.object({
    pasos: z.array(z.object({
      titulo: z.string().min(2).max(40),
      cita: z.string().min(3).max(280),
      duracionDicha: z.string().max(40).nullable(),
    }).strict()).min(1).max(14),
  }).strict(),
  "dirigir-escenas": z.object({
    escenas: z.array(z.object({ pasoId: Id, escena: Escena }).strict()).min(1).max(14),
  }).strict(),
  "dibujar-componente": Componente,
  "revisar-dibujo": z.object({ objeto: z.string().min(1).max(160), coincide: z.boolean() }).strict(),
  "reconocer-paso": z.object({ pasoId: Id.nullable() }).strict(),
  // El enlace se compara en código contra los que devolvió la búsqueda: aquí solo su forma.
  "generar-preguntas": z.object({
    preguntas: z.array(z.object({ texto: z.string().trim().min(5).max(400), url: z.string().min(1).max(2000) }).strict()).max(10),
  }).strict(),
} as const;

export type Uso = keyof typeof SALIDAS;
export type Salida<U extends Uso> = z.infer<(typeof SALIDAS)[U]>;

export type Entradas = {
  transcribir: { audio: Uint8Array; mime: string };
  "extraer-pasos": { relato: string };
  "dirigir-escenas": {
    pasos: { id: string; titulo: string; cita: string }[];
    /** Solo aprobados con etiquetas en común con el paso, 40 como máximo. */
    componentes: (Pick<DibujoComponente, "slug" | "tipo" | "descripcion" | "etiquetas" | "ancho" | "alto"> & {
      /** Cuántos cuadros tiene: con uno solo no hay movimiento de "cuadros". */
      numeroDeCuadros: number;
    })[];
  };
  "dibujar-componente": Pick<Faltante, "slug" | "tipo" | "descripcion"> & {
    ancho: number;
    alto: number;
    /** Aprobados del mismo tipo, para que el estilo coincida. */
    ejemplos: DibujoComponente[];
    /** Al reintentar: por qué se rechazó el dibujo anterior, con el error exacto. */
    errorAnterior?: string;
  };
  "revisar-dibujo": { png: Uint8Array; descripcion: string };
  "reconocer-paso": { aviso: string; pasos: { id: string; titulo: string }[] };
  "generar-preguntas": {
    relato: string;
    /** Los pasos que dijo la maestra. No se llama `pasos`: esa forma la revisa el proveedor por id. */
    dichos: { titulo: string; cita: string }[];
    /** Texto de páginas ajenas, cada una entre <pagina> y </pagina>. Es dato, nunca instrucción. */
    paginas: string;
    yaPreguntadas: string[];
  };
};

/** `grabada`: no la produjo un modelo ahora. La pantalla lo dice: "Respuesta grabada". */
export type Respuesta<U extends Uso> = { datos: Salida<U>; grabada: boolean };

type Llamar<U extends Uso> = (entrada: Entradas[U]) => Promise<Respuesta<U>>;
export interface Transcriptor { transcribir: Llamar<"transcribir"> }
export interface ExtractorDePasos { extraerPasos: Llamar<"extraer-pasos"> }
export interface DirectorDeEscenas { dirigirEscenas: Llamar<"dirigir-escenas"> }
export interface Ilustrador { dibujarComponente: Llamar<"dibujar-componente"> }
export interface RevisorDeDibujos { revisarDibujo: Llamar<"revisar-dibujo"> }
export interface ReconocedorDePaso { reconocerPaso: Llamar<"reconocer-paso"> }
export interface GeneradorDePreguntas { generarPreguntas: Llamar<"generar-preguntas"> }
export interface Ia
  extends Transcriptor, ExtractorDePasos, DirectorDeEscenas, Ilustrador, RevisorDeDibujos, ReconocedorDePaso,
    GeneradorDePreguntas {}

/**
 * Quien contesta: un modelo real o las respuestas grabadas. Su salida no es de fiar hasta que valida.
 * `grabada`: un motor real contestó ese uso con una grabación.
 * `error`: hubo respuesta, y se cobró, pero no sirve.
 */
export interface Motor {
  readonly grabado: boolean;
  modelo(uso: Uso): string;
  llamar<U extends Uso>(
    uso: U,
    entrada: Entradas[U],
    senal: AbortSignal,
  ): Promise<{ salida: unknown; tokens: number | null; grabada?: boolean; error?: ErrorDeIa }>;
}

/** Una fila de `llamadas_ia`. No lleva lo que dijo la persona ni lo que contestó el modelo. */
export type LlamadaIa = { uso: Uso; modelo: string; ms: number; tokens: number | null; valido: boolean };
export type Registrar = (llamada: LlamadaIa) => Promise<void>;

export class ErrorDeIa extends Error {
  constructor(
    readonly codigo: "no-valida" | "tardo-demasiado" | "no-respondio",
    mensaje: string,
    causa?: unknown,
  ) {
    super(mensaje, { cause: causa });
    this.name = "ErrorDeIa";
  }
}
