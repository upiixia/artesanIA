import { useRef } from "react";
import { Boton } from "../../lib/ui/Button";
import { TIPOS, textoDeQuienLaVe } from "./logica";

export type VistaSubirFotoProps = {
  /** La foto guardada de este aviso, ya lista para un <img>. */
  actualSrc: string | null;
  /** La que se acaba de elegir y todavía no se guarda. */
  previaSrc: string | null;
  paso?: string;
  /** Un paso reservado: su foto todavía no la ve el público. */
  reservado?: boolean;
  enviando: boolean;
  error: string | null;
  guardada: boolean;
  onElegir: (archivo: File) => void;
  onGuardar: () => void;
};

/** Un solo botón principal: primero elegir, después guardar. */
export function VistaSubirFoto({ actualSrc, previaSrc, paso, reservado = false, enviando, error, guardada, onElegir, onGuardar }: VistaSubirFotoProps) {
  const campo = useRef<HTMLInputElement>(null);
  const src = previaSrc ?? actualSrc;
  const elegir = () => campo.current?.click();
  const del = paso ? ` del paso ${paso}` : "";
  return (
    <div className="flex flex-col gap-4">
      {src && (
        <figure className="flex flex-col gap-2">
          <img
            src={src}
            alt={previaSrc ? `La foto que elegiste${del}` : `La foto guardada${del}`}
            className="max-h-[360px] w-full rounded-[var(--radius-md)] bg-bg object-contain"
          />
          <figcaption className="text-base text-text-2">{previaSrc ? "Vista previa: todavía no se guarda." : textoDeQuienLaVe(reservado)}</figcaption>
        </figure>
      )}
      <input
        ref={campo}
        type="file"
        accept={TIPOS.join(",")}
        hidden
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          e.target.value = ""; // así se puede volver a elegir el mismo archivo
          if (archivo) onElegir(archivo);
        }}
      />
      {error && <p role="alert" className="text-lg text-bad">{error}</p>}
      <p role="status" className="text-lg font-semibold text-ok empty:hidden">{guardada && !previaSrc ? "Foto guardada." : ""}</p>
      {previaSrc ? (
        <div className="flex flex-col gap-3">
          <Boton onClick={onGuardar} disabled={enviando}>{enviando ? "Guardando…" : "Guardar foto"}</Boton>
          <Boton variante="linea" onClick={elegir} disabled={enviando}>Elegir otra</Boton>
        </div>
      ) : (
        <Boton variante={actualSrc ? "linea" : "principal"} onClick={elegir}>{actualSrc ? "Cambiar la foto" : "Elegir o tomar foto"}</Boton>
      )}
      <p className="text-base text-text-2">JPG, PNG o WebP de hasta 10 MB.</p>
    </div>
  );
}
