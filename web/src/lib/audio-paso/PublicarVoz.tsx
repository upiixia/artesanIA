import { useEffect, useId, useState } from "react";
import { Boton } from "../ui/Button";
import { microfonoDelNavegador } from "../voz/Grabadora";
import { crearGrabadora, type EstadoGrabadora } from "../voz/grabacion";
import { publicarVoz, retirarVoz, type AudioDePaso } from "./api";
import { VozDelPaso } from "./VozDelPaso";

/** Se detiene sola: así pesa muy por debajo de los 10 MB. */
const MAXIMO_MS = 60_000;

type Props = {
  loteId: number;
  paso: { id: string; titulo: string };
  clave: string;
  /** Lo que ya está publicado en este paso, o null. */
  publicado: AudioDePaso | null;
  alCambiar: (audio: AudioDePaso | null) => void;
};

/**
 * La maestra graba su voz para un paso, la oye y decide. El permiso es de este paso y de nadie más: empieza sin
 * marcar, y sin él no hay botón que publique. Quien la use pone `key={paso.id}` para que no pase de un paso a otro.
 */
export function PublicarVoz({ loteId, paso, clave, publicado, alCambiar }: Props) {
  const idPermiso = useId();
  const [estado, setEstado] = useState<EstadoGrabadora>({ tipo: "lista" });
  const [permiso, setPermiso] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [grabadora] = useState(() =>
    crearGrabadora({
      microfono: microfonoDelNavegador,
      enviar: () => Promise.reject(new Error("Esta nota no se pasa a texto.")),
      alCambiar: setEstado,
      alTexto: () => undefined,
    }));
  useEffect(() => () => grabadora.cerrar(), [grabadora]);

  useEffect(() => {
    if (estado.tipo !== "grabando") return;
    const reloj = setTimeout(() => void grabadora.terminar(), MAXIMO_MS);
    return () => clearTimeout(reloj);
  }, [estado.tipo, grabadora]);

  const nota = estado.tipo === "revisando" ? estado.audio : null;
  useEffect(() => {
    if (!nota) return;
    const nueva = URL.createObjectURL(nota);
    setUrl(nueva);
    return () => {
      URL.revokeObjectURL(nueva);
      setUrl(null);
    };
  }, [nota]);

  const hacer = async (accion: () => Promise<void>) => {
    setOcupado(true);
    setAviso("");
    try {
      await accion();
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo completar. Inténtalo otra vez.");
    } finally {
      setOcupado(false);
    }
  };
  const descartar = () => {
    grabadora.descartar();
    setPermiso(false);
  };
  const publicar = (audio: Blob) => hacer(async () => {
    if (!permiso) return;
    alCambiar(await publicarVoz(loteId, paso.id, clave, audio));
    descartar();
    setAviso("Listo. Tu voz ya se puede oír en este paso.");
  });
  const retirar = () => hacer(async () => {
    await retirarVoz(loteId, paso.id, clave);
    alCambiar(null);
    setAviso("Tu voz se borró de este paso.");
  });

  return (
    <div className="flex flex-col gap-4">
      <p className="text-lg text-text">
        {publicado ? `Tu voz se oye en “${paso.titulo}”.` : `Cuenta con tu voz cómo haces “${paso.titulo}”.`}
      </p>

      {nota ? (
        <>
          <VozDelPaso url={url} texto="Oír mi nota" />
          <label htmlFor={idPermiso} className="flex min-h-[48px] cursor-pointer items-center gap-3 text-lg text-text">
            <input id={idPermiso} type="checkbox" className="size-6 shrink-0 accent-accent" checked={permiso} disabled={ocupado}
              onChange={(e) => setPermiso(e.target.checked)} />
            Sí, quiero que cualquiera pueda oír mi voz en este paso
          </label>
          <div className="flex flex-wrap gap-2">
            <Boton type="button" tamano="sm" disabled={!permiso || ocupado} onClick={() => void publicar(nota)}>Publicar mi voz</Boton>
            <Boton type="button" variante="linea" tamano="sm" disabled={ocupado} onClick={descartar}>Descartar</Boton>
          </div>
        </>
      ) : estado.tipo === "grabando" ? (
        <Boton type="button" tamano="sm" className="self-start" onClick={() => void grabadora.terminar()}>Terminar</Boton>
      ) : (
        <>
          <VozDelPaso url={publicado?.url ?? null} texto="Oír mi voz" />
          <div className="flex flex-wrap gap-2">
            {estado.tipo !== "solo-texto" && (
              <Boton type="button" variante="linea" tamano="sm" disabled={ocupado || estado.tipo === "pidiendo"} onClick={() => {
                setAviso("");
                void grabadora.grabar();
              }}>
                {publicado ? "Grabar otra vez" : "Grabar mi voz"}
              </Boton>
            )}
            {publicado && (
              <Boton type="button" variante="linea" tamano="sm" disabled={ocupado} onClick={() => void retirar()}>Quitar mi voz</Boton>
            )}
          </div>
        </>
      )}

      <p role="status" className="text-base text-text-2 empty:hidden">
        {aviso
          || (estado.tipo === "pidiendo" && "Permite el micrófono para grabar.")
          || (estado.tipo === "grabando" && "Grabando, hasta un minuto.")
          || (nota && "Óyela antes de decidir. Todavía no se guarda.")
          || (estado.tipo === "solo-texto" && "No se pudo usar el micrófono. Revisa el permiso en los ajustes del navegador.")
          || null}
      </p>
    </div>
  );
}
