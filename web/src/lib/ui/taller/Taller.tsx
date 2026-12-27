import { useEffect, useMemo, useRef, useState } from "react";
import { ALTO, ANCHO, crearTaller } from "./pixeles";

/**
 * El taller en pixeles, escalado por enteros: 2x o 3x cuando cabe; en pantallas chicas se recorta
 * a 1x alrededor de `foco` (la jarra), para que cada pixel mida lo mismo. Con movimiento reducido, un cuadro fijo.
 */
export function Taller({ foco = 300, className = "", etiqueta }: { foco?: number; className?: string; etiqueta: string }) {
  const envoltura = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const fuera = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = ANCHO;
    c.height = ALTO;
    return c;
  }, []);
  const taller = useMemo(() => crearTaller(), []);
  const [ancho, setAncho] = useState(ANCHO * 2);

  useEffect(() => {
    const el = envoltura.current!;
    const medir = () => setAncho(el.clientWidth);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canvas = lienzo.current!;
    const ctx = canvas.getContext("2d")!;
    const k = Math.max(1, Math.floor(ancho / ANCHO));
    // con k>=2 se ve el taller completo; con k=1 se recorta una ventana de `ANCHO_VISIBLE` alrededor del foco
    const visibleW = k >= 2 ? ANCHO : Math.min(ANCHO, Math.max(200, Math.floor(ancho)));
    const x0 = k >= 2 ? 0 : Math.max(0, Math.min(ANCHO - visibleW, Math.round(foco - visibleW / 2)));
    canvas.width = visibleW * k;
    canvas.height = ALTO * k;
    canvas.style.width = `${visibleW * k}px`;
    canvas.style.height = `${ALTO * k}px`;
    const fctx = fuera.getContext("2d")!;
    let raf = 0;
    const dibujar = (t: number) => {
      const datos = new ImageData(taller.cuadro(t) as Uint8ClampedArray<ArrayBuffer>, ANCHO, ALTO);
      fctx.putImageData(datos, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(fuera, x0, 0, visibleW, ALTO, 0, 0, visibleW * k, ALTO * k);
    };
    if (reducido) {
      dibujar(0);
      return;
    }
    const inicio = performance.now();
    const paso = (now: number) => {
      dibujar((now - inicio) / 1000);
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [ancho, foco, taller, fuera]);

  return (
    <div ref={envoltura} className={`w-full overflow-hidden bg-dark ${className}`}>
      <canvas ref={lienzo} role="img" aria-label={etiqueta} className="mx-auto block [image-rendering:pixelated]" />
    </div>
  );
}
