import type { ReactNode } from "react";

/** Un solo nivel de contenedor: fondo de superficie, hairline y radio medio. */
export function Superficie({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[var(--radius-md)] border border-line bg-surface p-6 ${className}`}>{children}</section>;
}

export type Tono = "neutro" | "ok" | "warn" | "bad" | "ambar";
const tonos: Record<Tono, string> = {
  neutro: "bg-bg text-text-2 border-line",
  ok: "bg-ok text-ok-ink border-ok",
  warn: "bg-warn text-warn-ink border-warn",
  bad: "bg-bad text-bad-ink border-bad",
  ambar: "bg-amber text-amber-ink border-amber",
};

/** Estado en palabras y color: nunca solo color. Texto de 16 px o más. */
export function Chip({ tono = "neutro", children }: { tono?: Tono; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full border px-3 py-1 text-base font-semibold ${tonos[tono]}`}>{children}</span>;
}

/** Número grande con su etiqueta. Cifras tabulares. */
export function Estadistica({ valor, etiqueta }: { valor: ReactNode; etiqueta: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-display text-[40px] leading-none tabular-nums text-text">{valor}</span>
      <span className="text-base text-text-2">{etiqueta}</span>
    </div>
  );
}

/** Clave de color: cada tono con su nombre escrito al lado. */
export function Leyenda({ items }: { items: { tono: Tono; texto: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2 text-base text-text-2">
      {items.map((i) => (
        <li key={i.texto} className="flex items-center gap-2">
          <span aria-hidden className={`inline-block size-4 rounded-sm border ${tonos[i.tono].split(" ")[0]} ${tonos[i.tono].split(" ")[2]}`} />
          {i.texto}
        </li>
      ))}
    </ul>
  );
}

/** Título de bloque: serif, sin mayúsculas gritonas ni etiqueta encima. */
export function EncabezadoSeccion({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-display text-[28px] leading-tight text-text">{titulo}</h2>
      {children}
    </div>
  );
}

/** Dato de origen: marca lo que es ficticio o de prueba. */
export function InsigniaDato({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center rounded-sm bg-wood px-2 py-1 text-base text-text">{children}</span>;
}
