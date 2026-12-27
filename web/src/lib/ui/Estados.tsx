import type { ReactNode } from "react";
import { Boton } from "./Button";

// Los tres estados que toda pantalla necesita: vacio, cargando y error. Mismo marco que Superficie.

function Marco({ children, titulo, texto }: { children?: ReactNode; titulo: string; texto: string }) {
  return (
    <div role="status" className="flex flex-col items-start gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-6">
      <p className="font-display text-[28px] leading-tight text-text">{titulo}</p>
      <p className="text-lg text-text-2">{texto}</p>
      {children}
    </div>
  );
}

/** Vacio: dice que falta y da el siguiente paso. */
export function EstadoVacio({ accion, onAccion }: { accion?: string; onAccion?: () => void }) {
  return (
    <Marco titulo="Todavía no hay nada aquí" texto="Cuando el taller tenga piezas o lugares, aparecen en esta página.">
      {accion && <Boton variante="linea" tamano="sm" onClick={onAccion}>{accion}</Boton>}
    </Marco>
  );
}

/** Cargando: el taller sigue trabajando; sin spinner decorativo. */
export function EstadoCargando() {
  return <Marco titulo="Cargando tu pieza…" texto="Un momento: estamos trayendo los pasos del taller." />;
}

/** Error: dice qué pasó en palabras, sin códigos, y ofrece reintentar. */
export function EstadoError({ onReintentar }: { onReintentar?: () => void }) {
  return (
    <Marco titulo="No pudimos traer esto" texto="Revisa tu conexión y vuelve a intentarlo. Tu lugar no se pierde.">
      <Boton tamano="sm" onClick={onReintentar}>Reintentar</Boton>
    </Marco>
  );
}
