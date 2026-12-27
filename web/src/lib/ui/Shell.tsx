import { useEffect, useRef, type ReactNode } from "react";
import { Boton } from "./Button";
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
    <div className="flex items-center gap-2 md:gap-3">
      <span className="rounded-full bg-surface px-2 py-1 md:px-3 text-base font-semibold text-text shadow-[inset_0_0_0_1px_var(--color-line)]">
        <span className="sr-only md:not-sr-only">Entras como: </span>
        {ROLES[rol].nombre}
      </span>
      <Boton variante="linea" tamano="sm" onClick={alCambiar}>Cambiar</Boton>
    </div>
  );
}

/**
 * Cáscara de la app: cabecera con la marca, el rol y las vistas; el contenido va debajo.
 * En celular el rol va junto a la marca y la guía no se muestra: la acción de la vista debe caber sin deslizar.
 */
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
      <header className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-2 gap-y-2 px-4 pt-6 md:flex-nowrap md:gap-4 md:px-8">
        <Marca />
        <RolActivo rol={rol} alCambiar={alCambiarRol} />
        {entradas.length > 0 && <BarraVistas entradas={entradas} />}
      </header>
      <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-8 md:px-8 md:pb-16">
        {guia && rol && <p className="mb-6 hidden text-base text-text-2 md:block">{guia}</p>}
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
