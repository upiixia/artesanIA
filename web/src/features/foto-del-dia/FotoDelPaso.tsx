import { useState, type ReactNode } from "react";
import { EncabezadoSeccion } from "../../lib/ui/Piezas";
import { fechaDeFoto, type FotoDeAviso } from "./logica";
import { useSrcDeFoto } from "./useFoto";

export type FotoDelPasoProps = {
  /** El dibujo del paso, por ejemplo <Escena />. */
  dibujo: ReactNode;
  /** null: ese paso no tiene foto y solo se ve el dibujo. */
  foto: FotoDeAviso | null;
  /** El nombre del paso, para describir la foto a quien no la ve. */
  paso?: string;
  /** La clave del taller: hace falta para ver la foto de un paso reservado. */
  clave?: string;
};

/** Para el cliente: la foto del taller manda y el dibujo acompaña, cada uno con su nombre. */
export function FotoDelPaso({ dibujo, foto, paso, clave }: FotoDelPasoProps) {
  const src = useSrcDeFoto(foto, clave);
  const [rota, setRota] = useState<string | null>(null);
  const hayFoto = foto !== null && src !== null && src !== rota;
  const fecha = hayFoto ? fechaDeFoto(foto.fecha) : "";
  return (
    <div className="@container">
      <div className={hayFoto ? "grid gap-6 @xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @xl:items-start" : ""}>
        {hayFoto && (
          <figure className="flex min-w-0 flex-col gap-3">
            <img
              src={src}
              alt={`Foto del taller${paso ? ` del paso ${paso}` : ""}, ${fecha}`}
              onError={() => setRota(src)}
              className="max-h-[70vh] w-full rounded-[var(--radius-lg)] bg-surface object-contain"
            />
            <figcaption><EncabezadoSeccion titulo={`Foto del taller, ${fecha}`} /></figcaption>
          </figure>
        )}
        <figure className="flex min-w-0 flex-col gap-3">
          <div className="overflow-hidden rounded-[var(--radius-lg)]">{dibujo}</div>
          <figcaption className="text-base text-text-2">Dibujo del paso</figcaption>
        </figure>
      </div>
    </div>
  );
}
