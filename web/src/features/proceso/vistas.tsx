// Las piezas visibles de "Crear proceso": sin red ni estado del proceso, para poder probarlas solas.
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Componente, Escena as DatosEscena, Pieza } from "../../lib/motor/dibujar";
import { Escena } from "../../lib/motor/Escena";
import { Boton } from "../../lib/ui/Button";
import { Chip, EncabezadoSeccion } from "../../lib/ui/Piezas";
import type { CambiosPaso } from "./api";
import { AVISO_RESERVADO, frases, sinDibujo, type Aprobacion, type Paso, type Toque } from "./logica";

export const CAMPO = "w-full rounded-[var(--radius-sm)] border border-text-2 bg-surface px-4 py-3 text-lg text-text";

export function Campo({ etiqueta, children }: { etiqueta: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-semibold text-text">{etiqueta}</label>
      {children(id)}
    </div>
  );
}

/**
 * La escena en su marco, siempre a un múltiplo exacto de sus 176 px: 2x (352) y, si se pide grande, 4x en computadora.
 */
export function Cuadro({ escena, componentes, pieza, texto, grande = false }: {
  escena: DatosEscena; componentes: ReadonlyMap<string, Componente>; pieza: Pieza; texto: string; grande?: boolean;
}) {
  return (
    <div className="w-fit max-w-full self-start rounded-[var(--radius-sm)] bg-dark p-[1px] md:p-[4px]"> {/* design-lint: ok · marco fino para que quepan 352 px exactos */}
      <div className={grande ? "w-[352px] max-w-full lg:w-[704px]" : "w-[352px] max-w-full"}> {/* design-lint: ok · 2x y 4x de 176 px: escalado entero (DESIGN.md) */}
        <Escena escena={escena} componentes={componentes} pieza={pieza} texto={texto} />
      </div>
    </div>
  );
}

/** El error de un cambio, junto a lo que se tocó. Se trae a la vista, arriba de la barra de abajo. */
export function ErrorAqui({ mensaje }: { mensaje: string | null | undefined }) {
  const ref = useRef<HTMLParagraphElement>(null);
  // Con llaves: hay navegadores donde scrollIntoView devuelve una promesa, y React la tomaría por limpieza.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, [mensaje]);
  return mensaje ? <p ref={ref} role="alert" className="scroll-mb-24 text-lg text-bad">{mensaje}</p> : null;
}

/** La frase de un paso: se elige del relato en vez de volver a escribirla. */
export function ElegirFrase({ relato, valor, alElegir }: { relato: string; valor: string; alElegir: (f: string) => void }) {
  const opciones = frases(relato);
  return (
    <>
      <Campo etiqueta="Toma una frase de tu relato">
        {(id) => (
          <select id={id} className={`${CAMPO} min-h-12`} value={opciones.includes(valor) ? valor : ""}
            onChange={(e) => e.target.value && alElegir(e.target.value)}>
            <option value="">Elige una frase</option>
            {opciones.map((f, i) => <option key={i} value={f}>{f}</option>)}
          </select>
        )}
      </Campo>
      <Campo etiqueta="La frase, tal como se dijo">
        {(id) => (
          <textarea id={id} className={CAMPO} rows={3} required minLength={3} maxLength={280} value={valor}
            onChange={(e) => alElegir(e.target.value)} />
        )}
      </Campo>
    </>
  );
}

export type AccionesPaso = {
  mover: (paso: Paso, orden: number) => void;
  reservar: (paso: Paso) => void;
  quitar: (paso: Paso) => void;
  /** false: no se guardó; el formulario se queda abierto con lo escrito. */
  corregir: (paso: Paso, cambios: CambiosPaso) => Promise<boolean>;
};

