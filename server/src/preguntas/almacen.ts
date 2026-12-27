// Lo que las preguntas leen y guardan. El Fake en memoria y MySQL cumplen esta misma interfaz.

export type EstadoPregunta = "pendiente" | "respondida" | "saltada";

export type Pregunta = {
  id: number;
  procesoId: number;
  texto: string;
  /** Sin fuente: la pregunta salió de un dato que falta, no de una búsqueda. */
  fuenteTitulo: string | null;
  fuenteUrl: string | null;
  respuesta: string | null;
  estado: EstadoPregunta;
};

export type Nueva = Pick<Pregunta, "texto" | "fuenteTitulo" | "fuenteUrl">;

/** Lo que se necesita saber de un proceso. Trae la clave del taller: nunca se envía tal cual. */
export type Contexto = {
  procesoId: number;
  piezaId: number;
  estado: "generando" | "borrador" | "aprobado";
  relato: string;
  pasos: { titulo: string; cita: string }[];
  oficio: string;
  localidad: string;
  claveMaestro: string;
};

export interface AlmacenPreguntas {
  contexto(procesoId: number): Promise<Contexto | null>;
  /** Las de todos los procesos (versiones) de la pieza, en orden de alta. */
  deLaPieza(piezaId: number): Promise<Pregunta[]>;
  deProceso(procesoId: number): Promise<Pregunta[]>;
  /**
   * Con el proceso bloqueado, lee las preguntas de su pieza y guarda lo que diga `decidir`.
   * Dos altas a la vez no se repiten ni pasan del máximo. Devuelve las que se guardaron.
   */
  agregar(procesoId: number, decidir: (deLaPieza: Pregunta[]) => Nueva[]): Promise<Pregunta[]>;
  /** true si la clave abre algún taller. */
  esClaveDeTaller(clave: string): Promise<boolean>;
  pregunta(id: number): Promise<(Pregunta & { claveMaestro: string }) | null>;
  /** Solo cambia una pregunta pendiente: la primera respuesta gana. Devuelve cómo quedó. */
  contestar(id: number, cambio: { estado: "respondida" | "saltada"; respuesta: string | null }): Promise<Pregunta | null>;
}
