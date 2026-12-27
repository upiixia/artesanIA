import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { dibujar, type Componente, type Escena as DatosEscena, type Pieza } from "./dibujar";
import { ALTO, ANCHO } from "./lienzo";
import { crearReloj, CUADRO_FIJO_MS, modoDeEscena, type Reloj } from "./reloj";

let relojDeLaPagina: Reloj | undefined;
const reloj = () =>
  (relojDeLaPagina ??= crearReloj({
    pedirCuadro: (f) => requestAnimationFrame(f),
    cancelarCuadro: (id) => cancelAnimationFrame(id),
    oculta: () => document.hidden,
    alCambiarVisibilidad: (aviso) => document.addEventListener("visibilitychange", aviso),
  }));

const REDUCIDO = "(prefers-reduced-motion: reduce)";
const avisarReducido = (aviso: () => void) => {
  const consulta = matchMedia(REDUCIDO);
  consulta.addEventListener("change", aviso);
  return () => consulta.removeEventListener("change", aviso);
};

export type EscenaProps = {
  escena: DatosEscena;
  /** Por slug. Guarda la misma referencia mientras no cambie, para no reiniciar el dibujo. */
  componentes: ReadonlyMap<string, Componente>;
  /** Lo que devuelve `crearPieza`. Guarda la misma referencia mientras no cambie. */
  pieza: Pieza;
  /** Lo que se ve, en palabras: "Paso 3 de 7: secando a la sombra". */
  texto: string;
  /** Con movimiento reducido los pasos se recorren con botones. Sin función, el botón queda apagado. */
  alAnterior?: () => void;
  alSiguiente?: () => void;
};

/** La escena de un paso: animada mientras se ve, o un cuadro fijo con botones si se pidió menos movimiento. */
export function Escena({ escena, componentes, pieza, texto, alAnterior, alSiguiente }: EscenaProps) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const momento = useRef({ escena, tiempo: 0 });
  const [enPantalla, setEnPantalla] = useState(false);
  const reducido = useSyncExternalStore(avisarReducido, () => matchMedia(REDUCIDO).matches, () => true);
  const modo = modoDeEscena(reducido, enPantalla);

  useEffect(() => {
    const observador = new IntersectionObserver((vistas) => setEnPantalla(vistas.at(-1)!.isIntersecting));
    observador.observe(lienzo.current!);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    const ctx = lienzo.current!.getContext("2d");
    if (!ctx) return;
    if (momento.current.escena !== escena) momento.current = { escena, tiempo: 0 };
    const pintar = (tiempo: number) => {
      if (modo !== "fija") momento.current.tiempo = tiempo;
      dibujar(ctx, escena, componentes, pieza, tiempo);
    };
    if (modo === "animada") return reloj().animar(pintar, momento.current.tiempo);
    pintar(modo === "fija" ? CUADRO_FIJO_MS : momento.current.tiempo);
  }, [escena, componentes, pieza, modo]);

  return (
    <div>
      <canvas
        ref={lienzo}
        width={ANCHO}
        height={ALTO}
        role="img"
        aria-label={texto}
        style={{ display: "block", width: "100%", height: "auto", imageRendering: "pixelated" }}
      />
      {modo === "fija" && (alAnterior || alSiguiente) && (
        <div className="flex justify-between gap-2 pt-2">
          <button type="button" className="min-h-12 px-4" disabled={!alAnterior} onClick={alAnterior}>
            Paso anterior
          </button>
          <button type="button" className="min-h-12 px-4" disabled={!alSiguiente} onClick={alSiguiente}>
            Paso siguiente
          </button>
        </div>
      )}
    </div>
  );
}
