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
      <div className={hayFoto ? "grid gap-8 @3xl:grid-cols-[auto_352px] @3xl:items-start @3xl:justify-start" : ""}>
        {hayFoto && (
          <figure className="flex min-w-0 flex-col gap-3">
            <img
              src={src}
              alt={`Foto del taller${paso ? ` del paso ${paso}` : ""}, ${fecha}`}
              onError={() => setRota(src)}
              className="h-auto max-h-[60vh] w-auto max-w-full self-start rounded-[var(--radius-lg)]"
            />
            {/* La fecha va arriba para verse al entrar; balanceada, no parte "12 de diciembre". */}
            <figcaption className="order-first text-balance"><EncabezadoSeccion titulo={`Foto del taller, ${fecha}`} /></figcaption>
          </figure>
        )}
        <figure className="flex min-w-0 flex-col gap-3">
          {/* El dibujo mide 176 de ancho y se ve a 2x (a 4x si sobra lugar). En un teléfono angosto no se achica: se recortan los lados. */}
          <div className={`flex w-full justify-center overflow-hidden rounded-[var(--radius-lg)] @[352px]:w-[352px] ${hayFoto ? "" : "@[704px]:w-[704px]"}`}>{/* design-lint: ok, múltiplos enteros del dibujo en px (aquí 1 rem son 18 px) */}
            <div className={`w-[352px] shrink-0 ${hayFoto ? "" : "@[704px]:w-[704px]"}`}>{dibujo}</div>{/* design-lint: ok, mismo motivo */}
          </div>
          <figcaption className="text-base text-text-2">Dibujo del paso</figcaption>
        </figure>
      </div>
    </div>
  );
}
