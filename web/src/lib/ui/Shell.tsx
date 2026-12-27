import { useEffect, useRef, type ReactNode } from "react";
import { Boton } from "./Button";
import { Taller } from "./taller/Taller";
import { ROLES, type Rol } from "./roles";

export type Entrada = { id: string; texto: string; activa?: boolean; onElegir: () => void };

/** Marca: el nombre con IA en ámbar, siempre así. */
export function Marca() {
  return (
    <span className="font-display text-2xl text-text">
      Artesan<span className="text-accent">IA</span>
    </span>
  );
}

/**
 * Barra de vistas. En escritorio, píldoras en la cabecera. En 390 y 360 px, una barra fija abajo donde
 * caben seis entradas: cada una mide lo que pide su palabra más larga. Si no caben, la barra se desplaza y
 * la vista activa queda siempre a la vista.
 */
export function BarraVistas({ entradas }: { entradas: Entrada[] }) {
  const lista = useRef<HTMLUListElement>(null);
  const activa = entradas.find((e) => e.activa)?.id;
  useEffect(() => {
    // Se mueve solo la barra: scrollIntoView también movería la página.
    const barra = lista.current;
    const boton = barra?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!barra || !boton) return;
    const centrar = () => {
      const b = barra.getBoundingClientRect();
      const a = boton.getBoundingClientRect();
      barra.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
    };
    // Las palabras cambian de ancho cuando llegan las fuentes; observar también avisa la primera vez.
    const medidas = new ResizeObserver(centrar);
    medidas.observe(barra);
    for (const entrada of barra.children) medidas.observe(entrada);
    return () => medidas.disconnect();
  }, [activa, entradas.length]);
  return (
    <nav aria-label="Vistas" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface md:static md:min-w-0 md:border-t-0 md:bg-transparent">
      <ul ref={lista} className="mx-auto flex max-w-[1200px] gap-0.5 overflow-x-auto px-1 py-2 md:justify-start md:gap-1 md:p-0 lg:gap-2">
        {entradas.map((e) => (
          <li key={e.id} className="flex-auto md:flex-none">
            <button
              type="button"
              aria-current={e.activa ? "page" : undefined}
              onClick={e.onElegir}
              className={`min-h-[48px] w-full min-w-[48px] rounded-[var(--radius-md)] px-1 text-[16px] leading-tight font-semibold text-balance md:w-auto md:whitespace-nowrap md:px-2 lg:px-4 md:text-base md:leading-normal ${
                e.activa ? "bg-surface text-text shadow-[inset_0_-4px_0_var(--color-amber)]" : "text-text-2 hover:text-text"
              }`}
            >
              {e.texto}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Quién está usando la app: la etiqueta del rol y un botón para cambiarlo. Sin rol, la barra no muestra vistas. */
export function RolActivo({ rol, alCambiar }: { rol?: Rol; alCambiar: () => void }) {
  if (!rol) return null;
  return (
    <div className="flex items-center gap-3">
      <span className="rounded-full bg-surface px-3 py-1 text-base font-semibold text-text shadow-[inset_0_0_0_1px_var(--color-line)]">
        Entras como: {ROLES[rol].nombre}
      </span>
      <Boton variante="linea" tamano="sm" onClick={alCambiar}>Cambiar</Boton>
    </div>
  );
}

/** La entrada: qué es ArtesanIA, la escena del taller como héroe y la pregunta de rol. Solo elige rol; no muestra vistas. */
export function EleccionRol({ alElegir }: { alElegir: (rol: Rol) => void }) {
  return (
    <section aria-labelledby="quien-eres" className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <h1 id="quien-eres" className="font-display text-[40px] leading-tight text-text md:text-[56px]">¿Quién eres?</h1>
        <p className="max-w-[60ch] text-lg text-text-2">
          ArtesanIA convierte la historia de una pieza hecha a mano en un proceso que se puede seguir paso a paso, desde el barro hasta el horno.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {(Object.keys(ROLES) as Rol[]).map((rol) => (
          <button
            key={rol}
            type="button"
            onClick={() => alElegir(rol)}
            className={`flex min-h-[48px] flex-col items-start gap-1 rounded-[var(--radius-lg)] p-4 text-left shadow-[inset_0_0_0_1px_var(--color-line)] hover:shadow-[inset_0_0_0_2px_var(--color-accent)] ${rol === "clienta" ? "bg-accent" : "bg-surface"}`}
          >
            <span className={`font-display text-[28px] ${rol === "clienta" ? "text-accent-ink" : "text-text"}`}>{ROLES[rol].nombre}</span>
            <span className={`text-base ${rol === "clienta" ? "text-accent-ink" : "text-text-2"}`}>{ROLES[rol].pregunta}</span>
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-[var(--radius-lg)]">
        <Taller ratio={0.4} etiqueta="El taller: jarras de barro en distintos pasos" />
      </div>
    </section>
  );
}

/** Cáscara de la app: cabecera con la marca, el rol y las vistas; el contenido va debajo. */
export function AppShell({
  entradas,
  rol,
  alCambiarRol,
  guia,
  children,
}: {
  entradas: Entrada[];
  rol?: Rol;
  alCambiarRol: () => void;
  guia?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 pt-6 md:flex-row md:items-center md:justify-between md:px-8">
        <Marca />
        <RolActivo rol={rol} alCambiar={alCambiarRol} />
        {rol && <BarraVistas entradas={entradas} />}
      </header>
      <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-8 md:px-8 md:pb-16">
        {guia && rol && <p className="mb-6 text-base text-text-2">{guia}</p>}
        {children}
      </main>
    </div>
  );
}

/** Cabecera de una vista: título serif, una línea de apoyo y acciones a la derecha. */
export function EncabezadoVista({ titulo, apoyo, acciones }: { titulo: string; apoyo?: string; acciones?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="flex max-w-[60ch] flex-col gap-2">
        <h1 className="font-display text-[40px] leading-tight text-text md:text-[56px]">{titulo}</h1>
        {apoyo && <p className="text-lg text-text-2">{apoyo}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-3">{acciones}</div>}
    </header>
  );
}

/** Retícula de una vista: "panel" (principal + lateral), "lista" (una columna) o "flujo" (pasos). */
export function DisenoVista({ receta, children }: { receta: "panel" | "lista" | "flujo"; children: ReactNode }) {
  const grid = {
    panel: "grid gap-8 md:grid-cols-[minmax(0,1fr)_360px]",
    lista: "flex flex-col gap-6",
    flujo: "grid gap-8 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
  }[receta];
  // [&>*]:min-w-0: cada columna puede encogerse; sin esto un canvas ancho empuja toda la página
  return <div className={`${grid} [&>*]:min-w-0`}>{children}</div>;
}
