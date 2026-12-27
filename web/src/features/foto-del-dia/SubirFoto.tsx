import { useEffect, useState } from "react";
import { mensajeDeError, pedidoDeSubida, revisarArchivo, type FotoDeAviso } from "./logica";
import { useSrcDeFoto } from "./useFoto";
import { VistaSubirFoto } from "./VistaSubirFoto";

export type SubirFotoProps = {
  loteId: number;
  /** El aviso vigente al que se le pone la foto. */
  eventoId: number;
  clave: string;
  /** La que ya tiene ese aviso, si tiene. */
  actual?: FotoDeAviso | null;
  paso?: string;
  /** Un paso reservado todavía no lo ve el público. */
  reservado?: boolean;
  onGuardada?: (foto: FotoDeAviso) => void;
};

function Formulario({ loteId, eventoId, clave, actual = null, paso, reservado, onGuardada }: SubirFotoProps) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [previaSrc, setPrevia] = useState<string | null>(null);
  const [subida, setSubida] = useState<FotoDeAviso | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actualSrc = useSrcDeFoto(subida ?? actual, clave);

  useEffect(() => {
    if (!archivo) return setPrevia(null);
    const url = URL.createObjectURL(archivo);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  const elegir = (nuevo: File) => {
    const problema = revisarArchivo(nuevo);
    setError(problema);
    setArchivo(problema ? null : nuevo);
  };

  const guardar = async () => {
    if (!archivo || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      const { url, init } = pedidoDeSubida(loteId, eventoId, clave, archivo);
      const r = await fetch(url, init);
      const cuerpo = (await r.json().catch(() => null)) as { foto?: FotoDeAviso } | null;
      if (!r.ok || !cuerpo?.foto) {
        // Si el archivo no sirve, se quita la vista previa: guardarlo otra vez daría lo mismo.
        if (r.status === 413 || r.status === 415) setArchivo(null);
        return setError(mensajeDeError(r.status));
      }
      setSubida(cuerpo.foto);
      setArchivo(null);
      onGuardada?.(cuerpo.foto);
    } catch {
      setError("No pudimos conectar con el taller. Revisa tu conexión y vuelve a intentarlo.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <VistaSubirFoto actualSrc={actualSrc} previaSrc={previaSrc} paso={paso} reservado={reservado} enviando={enviando} error={error}
      guardada={subida !== null && error === null} onElegir={elegir} onGuardar={() => void guardar()} />
  );
}

/** Para la maestra. Al cambiar de aviso empieza de cero. */
export function SubirFoto(props: SubirFotoProps) {
  return <Formulario key={`${props.loteId}-${props.eventoId}`} {...props} />;
}
