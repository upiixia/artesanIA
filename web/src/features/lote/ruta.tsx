import { useEffect, useMemo, useRef, useState } from "react";
import { EstadoCargando, EstadoError, EstadoVacio } from "../../lib/ui/Estados";
import { Estadistica, InsigniaDato, Leyenda, Superficie } from "../../lib/ui/Piezas";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import { colorDeJarra, debeConsultar, INTERVALO_MS, leerIdLote, lugaresDelHorno, textoDeLugares, type Cifras, type Lugar } from "./logica.js";

/** Lo que devuelve GET /api/lotes/:id (solo los campos que usa esta pantalla). */
type Lote = {
  taller: { ficticio: boolean };
  pieza: { nombre: string; color: string };
  lugares: Cifras;
  ocupados: { turno: number; apodo: string }[];
};

type Estado = { tipo: "cargando" } | { tipo: "listo"; lote: Lote } | { tipo: "error" };

// Forma de la jarra en 9 x 15 pixeles: "#" contorno, "o" cuerpo (color de la pieza), "h" brillo, "." vacío.
const JARRA = [
  "..#####..",
  "...#o#...",
  "..#ooo#..",
  ".#ooooo#.",
  ".#ooooo#.",
  "#hooooo##",
  "#hooooo#.",
  "#ooooooo#",
  "#ooooooo#",
  "#ooooooo#",
  "#ooooooo#",
  "#ooooooo#",
  ".#ooooo#.",
  "..#ooo#..",
  "...###...",
];

/** Una jarra en pixeles, centrada en (x, y) de la arcada. */
function Jarra({ x, y, colorCuerpo }: { x: number; y: number; colorCuerpo: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {JARRA.flatMap((fila, r) =>
        [...fila].map((c, k) => {
          if (c === ".") return null;
          const relleno = c === "#" ? "var(--color-text)" : c === "h" ? "var(--color-surface)" : colorCuerpo;
          return <rect key={`${r}-${k}`} x={k} y={r} width="1" height="1" style={{ fill: relleno }} />;
        }),
      )}
    </g>
  );
}

/** El horno: arco de ladrillo, cuarenta nichos con su repisa y la jarra que está dentro de cada uno. */
function Horno({ lugares, colorPieza }: { lugares: Lugar[]; colorPieza: string }) {
  const cuenta = (l: Lugar) => lugares.filter((x) => x === l).length;
  const descripcion = `Horno con ${lugares.length} lugares: ${cuenta("apartado")} apartados, ${cuenta("guardado")} guardados y ${cuenta("libre")} libres.`;
  return (
    <svg
      viewBox="0 0 320 240"
      role="img"
      aria-label={descripcion}
      className="mx-auto block h-auto w-[min(100%,calc(min(46vh,440px)*4/3))]"
      shapeRendering="crispEdges"
    >
      <rect x="0" y="0" width="320" height="240" style={{ fill: "var(--color-ladrillo, var(--color-clay))" }} />
      {Array.from({ length: 15 }, (_, r) => (
        <g key={`junta-${r}`}>
          <rect x="0" y={r * 16} width="320" height="1" style={{ fill: "var(--color-ladrillo-junta, var(--color-text-2))" }} />
          {Array.from({ length: 10 }, (_, k) => (
            <rect key={k} x={(r % 2) * 16 + k * 32} y={r * 16} width="1" height="16" style={{ fill: "var(--color-ladrillo-junta, var(--color-text-2))" }} />
          ))}
        </g>
      ))}
      <path d="M28 212 V90 A132 80 0 0 1 292 90 V212 Z" style={{ fill: "var(--color-dark)" }} />
      {lugares.map((lugar, i) => {
        const c = i % 8;
        const r = Math.floor(i / 8);
        const cx = 44 + c * 34;
        const base = 92 + r * 24;
        return (
          <g key={i} data-lugar={lugar} aria-hidden="true">
            <rect x={cx - 14} y={base + 16} width="28" height="2" style={{ fill: "var(--color-wood)" }} />
            {lugar === "apartado" && <Jarra x={cx - 4} y={base + 1} colorCuerpo={colorPieza} />}
            {lugar === "guardado" && <Jarra x={cx - 4} y={base + 1} colorCuerpo="var(--color-clay)" />}
          </g>
        );
      })}
    </svg>
  );
}

/** Consulta el lote cada tres segundos, solo con la pestaña visible; con ETag, lo que no cambió no vuelve a bajar. */
function useLote(id: number | null): Estado {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  const etiqueta = useRef<string | null>(null);

  useEffect(() => {
    if (id === null) return;
    let vivo = true;
    const consultar = async () => {
      if (!debeConsultar(document.visibilityState === "visible")) return;
      try {
        const r = await fetch(`/api/lotes/${id}`, { headers: etiqueta.current ? { "If-None-Match": etiqueta.current } : {} });
        if (!vivo || r.status === 304) return;
        if (!r.ok) throw new Error("respuesta");
        etiqueta.current = r.headers.get("ETag");
        const lote = (await r.json()) as Lote;
        if (vivo) setEstado({ tipo: "listo", lote });
      } catch {
        if (vivo) setEstado((previo) => (previo.tipo === "listo" ? previo : { tipo: "error" }));
      }
    };
    void consultar();
    const reloj = window.setInterval(consultar, INTERVALO_MS);
    const alVolver = () => void consultar();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      window.clearInterval(reloj);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [id]);

  return estado;
}

export default function ElLote() {
  const id = useMemo(() => leerIdLote(window.location.pathname), []);
  const estado = useLote(id);

  if (id === null) return <EstadoVacio />;
  if (estado.tipo === "cargando") return <EstadoCargando />;
  if (estado.tipo === "error") return <EstadoError onReintentar={() => window.location.reload()} />;

  const { lote } = estado;
  const c = lote.lugares;
  const lugares = lugaresDelHorno(c);
  const colorPieza = colorDeJarra(lote.pieza.color);
  const nombres = lote.ocupados.map((o) => o.apodo).join(", ");

  return (
    <div className="flex flex-col gap-8">
      <EncabezadoVista
        titulo="El lote de esta quema"
        apoyo={`${c.total} lugares en el horno. Se llenan en vivo conforme la gente aparta su pieza.`}
        acciones={lote.taller.ficticio ? <InsigniaDato>Ejemplo ficticio</InsigniaDato> : undefined}
      />
      <DisenoVista receta="flujo">
        <Superficie>
          <Horno lugares={lugares} colorPieza={colorPieza} />
        </Superficie>
        <Superficie className="flex flex-col gap-6">
          <Leyenda
            items={[
              { muestra: "bg-accent border-accent", texto: `Apartados (${c.apartados})` },
              { muestra: "bg-clay border-clay", texto: `Guardados (${c.guardados})` },
              { muestra: "bg-surface border-line", texto: `Libres (${c.disponibles})` },
            ]}
          />
          <Estadistica valor={c.apartados} etiqueta="piezas apartadas" />
          <Estadistica valor={c.disponibles} etiqueta="lugares libres" />
          <p className="text-lg text-text">{textoDeLugares(c)}</p>
          {nombres && <p className="text-base text-text-2">Ya apartaron: {nombres}.</p>}
        </Superficie>
      </DisenoVista>
    </div>
  );
}
