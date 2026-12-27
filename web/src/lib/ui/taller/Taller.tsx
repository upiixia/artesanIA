import { useEffect, useMemo, useRef, useState } from "react";
import { ALTO, ANCHO, crearTaller } from "./pixeles";

type Props = {
  /** Centro del recorte en pixeles de la cuadricula (480 x 270). */
  fx?: number;
  fy?: number;
  /** Ancho en pixeles de la cuadricula que se quiere ver a escala entera (si cabe 2x o mas). */
  ventana?: number;
  /** Alto del marco como fraccion del ancho cuando hay recorte. */
  ratio?: number;
  etiqueta: string;
  className?: string;
};

/**
 * El taller en pixeles. Si el marco cabe al menos 2x, se recorta alrededor del foco y se escala por
 * enteros, asi el marco se llena sin franjas. Si no cabe (390), se muestra el taller completo, escalado
 * por CSS. Con movimiento reducido, un cuadro fijo.
 */
export function Taller({ fx = 240, fy = 135, ventana = ANCHO, ratio = 9 / 16, etiqueta, className = "" }: Props) {
  const envoltura = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [ancho, setAncho] = useState(0);
  const fuera = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = ANCHO;
    c.height = ALTO;
    return c;
  }, []);
  const taller = useMemo(() => crearTaller(), []);

  useEffect(() => {
    const el = envoltura.current!;
    const medir = () => setAncho(Math.floor(el.clientWidth));
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const k = ancho > 0 ? Math.max(1, Math.floor(ancho / ventana)) : 1;
  const recorte = k >= 2;
  const ww = recorte ? Math.min(ANCHO, Math.floor(ancho / k)) : ANCHO;
  const wh = recorte ? Math.min(ALTO, Math.floor((ancho * ratio) / k)) : ALTO;
  const x0 = Math.max(0, Math.min(ANCHO - ww, Math.round(fx - ww / 2)));
  const y0 = Math.max(0, Math.min(ALTO - wh, Math.round(fy - wh / 2)));

  useEffect(() => {
    const canvas = lienzo.current!;
    const ctx = canvas.getContext("2d")!;
    canvas.width = ww * k;
    canvas.height = wh * k;
    const fctx = fuera.getContext("2d")!;
    const dibujar = (t: number) => {
      fctx.putImageData(new ImageData(taller.cuadro(t) as Uint8ClampedArray<ArrayBuffer>, ANCHO, ALTO), 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(fuera, x0, y0, ww, wh, 0, 0, canvas.width, canvas.height);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dibujar(0);
      return;
    }
    let raf = 0;
    const inicio = performance.now();
    const paso = (now: number) => {
      dibujar((now - inicio) / 1000);
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [ww, wh, x0, y0, k, taller, fuera]);

  return (
    <div ref={envoltura} className={`w-full overflow-hidden ${className}`}>
      <canvas
        ref={lienzo}
        role="img"
        aria-label={etiqueta}
        className="mx-auto block [image-rendering:pixelated]"
        style={recorte ? { width: ww * k, height: wh * k, maxWidth: "100%" } : { width: "100%", height: "auto" }}
      />
    </div>
  );
}
