/** Una grabación en curso. `cancelar` apaga el micrófono y tira lo grabado. */
export type Toma = { terminar(): Promise<Blob>; cancelar(): void };
export interface Microfono {
  abrir(): Promise<Toma>;
}
export type Transcripcion = { texto: string; grabada: boolean };

export type EstadoGrabadora =
  | { tipo: "lista" }
  | { tipo: "pidiendo" }
  | { tipo: "grabando" }
  | { tipo: "revisando"; audio: Blob; aviso?: string }
  | { tipo: "enviando"; audio: Blob }
  /** No hay micrófono: se escribe. */
  | { tipo: "solo-texto"; aviso: string };

export type OpcionesGrabadora = {
  microfono: Microfono;
  enviar: (audio: Blob) => Promise<Transcripcion>;
  alCambiar: (estado: EstadoGrabadora) => void;
  alTexto: (texto: string, grabada: boolean) => void;
};

const sinMicrofono = (e: unknown) =>
  e instanceof Error && e.name === "NotAllowedError"
    ? "No hay permiso para usar el micrófono. Escribe tu relato aquí, o activa el permiso en los ajustes del navegador."
    : "No se pudo usar el micrófono. Escribe tu relato aquí.";

/** Pide el micrófono, graba y deja oír. Nada se envía hasta que la persona toca el botón. */
export function crearGrabadora({ microfono, enviar, alCambiar, alTexto }: OpcionesGrabadora) {
  let estado: EstadoGrabadora = { tipo: "lista" };
  let toma: Toma | null = null;
  // Cada cierre sube la vuelta: lo que conteste después de una vuelta vieja ya no cuenta.
  let vuelta = 0;
  const pasar = (nuevo: EstadoGrabadora) => {
    estado = nuevo;
    alCambiar(nuevo);
  };

  return {
    async grabar() {
      if (estado.tipo !== "lista") return;
      const mia = vuelta;
      pasar({ tipo: "pidiendo" });
      try {
        const abierta = await microfono.abrir();
        if (mia !== vuelta) return abierta.cancelar();
        toma = abierta;
        pasar({ tipo: "grabando" });
      } catch (e) {
        if (mia === vuelta) pasar({ tipo: "solo-texto", aviso: sinMicrofono(e) });
      }
    },
    async terminar() {
      if (!toma) return;
      const mia = vuelta;
      const actual = toma;
      toma = null;
      try {
        const audio = await actual.terminar();
        if (mia === vuelta) pasar({ tipo: "revisando", audio });
      } catch (e) {
        if (mia === vuelta) pasar({ tipo: "solo-texto", aviso: sinMicrofono(e) });
      }
    },
    async enviar() {
      if (estado.tipo !== "revisando") return;
      const mia = vuelta;
      const { audio } = estado;
      pasar({ tipo: "enviando", audio });
      try {
        const { texto, grabada } = await enviar(audio);
        if (mia !== vuelta) return;
        alTexto(texto, grabada);
        pasar({ tipo: "lista" });
      } catch (e) {
        const aviso = e instanceof Error ? e.message : "No se pudo enviar la nota.";
        if (mia === vuelta) pasar({ tipo: "revisando", audio, aviso });
      }
    },
    descartar() {
      if (estado.tipo === "revisando") pasar({ tipo: "lista" });
    },
    /** Al salir de la pantalla: apaga el micrófono y no avisa nada más. */
    cerrar() {
      vuelta++;
      toma?.cancelar();
      toma = null;
      estado = { tipo: "lista" };
    },
  };
}
