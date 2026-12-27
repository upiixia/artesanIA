/** 10 cuadros por segundo: el ritmo del pixel art, sin importar a cuánto refresque la pantalla. */
export const CUADRO_MS = 100;
/** Momento que se enseña cuando no hay animación: a media acción se entiende mejor que al empezar. */
export const CUADRO_FIJO_MS = 2000;

/** Lo que el reloj le pide al navegador. Las pruebas ponen el suyo. */
export interface Ventana {
  pedirCuadro(alPintar: (ahora: number) => void): number;
  cancelarCuadro(id: number): void;
  oculta(): boolean;
  alCambiarVisibilidad(aviso: () => void): void;
}

export type Reloj = ReturnType<typeof crearReloj>;

/**
 * Un solo `requestAnimationFrame` para todas las escenas de la página. Cada una lleva su propio tiempo,
 * que solo corre mientras se ve: al volver a la pestaña sigue donde iba.
 */
export function crearReloj(ventana: Ventana) {
  type Animacion = { pintar: (tiempoMs: number) => void; tiempo: number; cuadro: number };
  const animaciones = new Set<Animacion>();
  let pedido: number | null = null;
  let ultimo: number | null = null;

  const alPintar = (ahora: number) => {
    pedido = null;
    const paso = ultimo === null ? 0 : ahora - ultimo;
    ultimo = ahora;
    for (const a of animaciones) {
      a.tiempo += paso;
      const cuadro = Math.floor(a.tiempo / CUADRO_MS);
      if (cuadro === a.cuadro) continue;
      a.cuadro = cuadro;
      a.pintar(cuadro * CUADRO_MS);
    }
    ajustar();
  };

  function ajustar() {
    if (animaciones.size > 0 && !ventana.oculta()) {
      pedido ??= ventana.pedirCuadro(alPintar);
      return;
    }
    if (pedido !== null) ventana.cancelarCuadro(pedido);
    pedido = null;
    ultimo = null;
  }
  ventana.alCambiarVisibilidad(ajustar);

  return {
    /** Pinta de inmediato y luego en cada cuadro. Devuelve cómo detenerla. */
    animar(pintar: (tiempoMs: number) => void, desdeMs = 0): () => void {
      const a: Animacion = { pintar, tiempo: desdeMs, cuadro: Math.floor(desdeMs / CUADRO_MS) };
      animaciones.add(a);
      pintar(a.cuadro * CUADRO_MS);
      ajustar();
      return () => {
        animaciones.delete(a);
        ajustar();
      };
    },
  };
}

/** "fija": la persona pidió menos movimiento. "pausada": la escena no está a la vista. */
export const modoDeEscena = (reducido: boolean, enPantalla: boolean): "animada" | "pausada" | "fija" =>
  reducido ? "fija" : enPantalla ? "animada" : "pausada";