function Corregir({ paso, relato, acciones, alCerrar }: { paso: Paso; relato: string; acciones: AccionesPaso; alCerrar: () => void }) {
  const [titulo, setTitulo] = useState(paso.titulo);
  const [cita, setCita] = useState(paso.cita);
  const [duracion, setDuracion] = useState(paso.duracionDicha ?? "");
  const primero = useRef<HTMLInputElement>(null);
  useEffect(() => {
    primero.current?.focus();
  }, []);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    // Solo se manda lo que cambió: una frase vieja no se vuelve a revisar si no se tocó.
    const cambios: CambiosPaso = {
      ...(titulo.trim() !== paso.titulo ? { titulo: titulo.trim() } : {}),
      ...(cita.trim() !== paso.cita ? { cita: cita.trim() } : {}),
      ...(duracion.trim() !== (paso.duracionDicha ?? "") ? { duracionDicha: duracion.trim() || null } : {}),
    };
    if (Object.keys(cambios).length === 0 || (await acciones.corregir(paso, cambios))) alCerrar();
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      <Campo etiqueta="Nombre del paso">
        {(id) => (
          <input id={id} ref={primero} className={`${CAMPO} min-h-12`} required minLength={2} maxLength={40} value={titulo}
            onChange={(e) => setTitulo(e.target.value)} />
        )}
      </Campo>
      <ElegirFrase relato={relato} valor={cita} alElegir={setCita} />
      <Campo etiqueta="Cuánto suele tardar, si se dijo">
        {(id) => (
          <input id={id} className={`${CAMPO} min-h-12`} maxLength={40} value={duracion} onChange={(e) => setDuracion(e.target.value)} />
        )}
      </Campo>
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" variante="linea" tamano="sm">Guardar cambios</Boton>
        <Boton type="button" variante="linea" tamano="sm" onClick={alCerrar}>Dejarlo como estaba</Boton>
      </div>
    </form>
  );
}

const BOTON_PASO =
  "min-h-12 min-w-12 scroll-mb-24 rounded-[var(--radius-sm)] border border-line bg-surface px-4 text-base font-semibold text-accent aria-disabled:cursor-not-allowed aria-disabled:border-transparent aria-disabled:bg-line aria-disabled:text-text-2";

type ListaProps = {
  pasos: Paso[];
  editable: boolean;
  acciones: AccionesPaso;
  componentes: ReadonlyMap<string, Componente>;
  pieza: Pieza;
  relato: string;
  /** El error del último cambio y el paso donde pasó. */
  error?: { paso: string; mensaje: string } | null;
};

