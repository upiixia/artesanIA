import { Boton } from "../Button";
import { Chip, Estadistica, EncabezadoSeccion, InsigniaDato, Leyenda, Superficie } from "../Piezas";
import { DisenoVista, EncabezadoVista } from "../Shell";
import { Taller } from "../taller/Taller";
import { PASO_ACTUAL, PASOS } from "./pasos";

// Las tres pantallas que copian las demás. Datos de demo/semilla.json (lote: 40 lugares, 5 para el puesto,
// 3 por rotura, 2 apartados, 30 libres; pieza: 350 pesos, 24 cm). Marcados como "Ejemplo ficticio".

const paso = PASOS[PASO_ACTUAL];
const LUGARES = 40, PUESTO = 5, ROTURA = 3, APARTADOS = 2;
const LIBRES = LUGARES - PUESTO - ROTURA - APARTADOS;

/** P3 · Mi pieza: escena a la izquierda (lo primero que se ve); título, paso y cita a la derecha. */
export function MiPieza() {
  return (
    <DisenoVista receta="panel">
      <div className="flex flex-col gap-3">
        <div className="overflow-hidden rounded-[var(--radius-lg)]">
          <Taller fx={300} fy={150} ventana={360} ratio={0.62} etiqueta={`Tu jarra, todavía en barro, ${paso.titulo.toLowerCase()}`} />
        </div>
        <p className="text-base text-text-2">La tuya: la de barro crudo, secando a la sombra.</p>
      </div>
      <Superficie className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <InsigniaDato>Ejemplo ficticio</InsigniaDato>
          <EncabezadoVista titulo="Tu jarra azul" apoyo={`Paso ${PASO_ACTUAL + 1} de 7: ${paso.titulo.toLowerCase()}.`} />
        </div>
        <p className="text-lg text-text">“{paso.cita}”</p>
        <p className="text-base text-text-2">Desde el 12 de diciembre. Lo confirmó la maestra.</p>
        <ol className="grid grid-cols-7 gap-1" aria-label="Pasos de tu pieza">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className="flex flex-col gap-1">
              <span className={`h-2 rounded-full ${i < PASO_ACTUAL ? "bg-ok" : i === PASO_ACTUAL ? "bg-amber" : "bg-line"}`} />
              <span className="sr-only">{`${i + 1}. ${p.titulo}${i < PASO_ACTUAL ? ", listo" : i === PASO_ACTUAL ? ", ahora" : ""}`}</span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <Chip tono="ok">Listos: 2</Chip>
          <Chip tono="ambar">Ahora: 1</Chip>
          <Chip>Faltan: 4</Chip>
        </div>
        <Boton variante="linea" tamano="sm">Avísame cuando entre al horno</Boton>
      </Superficie>
    </DisenoVista>
  );
}

/** Horno en pixeles: 40 lugares dentro del cuerpo de ladrillo, coloreados por estado. */
function Horno() {
  const estados: ("apartado" | "puesto" | "rotura" | "libre")[] = [];
  for (let i = 0; i < LUGARES; i++) {
    estados.push(i < APARTADOS ? "apartado" : i < APARTADOS + PUESTO ? "puesto" : i < APARTADOS + PUESTO + ROTURA ? "rotura" : "libre");
  }
  const color: Record<string, string> = {
    apartado: "var(--color-accent)",
    puesto: "var(--color-amber)",
    rotura: "var(--color-clay)",
    libre: "var(--color-surface)",
  };
  return (
    <svg viewBox="0 0 240 176" role="img" aria-label="Horno con cuarenta lugares" className="mx-auto block h-auto w-full max-w-[520px] [image-rendering:pixelated]" shapeRendering="crispEdges">
      <rect x="0" y="0" width="240" height="176" style={{ fill: "#a6523a" }} />
      {Array.from({ length: 12 }, (_, r) => (
        <rect key={r} x="0" y={r * 15} width="240" height="1" style={{ fill: "#8a3f2b" }} />
      ))}
      {Array.from({ length: 8 }, (_, c) => (
        <rect key={c} x={c * 30 + (c % 2) * 15} y="0" width="1" height="176" style={{ fill: "#8a3f2b" }} />
      ))}
      <rect x="10" y="14" width="220" height="150" style={{ fill: "#1e1714" }} />
      {estados.map((e, i) => {
        const c = i % 8, r = Math.floor(i / 8);
        const x = 18 + c * 26, y = 22 + r * 25;
        return (
          <g key={i}>
            <rect x={x} y={y} width="20" height="20" style={{ fill: color[e], stroke: "#1e1714", strokeWidth: 1 }} />
            {e !== "libre" && <rect x={x + 6} y={y + 3} width="8" height="3" style={{ fill: "#fffaf1", opacity: 0.7 }} />}
          </g>
        );
      })}
    </svg>
  );
}

