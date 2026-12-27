import { lineaDePasos, type PasoDeLinea, type PuntoDeLinea, type Renglon } from "./estado";

export type LineaDePasosProps = {
  pasos: readonly PasoDeLinea[];
  /** El punto que confirmó el taller. null: todavía no hay lote y todos los pasos se pueden ver. */
  punto: PuntoDeLinea | null;
  /** El número del paso cuya escena se está viendo. */
  viendo?: number | null;
  /** Se llama con el número del paso, solo para los que se pueden ver. */
  onVer?: (numero: number) => void;
};

const PALABRA = { hecho: "Listo", ahora: "Ahora", falta: "Falta" } as const;
const MARCA = {
  hecho: "border-ok bg-ok text-ok-ink",
  ahora: "border-amber bg-amber text-amber-ink",
  falta: "border-line bg-bg text-text-2",
} as const;

function Contenido({ r, conEstado, abre = false }: { r: Renglon; conEstado: boolean; abre?: boolean }) {
  return (
    <>
      <span aria-hidden className={`z-[1] flex size-8 shrink-0 items-center justify-center rounded-full border text-base font-semibold tabular-nums ${conEstado ? MARCA[r.estado] : MARCA.falta}`}>
        {r.numero}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`text-lg leading-tight ${r.abrible ? "font-semibold text-text" : "text-text-2"}`}>{r.texto}</span>
        {r.duracion && <span className="text-base text-text-2">{r.duracion}</span>}
      </span>
      {conEstado && <span className="shrink-0 text-base text-text-2">{PALABRA[r.estado]}</span>}
      {abre && <span aria-hidden className="shrink-0 text-lg text-accent">›</span>}
    </>
  );
}

/** La línea completa: lo hecho se vuelve a ver, lo que falta se lee apagado y lo que el taller guarda no se abre. */
export function LineaDePasos({ pasos, punto, viendo = null, onVer }: LineaDePasosProps) {
  const renglones = lineaDePasos(pasos, punto);
  return (
    <ol aria-label="Pasos de la pieza" className="flex flex-col">
      {renglones.map((r, i) => {
        const fila = "flex min-h-[56px] w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-left";
        return (
          <li key={r.numero} aria-current={r.estado === "ahora" ? "step" : undefined} className="relative">
            {i < renglones.length - 1 && <span aria-hidden className="absolute -bottom-1/2 left-7 top-1/2 w-px bg-line" />}
            {r.abrible && onVer ? (
              <button
                type="button"
                aria-pressed={viendo === r.numero}
                onClick={() => onVer(r.numero)}
                className={`relative cursor-pointer ${fila} ${viendo === r.numero ? "shadow-[inset_0_0_0_2px_var(--color-accent)]" : "hover:shadow-[inset_0_0_0_1px_var(--color-line)]"}`}
              >
                <Contenido r={r} conEstado={punto !== null} abre />
              </button>
            ) : (
              <div className={`relative ${fila}`}>
                <Contenido r={r} conEstado={punto !== null} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