function FilaPaso({ paso, i, total, editable, acciones, componentes, pieza, relato, error }: ListaProps & { paso: Paso; i: number; total: number }) {
  const [modo, setModo] = useState<"ver" | "corregir" | "quitar">("ver");
  const nombre = paso.titulo;
  // En el celular: la frase, luego su escena y al final los cambios. En computadora, la escena va al lado.
  return (
    <li className="grid gap-3 border-t border-line py-4 md:grid-cols-[360px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-6 [&>*]:min-w-0">
      <div className="flex flex-col items-start gap-3 md:col-start-2 md:row-start-1">
        <p className="text-base text-text-2">Paso {i + 1} de {total}</p>
        <div className="w-full break-words">
          <EncabezadoSeccion titulo={nombre} />
        </div>
        <blockquote className="text-lg break-words text-text">«{paso.cita}»</blockquote>
        {paso.duracionDicha && <p className="text-base text-text-2">Suele tardar: {paso.duracionDicha}</p>}
        {paso.reservado && (
          <>
            <Chip tono="ambar">Guardado para el taller</Chip>
            <p className="text-base text-text-2">Tus clientes solo leen: «{AVISO_RESERVADO}».</p>
          </>
        )}
        {sinDibujo(paso, componentes).map((d) => (
          <p key={d} className="text-base text-text-2">Falta dibujar: {d}. Por ahora se ve un dibujo parecido.</p>
        ))}
      </div>
      <div className="flex flex-col md:col-start-1 md:row-span-2 md:row-start-1">
        <Cuadro escena={paso.escena} componentes={componentes} pieza={pieza} texto={`Paso ${i + 1} de ${total}: ${nombre}`} />
      </div>
      <div className="flex flex-col items-start gap-3 md:col-start-2 md:row-start-2">
        {editable && modo === "ver" && (
          <div className="flex w-full flex-wrap items-start gap-x-4 gap-y-2">
            <button type="button" className={BOTON_PASO} aria-label={`Corregir: ${nombre}`} onClick={() => setModo("corregir")}>Corregir</button>
            <details className="open:w-full">
              <summary aria-label={`Cambiar paso: ${nombre}`}
                className="flex min-h-12 scroll-mb-24 cursor-pointer items-center text-base font-semibold text-accent">Cambiar paso</summary>
              <div role="group" aria-label={`Cambiar el paso ${nombre}`} className="flex flex-wrap gap-2 pt-1">
                <button type="button" className={BOTON_PASO} aria-disabled={i === 0} aria-label={`Subir: ${nombre}`}
                  onClick={() => i > 0 && acciones.mover(paso, i - 1)}>Subir</button>
                <button type="button" className={BOTON_PASO} aria-disabled={i === total - 1} aria-label={`Bajar: ${nombre}`}
                  onClick={() => i < total - 1 && acciones.mover(paso, i + 1)}>Bajar</button>
                <button type="button" className={BOTON_PASO} onClick={() => acciones.reservar(paso)}>
                  {paso.reservado ? "Mostrar a clientes" : "Guardar en secreto"}
                </button>
                <button type="button" className={BOTON_PASO} aria-label={`Quitar: ${nombre}`} onClick={() => setModo("quitar")}>Quitar</button>
              </div>
            </details>
          </div>
        )}
        {editable && modo === "quitar" && (
          <div role="group" aria-label={`Quitar el paso ${nombre}`} className="flex flex-wrap items-center gap-2 pt-1">
            <p className="w-full text-lg text-text">¿Quitar este paso? No se puede deshacer.</p>
            <button type="button" className={BOTON_PASO} onClick={() => { setModo("ver"); acciones.quitar(paso); }}>Sí, quitar</button>
            <button type="button" className={BOTON_PASO} autoFocus onClick={() => setModo("ver")}>No, dejarlo</button>
          </div>
        )}
        {editable && modo === "corregir" && (
          <div className="w-full">
            <Corregir paso={paso} relato={relato} acciones={acciones} alCerrar={() => setModo("ver")} />
          </div>
        )}
        <ErrorAqui mensaje={error?.paso === paso.id ? error.mensaje : null} />
      </div>
    </li>
  );
}

/** El relato ya separado: cada paso con su frase y su escena. */
export function ListaDePasos(props: ListaProps) {
  return (
    <ol className="flex flex-col">
      {props.pasos.map((paso, i) => <FilaPaso key={paso.id} {...props} paso={paso} i={i} total={props.pasos.length} />)}
    </ol>
  );
}

/** La pregunta antes de congelar el proceso. */
export function ConfirmarAprobacion({ fase, alTocar, error }: { fase: Aprobacion; alTocar: (t: Toque) => void; error?: string | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const abierto = fase !== "listo";
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      d.showModal();
      d.querySelector<HTMLButtonElement>("[data-cancelar]")?.focus();
    }
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog ref={ref} aria-label="¿Aprobar el proceso?"
      onCancel={(e) => { e.preventDefault(); alTocar("cancelar"); }}
      className="m-auto w-[min(92vw,440px)] rounded-[var(--radius-md)] bg-surface p-6 text-text backdrop:bg-dark/50">
      <div className="flex flex-col gap-4">
        <EncabezadoSeccion titulo="¿Aprobar el proceso?" />
        <p className="text-lg text-text-2">Así queda y ya no se puede editar. Los lotes que abras después seguirán estos pasos.</p>
        {error && <p role="alert" className="text-lg text-bad">{error}</p>}
        <div className="flex flex-wrap gap-3">
          <Boton disabled={fase === "enviando"} onClick={() => alTocar("confirmar")}>
            {fase === "enviando" ? "Aprobando…" : "Sí, aprobar"}
          </Boton>
          <Boton data-cancelar variante="linea" disabled={fase === "enviando"} onClick={() => alTocar("cancelar")}>
            Seguir revisando
          </Boton>
        </div>
      </div>
    </dialog>
  );
}
