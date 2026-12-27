import { Boton, Enlace } from "../Button";
import { Chip, Estadistica, EncabezadoSeccion, InsigniaDato, Leyenda, Superficie } from "../Piezas";
import { DisenoVista, EncabezadoVista } from "../Shell";
import { Taller } from "../taller/Taller";
import { PASO_ACTUAL, PASOS } from "./pasos";

// Las tres pantallas que copian las demás: P3 Mi pieza (la escena primero), P4 El lote y P2 La pieza.
// Textos en segunda persona, sin tono técnico. Los números del lote son de ejemplo y se marcan así.

const paso = PASOS[PASO_ACTUAL];

/** P3 · Mi pieza: la escena del paso actual, lo primero que se ve, en 390 y en 1280. */
export function MiPieza() {
  return (
    <div className="flex flex-col gap-8">
      <Taller foco={306} etiqueta={`Tu jarra azul, todavía en barro, ${paso.titulo.toLowerCase()}`} className="rounded-[var(--radius-lg)] md:h-auto" />
      <DisenoVista receta="panel">
        <Superficie className="flex flex-col gap-6">
          <EncabezadoVista
            titulo="Tu jarra azul, todavía en barro"
            apoyo={`Paso ${PASO_ACTUAL + 1} de 7: ${paso.titulo.toLowerCase()}.`}
          />
          <p className="text-lg text-text">“{paso.cita}”</p>
          <p className="text-base text-text-2">Desde el 12 de diciembre · lo confirmó el taller</p>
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
            <Chip tono="ambar">Ahora: 3</Chip>
            <Chip>Faltan: 4</Chip>
          </div>
        </Superficie>
        <Superficie className="flex flex-col gap-4">
          <EncabezadoSeccion titulo="Avisos">
            <p className="text-base text-text-2">Te avisamos cuando entre al horno.</p>
          </EncabezadoSeccion>
          <p className="text-base text-text">La primera quema va después de secar. Te avisamos cuando la maestra la meta al horno.</p>
          <Boton variante="linea" tamano="sm">Avísame cuando entre al horno</Boton>
        </Superficie>
      </DisenoVista>
    </div>
  );
}

/** P4 · El lote: un horno de 40 lugares que se llenan en vivo; apartados, guardados y libres. */
export function ElLote() {
  const apartados = 21, guardados = 5, reserva = 3, libres = 40 - apartados - guardados - reserva;
  const celdas = Array.from({ length: 40 }, (_, i) =>
    i < apartados ? "apartado" : i < apartados + guardados ? "guardado" : i < apartados + guardados + reserva ? "reserva" : "libre",
  );
  const estilo: Record<string, string> = {
    apartado: "bg-accent border-accent",
    guardado: "bg-amber border-amber",
    reserva: "bg-clay border-clay",
    libre: "bg-surface border-line",
  };
  return (
    <div className="flex flex-col gap-8">
      <EncabezadoVista titulo="El lote de esta quema" apoyo="Cuarenta lugares en el horno. Se llenan en vivo conforme la gente aparta su pieza." acciones={<InsigniaDato>Ejemplo ficticio</InsigniaDato>} />
      <DisenoVista receta="flujo">
        <Superficie className="flex flex-col gap-6">
          <ol className="grid grid-cols-8 gap-2 sm:gap-3" aria-label="Cuarenta lugares del horno">
            {celdas.map((c, i) => (
              <li key={i} className={`aspect-square rounded-[var(--radius-sm)] border-2 ${estilo[c]}`}>
                <span className="sr-only">{`Lugar ${i + 1}: ${c}`}</span>
              </li>
            ))}
          </ol>
          <Leyenda
            items={[
              { tono: "ambar", texto: `Guardados para el puesto (${guardados})` },
              { tono: "ok", texto: `Apartados (${apartados})` },
              { tono: "neutro", texto: `Libres (${libres})` },
            ]}
          />
        </Superficie>
        <Superficie className="flex flex-col gap-6">
          <Estadistica valor={apartados} etiqueta="piezas apartadas" />
          <Estadistica valor={libres} etiqueta="lugares libres" />
          <p className="text-base text-text-2">{reserva} lugares quedan de reserva por si algo se rompe.</p>
          <Enlace variante="principal" tamano="md">Apartar mi lugar</Enlace>
        </Superficie>
      </DisenoVista>
    </div>
  );
}

/** P2 · La pieza: la jarra, su proceso y el botón de apartar. El precio y la medida se confirman con el maestro. */
export function LaPieza() {
  return (
    <div className="flex flex-col gap-8">
      <DisenoVista receta="flujo">
        <div className="flex flex-col gap-4">
          <Taller foco={306} etiqueta="Jarra azul de pincel, en su repisa" className="rounded-[var(--radius-lg)]" />
        </div>
        <Superficie className="flex flex-col gap-6">
          <EncabezadoVista titulo="Jarra azul" apoyo="Hecha a mano en el Taller Barro Vivo." acciones={<InsigniaDato>Ejemplo ficticio</InsigniaDato>} />
          <p className="text-base text-text-2">Precio y medida: los confirma la maestra antes de apartarla.</p>
          <div className="flex flex-wrap gap-3">
            <Boton tamano="md">Apartar</Boton>
            <Boton variante="linea" tamano="md">Avísame</Boton>
          </div>
          <Chip tono="ambar">Paso 3 de 7: secando a la sombra</Chip>
        </Superficie>
      </DisenoVista>
      <Superficie className="flex flex-col gap-4">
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
    </div>
  );
}

/** Lo que muestra App en cada vista bloqueada (las pantallas reales de cada feature la reemplazan). */
export const VISTAS_BLOQUEADAS = [
  { id: "mi-pieza", texto: "Mi pieza", Componente: MiPieza },
  { id: "el-lote", texto: "El lote", Componente: ElLote },
  { id: "la-pieza", texto: "La pieza", Componente: LaPieza },
] as const;
