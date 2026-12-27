import type { Uso } from "../interfaces.js";
import { dibujarComponente } from "./dibujar-componente.js";
import { dirigirEscenas } from "./dirigir-escenas.js";
import { extraerPasos } from "./extraer-pasos.js";
import { generarPreguntas } from "./generar-preguntas.js";
import { reconocerPaso } from "./reconocer-paso.js";
import { revisarDibujo } from "./revisar-dibujo.js";

/** Al cambiar un texto se sube su versión, para saber con cuál se hizo cada prueba. */
export type Prompt = { version: number; texto: string };

/** Claude no recibe audio: la voz no tiene prompt. */
export const PROMPTS: Record<Exclude<Uso, "transcribir">, Prompt> = {
  "extraer-pasos": extraerPasos,
  "dirigir-escenas": dirigirEscenas,
  "dibujar-componente": dibujarComponente,
  "revisar-dibujo": revisarDibujo,
  "reconocer-paso": reconocerPaso,
  "generar-preguntas": generarPreguntas,
};
