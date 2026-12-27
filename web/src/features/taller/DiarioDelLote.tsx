import { useEffect, useRef, useState, type ReactNode } from "react";
import { Boton } from "../../lib/ui/Button";
import { EncabezadoSeccion } from "../../lib/ui/Piezas";
import { AvisarPaso } from "../aviso/AvisarPaso";
import { ultimaDelPaso, type FotoDeAviso } from "../foto-del-dia/logica";
import { SubirFoto } from "../foto-del-dia/SubirFoto";
import { useSrcDeFoto } from "../foto-del-dia/useFoto";
import { cargarFotos } from "./api";
import { avisoParaFoto } from "./diario";
import type { Lote } from "./logica";

type Abierto = "aviso" | "foto" | null;

/** Ventana modal nativa: atrapa el foco, Escape la cierra y al cerrar el foco vuelve al botón que la abrió. */
function Ventana({ abierta, nombre, onCerrar, children }: { abierta: boolean; nombre: string; onCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) d.showModal();
    if (!abierta && d.open) d.close();
  }, [abierta]);

  return (
    <dialog
      ref={ref}
      aria-label={nombre}
      onClose={() => {
        if (abierta) onCerrar();
      }}
      // El aviso trae su propio marco: aquí se le quita, para que la ventana sea el único.
      className="m-auto max-h-[90dvh] w-[min(92vw,560px)] overflow-y-auto rounded-[var(--radius-md)] bg-surface p-6 text-text backdrop:bg-dark/50 [&_img]:max-h-[40dvh] [&_section]:border-0 [&_section]:bg-transparent [&_section]:p-0"
    >
      {abierta && (
        <div className="flex flex-col gap-4">
          {children}
          <Boton variante="linea" tamano="sm" className="self-start" onClick={onCerrar}>Cerrar</Boton>
        </div>
      )}
    </dialog>
  );
}

type Props = {
  lote: Lote;
  clave: string;
  /** El taller pudo anotar un aviso: hay que volver a pedir el lote. */
  alCambiarElLote: () => void;
};

/** Lo secundario de cada lote: avisar con voz o texto y la foto del día. El botón relleno sigue siendo el de avisar. */
export function DiarioDelLote({ lote, clave, alCambiarElLote }: Props) {
  const [abierto, setAbierto] = useState<Abierto>(null);
  const [fotos, setFotos] = useState<FotoDeAviso[]>([]);
  const aviso = avisoParaFoto(lote);
  const eventoId = aviso?.eventoId ?? null;

  useEffect(() => {
    if (eventoId === null) return;
    let vigente = true;
    cargarFotos(lote.id, clave)
      .then((nuevas) => vigente && setFotos(nuevas))
      .catch(() => undefined); // sin la lista se puede subir igual
    return () => {
      vigente = false;
    };
  }, [lote.id, clave, eventoId]);

  const foto = aviso ? ultimaDelPaso(fotos, aviso.pasoId) : null;
  const src = useSrcDeFoto(foto, clave);
  const paso = aviso?.titulo ?? undefined;
  if (lote.punto.estado === "lista" && !aviso) return null;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {lote.punto.estado !== "lista" && (
          <Boton variante="linea" tamano="sm" aria-haspopup="dialog" onClick={() => setAbierto("aviso")}>Avisar con voz o texto</Boton>
        )}
        {aviso && (
          <Boton variante="linea" tamano="sm" aria-haspopup="dialog" onClick={() => setAbierto("foto")}>
            {foto ? "Cambiar la foto" : "Subir foto del día"}
          </Boton>
        )}
      </div>

      {aviso && src && (
        <figure className="flex items-center gap-4">
          <img src={src} alt={`Foto del día${paso ? ` del paso ${paso}` : ""}`} className="size-24 shrink-0 rounded-[var(--radius-md)] bg-bg object-cover" />
          <figcaption className="text-base text-text-2">
            {aviso.reservado ? "Foto de un paso reservado: solo la ve el taller." : "Foto del día de este paso."}
          </figcaption>
        </figure>
      )}
      <Ventana
        abierta={abierto === "aviso"}
        nombre="Avisar con voz o texto"
        onCerrar={() => {
          setAbierto(null);
          // Si la conexión se cortó al confirmar no se sabe qué quedó: se vuelve a leer.
          alCambiarElLote();
        }}
      >
        <AvisarPaso loteId={lote.id} claveMaestro={clave} alConfirmar={alCambiarElLote} />
      </Ventana>

      <Ventana abierta={abierto === "foto" && aviso !== null} nombre="Foto del día" onCerrar={() => setAbierto(null)}>
        {aviso && (
          <>
            <EncabezadoSeccion titulo={paso ? `Foto de «${paso}»` : "Foto del día"}>
              {aviso.reservado && <p className="text-lg text-text-2">Este paso es reservado: la foto solo la ve el taller.</p>}
            </EncabezadoSeccion>
            <SubirFoto
              loteId={lote.id}
              eventoId={aviso.eventoId}
              reservado={aviso.reservado}
              clave={clave}
              actual={foto}
              paso={paso}
              onGuardada={(nueva) => setFotos((previas) => [...previas.filter((f) => f.eventoId !== nueva.eventoId), nueva])}
            />
          </>
        )}
      </Ventana>
    </div>
  );
}
