import type { z } from "zod";
import type { Componente as ComponenteEsquema, Escena as EscenaEsquema } from "../../../shared/contratos/proceso.js";

/** Un dibujo aprobado de la biblioteca, ya validado contra el contrato. */
export type Dibujo = z.infer<typeof ComponenteEsquema>;
export type Escena = z.infer<typeof EscenaEsquema>;

export type Estado = "generando" | "borrador" | "aprobado";

export type PasoDeProceso = {
  id: string;
  orden: number;
  titulo: string;
  cita: string;
  duracionDicha: string | null;
  reservado: boolean;
  escena: Escena;
};

export type Pregunta = {
  id: number;
  texto: string;
  fuenteTitulo: string | null;
  fuenteUrl: string | null;
  respuesta: string | null;
  estado: "pendiente" | "respondida" | "saltada";
};

export type Proceso = {
  id: number;
  piezaId: number;
  version: number;
  relato: string;
  estado: Estado;
  pasos: PasoDeProceso[];
  /** true si sigue en `generando` más de VENCE_GENERANDO_SEGUNDOS desde su alta. Lo mide el almacén, no el reloj de Node. */
  vencido: boolean;
};

/** Un proceso que sigue "generando" pasado este tiempo nadie lo está generando (reinicio o fallo): pasa a borrador. */
export const VENCE_GENERANDO_SEGUNDOS = 120;

/** Lo que devuelve `modificar`: el proceso ya cambiado y las preguntas nuevas que se guardan con él. */
export type Cambio = { proceso: Proceso; preguntasNuevas?: string[] };

/** Lo que guarda la base: procesos, pasos y preguntas. Los Fakes en memoria cumplen esta misma interfaz. */
export interface AlmacenProcesos {
  /** Crea el proceso en estado `generando`, con la siguiente versión de la pieza. */
  crear(piezaId: number, relato: string): Promise<Proceso>;
  leer(id: number): Promise<Proceso | null>;
  /**
   * Lee el proceso bloqueado, deja que `cambiar` decida (puede lanzar ErrorProceso) y guarda el resultado
   * en la misma transacción. Dos cambios sobre el mismo proceso se hacen uno después del otro.
   * Devuelve null si el proceso no existe.
   */
  modificar(id: number, cambiar: (actual: Proceso) => Cambio): Promise<Proceso | null>;
  preguntas(id: number): Promise<Pregunta[]>;
  /** La clave de maestro del taller dueño de la pieza; null si la pieza no existe. */
  clavePorPieza(piezaId: number): Promise<string | null>;
  /** La clave de maestro del taller dueño del proceso; null si el proceso no existe. */
  clavePorProceso(id: number): Promise<string | null>;
}

/** Los dibujos aprobados que puede usar una escena de la pieza: la biblioteca común y los de su espacio. */
export interface Biblioteca {
  aprobados(piezaId: number): Promise<readonly Dibujo[]>;
}
