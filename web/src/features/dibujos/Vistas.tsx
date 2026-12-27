import { useEffect, useRef } from "react";
import { Boton } from "../../lib/ui/Button";
import { Chip, EncabezadoSeccion, Estadistica, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import type { Componente } from "../../lib/motor/dibujar";
import { Escena } from "../../lib/motor/Escena";
import { aumento, fraseComoSeDibujo, type Biblioteca, type ComoSeDibujo, type Decision, type DibujoNuevo, type PasoVista } from "./logica";

const LADO = 120;
/** Aquí se revisa el dibujo, no la pieza: la escena va sin ella. */
const SIN_PIEZA = () => null;

/** Un solo dibujo, agrandado por un número entero. */
function Dibujo({ componente, texto }: { componente: Componente; texto: string }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const { ancho, alto, paleta, cuadros } = componente;
  const veces = aumento(ancho, alto, LADO);
  useEffect(() => {
    const ctx = lienzo.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, ancho, alto);
    cuadros[0].forEach((renglon, y) => {
      for (let x = 0; x < renglon.length; x++) {
        if (renglon[x] === ".") continue;
        ctx.fillStyle = paleta[parseInt(renglon[x], 12)];
        ctx.fillRect(x, y, 1, 1);
      }
    });
  }, [componente]);
  return (
    <canvas ref={lienzo} width={ancho} height={alto} role="img" aria-label={texto}
      style={{ width: ancho * veces, height: alto * veces, imageRendering: "pixelated" }} />
  );
}

function Muestra({ titulo, componente }: { titulo: string; componente: Componente | undefined }) {
  return (
    <figure className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex h-40 items-center justify-center overflow-hidden rounded-[var(--radius-sm)] bg-wood">
        {componente ? <Dibujo componente={componente} texto={componente.descripcion} /> : <span className="text-base text-text">Sin dibujo</span>}
      </div>
      <figcaption className="text-base text-text-2">{titulo}</figcaption>
    </figure>
  );
}

const AVISO = {
  aprobado: { tono: "ok", texto: "Aprobado", detalle: "Ya se ve en la escena." },
  descartado: { tono: "neutro", texto: "Descartado", detalle: "La escena sigue como estaba." },
} as const;

type FilaProps = {
  dibujo: DibujoNuevo;
  paso: PasoVista | null;
  /** La biblioteca con lo aprobado: con esto se pinta la escena. */
  componentes: Biblioteca;
  /** Lo dibujó una grabación, no un modelo ahora. */
  grabada?: boolean;
  enviando: Decision | null;
  /** Otro dibujo se está guardando: uno a la vez. */
  ocupado?: boolean;
  error: string | null;
  onDecidir: (d: Decision) => void;
};

export function FilaDibujo({ dibujo: d, paso, componentes, grabada = false, enviando, ocupado = enviando !== null, error, onDecidir }: FilaProps) {
  const decidido = d.estado === "borrador" ? null : AVISO[d.estado];
  return (
    <Superficie className="grid gap-6 md:grid-cols-2 md:gap-8">
      <div className="flex min-w-0 flex-col gap-4">
        {grabada && <InsigniaDato>Respuesta grabada</InsigniaDato>}
        <EncabezadoSeccion titulo={d.dibujo.descripcion} />
        <div className="flex gap-4">
          <Muestra titulo="El dibujo nuevo" componente={d.dibujo} />
          {d.sustituto && <Muestra titulo={d.estado === "aprobado" ? "El que se usaba" : d.estado === "borrador" ? "El que se usa mientras" : "El que se usa"} componente={componentes.get(d.sustituto)} />}
        </div>
        <div aria-live="polite" className="flex flex-col gap-3">
          {decidido ? (
            <div className="flex flex-wrap items-center gap-3">
              <Chip tono={decidido.tono}>{decidido.texto}</Chip>
              <span className="text-lg text-text">{decidido.detalle}</span>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Boton disabled={ocupado} onClick={() => onDecidir("aprobar")}>{enviando === "aprobar" ? "Guardando…" : "Aprobar"}</Boton>
              <Boton variante="linea" disabled={ocupado} onClick={() => onDecidir("descartar")}>{enviando === "descartar" ? "Guardando…" : "Descartar"}</Boton>
            </div>
          )}
          {error && <p role="alert" className="text-lg text-bad">{error}</p>}
        </div>
      </div>
      {paso && (
        <figure className="flex w-full max-w-[352px] flex-col gap-2 md:justify-self-end">
          <div className="overflow-hidden rounded-[var(--radius-sm)] bg-dark">
            <Escena escena={paso.escena} componentes={componentes} pieza={SIN_PIEZA} texto={`Así se ve el paso «${paso.titulo}»`} />
          </div>
          <figcaption className="text-base text-text-2">Así se ve el paso «{paso.titulo}»</figcaption>
        </figure>
      )}
    </Superficie>
  );
}

/** Los números que contó el servidor, tal cual. */
export function VistaComoSeDibujo({ datos, grabada }: { datos: ComoSeDibujo; grabada: boolean }) {
  return (
    <section className="flex flex-col gap-4">
      <EncabezadoSeccion titulo="Cómo se dibujó"><p className="text-lg text-text">{fraseComoSeDibujo(datos)}</p></EncabezadoSeccion>
      {datos.total > 0 && (
        <div className="flex flex-wrap gap-x-12 gap-y-4">
          <Estadistica valor={datos.total} etiqueta={datos.total === 1 ? "dibujo en esta pieza" : "dibujos en esta pieza"} />
          <Estadistica valor={datos.yaExistian} etiqueta={datos.yaExistian === 1 ? "ya existía" : "ya existían"} />
          <Estadistica valor={datos.nuevos} etiqueta={datos.nuevos === 1 ? "nuevo para esta pieza" : "nuevos para esta pieza"} />
        </div>
      )}
      {grabada && <InsigniaDato>Respuesta grabada</InsigniaDato>}
    </section>
  );
}