/** P4 · El lote: el horno de 40 lugares que se llena; la leyenda coincide con los colores. */
export function ElLote() {
  return (
    <div className="flex flex-col gap-8">
      <EncabezadoVista
        titulo="El lote de esta quema"
        apoyo="Cuarenta lugares en el horno. Se llenan en vivo conforme la gente aparta su pieza."
        acciones={<InsigniaDato>Ejemplo ficticio</InsigniaDato>}
      />
      <DisenoVista receta="flujo">
        <Superficie>
          <Horno />
        </Superficie>
        <Superficie className="flex flex-col gap-6">
          <Leyenda
            items={[
              { muestra: "bg-accent border-accent", texto: `Apartados (${APARTADOS})` },
              { muestra: "bg-amber border-amber", texto: `Guardados para el puesto (${PUESTO})` },
              { muestra: "bg-clay border-clay", texto: `Guardados por rotura (${ROTURA})` },
              { muestra: "bg-surface border-line", texto: `Libres (${LIBRES})` },
            ]}
          />
          <Estadistica valor={APARTADOS} etiqueta="piezas apartadas" />
          <Estadistica valor={LIBRES} etiqueta="lugares libres" />
          <Boton tamano="md">Apartar mi lugar</Boton>
        </Superficie>
      </DisenoVista>
    </div>
  );
}

/** P2 · La pieza: encuadre cercano de la jarra en su repisa, con precio, medida y el botón de apartar. */
export function LaPieza() {
  return (
    <DisenoVista receta="flujo">
      <div className="overflow-hidden rounded-[var(--radius-lg)]">
        <Taller fx={280} fy={135} ventana={300} ratio={0.8} etiqueta="Jarra de barro en su repisa, secando a la sombra" />
      </div>
      <Superficie className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <InsigniaDato>Ejemplo ficticio</InsigniaDato>
          <EncabezadoVista titulo="Jarra azul" apoyo="Hecha a mano en el taller." />
        </div>
        <dl className="grid grid-cols-2 gap-4 text-base">
          <div><dt className="text-text-2">Precio</dt><dd className="font-display text-[32px] leading-tight tabular-nums">350 pesos</dd></div>
          <div><dt className="text-text-2">Alto</dt><dd className="font-display text-[32px] leading-tight tabular-nums">24 cm</dd></div>
          <div className="col-span-2"><dt className="text-text-2">Lugares libres en el lote</dt><dd className="font-display text-[32px] leading-tight tabular-nums">{LIBRES}</dd></div>
        </dl>
        <div className="flex flex-wrap gap-3">
          <Boton tamano="md">Apartar</Boton>
          <Boton variante="linea" tamano="md">Avísame</Boton>
        </div>
        <Chip tono="ambar">Paso 3 de 7</Chip>
      </Superficie>
      <Superficie className="flex flex-col gap-4 md:col-span-2">
        <EncabezadoSeccion titulo="Cómo se hace" />
        <ol className="grid gap-3 md:grid-cols-2">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className={`flex gap-3 rounded-[var(--radius-sm)] p-3 text-lg ${i === PASO_ACTUAL ? "bg-amber/25 text-text" : "text-text-2"}`}>
              <span className="font-semibold tabular-nums">{i + 1}</span>
              <span>{p.titulo}</span>
            </li>
          ))}
        </ol>
      </Superficie>
    </DisenoVista>
  );
}

/** Lo que muestra App en cada vista bloqueada (las pantallas reales de cada feature la reemplazan). */
export const VISTAS_BLOQUEADAS = [
  { id: "mi-pieza", texto: "Mi pieza", Componente: MiPieza },
  { id: "el-lote", texto: "El lote", Componente: ElLote },
  { id: "la-pieza", texto: "La pieza", Componente: LaPieza },
] as const;
