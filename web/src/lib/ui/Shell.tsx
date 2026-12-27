import { useEffect, useRef, type ReactNode } from "react";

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
 * Barra de vistas. En escritorio, píldoras en la cabecera. En 390 px, una barra fija abajo: hasta cinco
 * entradas se reparten el ancho (360 px también). Con seis, cada una mide lo justo para que la sexta asome
 * a medias (la pista de que la barra se desliza) y la activa siempre se trae a la vista.
 */
export function BarraVistas({ entradas }: { entradas: Entrada[] }) {
  const lista = useRef<HTMLUListElement>(null);
  const activa = useRef<HTMLLIElement>(null);
  const idActiva = entradas.find((e) => e.activa)?.id;
  // Solo se desliza la barra, nunca la página.
  const traer = (li: HTMLElement | null) => {
    const ul = lista.current;
    if (!ul || !li) return;
    const caja = ul.getBoundingClientRect();
    const r = li.getBoundingClientRect();
    ul.scrollLeft += r.left - caja.left - (ul.clientWidth - r.width) / 2;
  };
  useEffect(() => traer(activa.current), [idActiva]);
  const seis = entradas.length > 5;
  const ancho = seis ? "w-[calc((100vw-28px)/5.5)] flex-none" : "min-w-[64px] flex-1";
  return (
    <nav aria-label="Vistas" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface md:static md:border-t-0 md:bg-transparent">
      <ul ref={lista} className="mx-auto flex max-w-[1200px] gap-1 overflow-x-auto p-2 md:justify-start md:gap-2 md:p-0">
        {entradas.map((e) => (
          <li key={e.id} ref={e.activa ? activa : undefined} className={`${ancho} md:w-auto md:min-w-0 md:flex-none`}>
            <button
              type="button"
              aria-current={e.activa ? "page" : undefined}
              onClick={e.onElegir}
              onFocus={(ev) => traer(ev.currentTarget.parentElement)}
              className={`min-h-[48px] w-full rounded-[var(--radius-md)] ${seis ? "px-0" : "px-1"} text-[16px] leading-tight font-semibold text-balance md:w-auto md:whitespace-nowrap md:px-4 md:text-base md:leading-normal ${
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

/** Cáscara de la app: cabecera con la marca y las vistas; el contenido va debajo. */
export function AppShell({ entradas, children }: { entradas: Entrada[]; children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 pt-6 md:flex-row md:items-center md:justify-between md:px-8">
        <Marca />
        <BarraVistas entradas={entradas} />
      </header>
      <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-8 md:px-8 md:pb-16">{children}</main>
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
