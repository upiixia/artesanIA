import { useEffect, useRef, useState } from "react";
import { ESTADOS, Lienzo, P, jarra } from "../../lib/ui/taller/pixeles";

// "De barro a jarra": los siete pasos del relato de ejemplo; la misma jarra cambia con cada uno.
type Lugar = "mesa" | "torno" | "sombra" | "horno" | "tina";
type Paso = { titulo: string; cita: string; lugar: Lugar; estado: keyof typeof ESTADOS; alto: number };

const PASOS: Paso[] = [
  { titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire", lugar: "mesa", estado: "crudo", alto: 0 },
  { titulo: "Levantar en el torno", cita: "Luego levanto la jarra en el torno", lugar: "torno", estado: "crudo", alto: 66 },
  { titulo: "Secar a la sombra", cita: "La dejo secar a la sombra como dos semanas", lugar: "sombra", estado: "crudo", alto: 66 },
  { titulo: "Primera quema", cita: "Después va la primera quema", lugar: "horno", estado: "bizcochado", alto: 56 },
  { titulo: "Baño de esmalte", cita: "Ya quemada la meto al esmalte blanco", lugar: "tina", estado: "bizcochado", alto: 66 },
  { titulo: "Pintar de azul", cita: "La pinto de azul con pincel", lugar: "mesa", estado: "azul", alto: 66 },
  { titulo: "Segunda quema", cita: "Al final va la segunda quema", lugar: "horno", estado: "azul", alto: 56 },
];

// Se dibuja en una esquina de la cuadrícula del taller y se recorta a 160 x 104.
const W = 160;
const H = 104;

function escena(L: Lienzo, p: Paso, t: number) {
  L.rect(0, 0, W, H, p.lugar === "sombra" ? P.cal2 : P.cal);
  L.rect(0, 84, W, 20, P.piso);
  L.rect(0, 84, W, 2, P.piso2);
  if (p.lugar === "horno") {
    L.elipse(80, 62, 58, 60, (nx) => (nx < -0.4 ? P.horno : P.horno2));
    L.rect(22, 62, 116, 30, P.horno2);
    L.elipse(80, 60, 40, 46, () => P.boca);
    L.rect(40, 60, 80, 26, P.boca);
    L.rect(0, 90, W, H - 90, P.piso); // el piso tapa lo que el arco dibuja por debajo
    L.rect(0, 90, W, 2, P.piso2);
    for (let k = 0; k < 9; k++) {
      const x = 46 + k * 8;
      const alto = 10 + Math.round(6 * Math.abs(Math.sin(t * 5 + k * 1.7)));
      L.poligono([[x, 86], [x + 4, 86 - alto], [x + 8, 86]], (_, y) => (y > 80 ? P.ventana2 : P.luz));
    }
    jarra(L, 80, 76, p.alto, ESTADOS[p.estado]);
    return;
  }
  if (p.lugar === "sombra") {
    L.rect(20, 82, 120, 4, P.madera);
    L.rect(28, 86, 4, 14, P.madera3);
    L.rect(128, 86, 4, 14, P.madera3);
    jarra(L, 52, 81, 40, ESTADOS.crudo);
    jarra(L, 112, 81, 48, ESTADOS.crudo);
  } else {
    L.rect(44, 82, 72, 4, P.madera);
    L.rect(52, 86, 5, 14, P.madera3);
    L.rect(103, 86, 5, 14, P.madera3);
  }
  if (p.alto === 0) {
    const aplasta = Math.round(3 * Math.sin(t * 3));
    L.elipse(80, 72 + aplasta / 2, 24 + aplasta, 11 - aplasta / 2, (nx) => (nx < -0.3 ? P.crudo : nx < 0.4 ? P.crudo2 : P.crudo3));
    return;
  }
  jarra(L, 80, 81, p.alto, ESTADOS[p.estado], p.lugar === "torno");
  if (p.lugar === "torno") {
    const x = 50 + (Math.round(t * 40) % 56);
    L.rect(52, 81, 56, 3, P.metal);
    L.rect(x, 81, 4, 3, P.metal2);
  }
  if (p.lugar === "tina") {
    L.poligono([[52, 58], [108, 58], [102, 92], [58, 92]], (x) => (x < 64 ? P.metal2 : P.metal));
    L.rect(50, 55, 60, 4, P.metal2);
    L.rect(54, 56, 52, 3, P.esmalte);
  }
  if (p.titulo === "Pintar de azul") {
    const y = 40 + Math.round(8 * Math.sin(t * 2.5));
    L.linea(130, y - 16, 102, y + 6, P.madera3);
    L.rect(99, y + 5, 4, 5, P.azul);
  }
}

export function Viaje() {
  const [i, setI] = useState(0);
  const [solo, setSolo] = useState(true);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const paso = PASOS[i];

  // Avanza solo hasta que alguien elige un paso; con movimiento reducido no hay avance ni animación.
  useEffect(() => {
    if (!solo || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reloj = window.setInterval(() => setI((n) => (n + 1) % PASOS.length), 2600);
    return () => window.clearInterval(reloj);
  }, [solo]);

  useEffect(() => {
    const ctx = lienzo.current!.getContext("2d")!;
    const L = new Lienzo();
    const pintar = (t: number) => {
      escena(L, paso, t);
      ctx.putImageData(new ImageData(L.d as Uint8ClampedArray<ArrayBuffer>, 480, 270), 0, 0);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pintar(0);
      return;
    }
    let raf = 0;
    const paint = (ms: number) => {
      pintar(ms / 1000);
      raf = requestAnimationFrame(paint);
    };
    raf = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(raf);
  }, [paso]);

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-center">
      <figure className="flex flex-col gap-3">
        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-line">
          <canvas ref={lienzo} width={W} height={H} role="img" aria-label={`La jarra en el paso: ${paso.titulo}`} className="block h-auto w-full [image-rendering:pixelated]" />
        </div>
        <figcaption className="flex min-h-[72px] flex-col gap-1">
          <span className="font-display text-2xl leading-tight text-text">{paso.titulo}</span>
          <span className="text-lg text-text-2">«{paso.cita}»</span>
        </figcaption>
      </figure>
      <ol className="flex flex-col gap-2">
        {PASOS.map((p, n) => (
          <li key={p.titulo}>
            <button
              type="button"
              aria-current={n === i ? "step" : undefined}
              onClick={() => {
                setSolo(false);
                setI(n);
              }}
              className={`flex min-h-[48px] w-full items-center gap-3 rounded-[var(--radius-md)] px-4 text-left text-lg ${n === i ? "bg-dark font-semibold text-surface" : "bg-surface text-text shadow-[inset_0_0_0_1px_var(--color-line)]"}`}
            >
              <span className={`font-display tabular-nums ${n === i ? "text-amber" : "text-accent"}`}>{n + 1}</span>
              {p.titulo}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
