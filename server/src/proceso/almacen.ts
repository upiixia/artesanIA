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
};

/** Lo que guarda la base: procesos, pasos y preguntas. Los Fakes en memoria cumplen esta misma interfaz. */
export interface AlmacenProcesos {
  /** Crea el proceso en estado `generando`, con la siguiente versión de la pieza. */
  crear(piezaId: number, relato: string): Promise<Proceso>;
  leer(id: number): Promise<Proceso | null>;
  /**
   * Reemplaza el estado y la lista completa de pasos, y agrega las preguntas nuevas, todo junto.
   * Si la base ya dice `aprobado`, no vuelve a escribir: rechaza con `proceso-aprobado`.
   */
  guardar(proceso: Proceso, preguntasNuevas?: string[]): Promise<void>;
  preguntas(id: number): Promise<Pregunta[]>;
}

/** Los dibujos aprobados que puede usar una escena de la pieza: la biblioteca común y los de su espacio. */
export interface Biblioteca {
  aprobados(piezaId: number): Promise<readonly Dibujo[]>;
}
