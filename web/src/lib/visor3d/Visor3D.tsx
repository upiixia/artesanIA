import { createElement, useEffect, useRef, useState, type ReactNode } from "react";
import { cargarAlAcercarse } from "./carga";
import { cuadroDeTransicion, type Cuadro } from "./transicion";

const ETIQUETAS = {
  escaneo: "Escaneo de la pieza real",
  modelo: "Modelo de ejemplo hecho por el equipo",
} as const;
const SOLO_PIXELES: Cuadro = { pixeles: 1, modelo: 0, termino: false };
const menosMovimiento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Visor3DProps = {
  /** Archivo GLB ya ajustado con scripts/ajustar-glb.ts. null: todavía no hay; se quedan los pixeles. */
  src: string | null;
  /** Qué es la pieza, en palabras: "Jarra azul de 24 cm". */
  descripcion: string;
  origen: keyof typeof ETIQUETAS;
  /** El dibujo de pixeles de la pieza: se ve mientras carga, y si algo falla. */
  pixeles: ReactNode;
  /** true al terminar la última quema: los pixeles se convierten poco a poco en la pieza. */
  convertir?: boolean;
  /** Realidad aumentada. Se enciende solo cuando ya se probó en un Android y en un iPhone. */
  ar?: boolean;
};

export function Visor3D({ src, descripcion, origen, pixeles, convertir = false, ar = false }: Visor3DProps) {
  const caja = useRef<HTMLDivElement>(null);
  const modelo = useRef<HTMLElement>(null);
  const [estado, setEstado] = useState<"lejos" | "cargando" | "listo" | "falla">("lejos");
  const [cuadro, setCuadro] = useState(SOLO_PIXELES);

  useEffect(() => {
    setEstado("lejos");
    setCuadro(SOLO_PIXELES);
    if (!src) return;
    return cargarAlAcercarse(
      (alAcercarse) => {
        const observador = new IntersectionObserver((v) => v.some((x) => x.isIntersecting) && alAcercarse(), {
          rootMargin: "200px",
        });
        observador.observe(caja.current!);
        return () => observador.disconnect();
      },
      () => import("@google/model-viewer"),
      () => setEstado("cargando"),
      () => setEstado("falla"),
    );
  }, [src]);

  useEffect(() => {
    const visor = modelo.current;
    if (estado !== "cargando" || !visor) return;
    const alCargar = () => setEstado("listo");
    const alFallar = () => setEstado("falla");
    visor.addEventListener("load", alCargar);
    visor.addEventListener("error", alFallar);
    return () => {
      visor.removeEventListener("load", alCargar);
      visor.removeEventListener("error", alFallar);
    };
  }, [estado]);

  useEffect(() => {
    if (estado !== "listo" || cuadro.termino) return;
    const inicio = performance.now();
    const avanzar = () => {
      const siguiente = cuadroDeTransicion(performance.now() - inicio, { omitida: !convertir, reducido: menosMovimiento() });
      setCuadro(siguiente);
      if (!siguiente.termino) pedido = requestAnimationFrame(avanzar);
    };
    let pedido = requestAnimationFrame(avanzar);
    return () => cancelAnimationFrame(pedido);
  }, [estado, convertir, cuadro.termino]);

  const conModelo = estado === "cargando" || estado === "listo";
  const convirtiendo = estado === "listo" && convertir && !cuadro.termino;
  return (
    <figure ref={caja}>
      <div className="relative aspect-square w-full">
        {conModelo &&
          createElement("model-viewer", {
            ref: modelo,
            src,
            alt: descripcion,
            loading: "eager",
            "camera-controls": true,
            "touch-action": "pan-y",
            "auto-rotate": menosMovimiento() ? undefined : true,
            ar: ar || undefined,
            "ar-scale": "fixed",
            "ar-modes": "scene-viewer webxr quick-look",
            style: { position: "absolute", inset: 0, width: "100%", height: "100%", opacity: cuadro.modelo },
          })}
        {!cuadro.termino && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center" style={{ opacity: cuadro.pixeles }}>
            {pixeles}
          </div>
        )}
        {convirtiendo && (
          <button
            type="button"
            className="absolute right-2 bottom-2 min-h-12 px-4"
            onClick={() => setCuadro(cuadroDeTransicion(0, { omitida: true }))}
          >
            Omitir
          </button>
        )}
      </div>
      <figcaption role="status">
        {estado === "listo" && ETIQUETAS[origen]}
        {estado === "falla" && "No se pudo abrir la pieza en 3D. Aquí está su dibujo."}
      </figcaption>
    </figure>
  );
}
