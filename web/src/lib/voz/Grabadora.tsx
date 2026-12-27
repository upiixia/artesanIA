import { useEffect, useId, useRef, useState } from "react";
import { crearGrabadora, type EstadoGrabadora, type Microfono, type Transcripcion } from "./grabacion";

/** Se detiene sola: a esta duración la nota queda muy por debajo de los 10 MB. */
const MAXIMO_MS = 3 * 60_000;

export const microfonoDelNavegador: Microfono = {
  async abrir() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("Sin micrófono");
    const flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
    const apagar = () => flujo.getTracks().forEach((pista) => pista.stop());
    try {
      const grabador = new MediaRecorder(flujo);
      const partes: Blob[] = [];
      grabador.addEventListener("dataavailable", (e) => partes.push(e.data));
      const fin = new Promise<Blob>((listo, falla) => {
        grabador.addEventListener("stop", () => {
          apagar();
          listo(new Blob(partes, { type: grabador.mimeType }));
        });
        grabador.addEventListener("error", () => falla(new Error("Se cortó la grabación")));
      });
      fin.catch(apagar);
      grabador.start();
      const detener = () => {
        if (grabador.state !== "inactive") grabador.stop();
      };
      return {
        terminar() {
          detener();
          return fin;
        },
        cancelar() {
          detener();
          apagar();
        },
      };
    } catch (e) {
      apagar();
      throw e;
    }
  },
};

async function transcribir(audio: Blob): Promise<Transcripcion> {
  const r = await fetch("/api/transcribir", { method: "POST", body: audio }).catch(() => null);
  if (!r) throw new Error("No hay conexión. Inténtalo otra vez o escribe el texto.");
  const cuerpo = await r.json().catch(() => null);
  if (!r.ok || typeof cuerpo?.texto !== "string")
    throw new Error(cuerpo?.error?.mensaje ?? "No se pudo pasar la nota a texto. Inténtalo otra vez o escríbelo.");
  return cuerpo as Transcripcion;
}

export type GrabadoraProps = {
  /** Lo que se pide: "Cuéntanos cómo haces tu pieza". */
  etiqueta: string;
  texto: string;
  alCambiarTexto: (texto: string) => void;
};

/** Nota de voz o texto. El campo está siempre: sin micrófono se escribe, y lo transcrito se corrige ahí. */
export function Grabadora({ etiqueta, texto, alCambiarTexto }: GrabadoraProps) {
  const id = useId();
  const [estado, setEstado] = useState<EstadoGrabadora>({ tipo: "lista" });
  const [grabada, setGrabada] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const actual = useRef({ texto, alCambiarTexto });
  useEffect(() => {
    actual.current = { texto, alCambiarTexto };
  });

  const [grabadora] = useState(() =>
    crearGrabadora({
      microfono: microfonoDelNavegador,
      enviar: transcribir,
      alCambiar: setEstado,
      alTexto(nuevo, esGrabada) {
        const previo = actual.current.texto.trim();
        actual.current.alCambiarTexto(previo ? `${previo} ${nuevo}` : nuevo);
        setGrabada(esGrabada);
      },
    }),
  );
  useEffect(() => () => grabadora.cerrar(), [grabadora]);

  useEffect(() => {
    if (estado.tipo !== "grabando") return;
    const reloj = setTimeout(() => void grabadora.terminar(), MAXIMO_MS);
    return () => clearTimeout(reloj);
  }, [estado.tipo, grabadora]);

  const audio = estado.tipo === "revisando" || estado.tipo === "enviando" ? estado.audio : null;
  useEffect(() => {
    if (!audio) return;
    const nueva = URL.createObjectURL(audio);
    setUrl(nueva);
    return () => {
      URL.revokeObjectURL(nueva);
      setUrl(null);
    };
  }, [audio]);

  const enviando = estado.tipo === "enviando";
  const boton = "min-h-12 px-4";
  return (
    <div>
      <label htmlFor={id}>{etiqueta}</label>
      <textarea
        id={id}
        className="block w-full"
        rows={6}
        maxLength={5000}
        value={texto}
        onChange={(e) => alCambiarTexto(e.target.value)}
      />
      {grabada && <p>Respuesta grabada</p>}

      {url && <audio controls src={url} aria-label="Tu nota de voz" className="w-full" />}
      <div className="flex flex-wrap gap-2 pt-2">
        {(estado.tipo === "lista" || estado.tipo === "pidiendo") && (
          <button type="button" className={boton} disabled={estado.tipo === "pidiendo"} onClick={() => void grabadora.grabar()}>
            Grabar nota de voz
          </button>
        )}
        {estado.tipo === "grabando" && (
          <button type="button" className={boton} onClick={() => void grabadora.terminar()}>
            Terminar
          </button>
        )}
        {audio && (
          <>
            <button type="button" className={boton} disabled={enviando} onClick={() => void grabadora.enviar()}>
              Pasar a texto
            </button>
            <button type="button" className={boton} disabled={enviando} onClick={() => grabadora.descartar()}>
              Descartar
            </button>
          </>
        )}
      </div>
      <p role="status">
        {estado.tipo === "pidiendo" && "Permite el micrófono para grabar."}
        {estado.tipo === "grabando" && "Grabando. Cuéntalo con tus palabras, hasta 3 minutos."}
        {enviando && "Pasando tu nota a texto…"}
        {estado.tipo === "solo-texto" && estado.aviso}
        {estado.tipo === "revisando" && (estado.aviso ?? "Escucha tu nota antes de enviarla.")}
      </p>
    </div>
  );
}
