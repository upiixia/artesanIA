import { useEffect, useState, type ReactNode } from "react";
import { EstadoCargando } from "../../lib/ui/Estados";
import { Boton } from "../../lib/ui/Button";
import { cargarFuentes, cargarPreguntas, responder } from "./api";
import { esDeClave, type Fuente, type Pregunta, type Respuesta } from "./logica";
import { VistaFuentes, VistaPregunta } from "./Vistas";

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "Vuelve a intentarlo.");

function Aviso({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 text-lg text-text">
      <p>{mensaje}</p>
      <Boton variante="linea" tamano="sm" onClick={onReintentar}>Reintentar</Boton>
    </div>
  );
}

type Props = {
  procesoId: number;
  clave: string;
  /** Qué enseñar cuando no queda ninguna. Sin esto, no se ve la sección. */
  sinPreguntas?: ReactNode;
  onClaveIncorrecta?: (mensaje: string) => void;
};

/** Las preguntas pendientes, una por una. Se puede poner dentro de otra pantalla: sin preguntas no ocupa lugar. */
export function PreguntasDelProceso({ procesoId, clave, sinPreguntas = null, onClaveIncorrecta }: Props) {
  const [preguntas, setPreguntas] = useState<Pregunta[] | null>(null);
  const [actual, setActual] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vivo = true;
    setPreguntas(null);
    setActual(0);
    setError(null);
    cargarPreguntas(procesoId, clave).then(
      (p) => vivo && setPreguntas(p),
      (e: unknown) => {
        if (!vivo) return;
        if (esDeClave(e) && onClaveIncorrecta) onClaveIncorrecta(mensajeDe(e));
        else setError(mensajeDe(e));
      },
    );
    return () => { vivo = false; };
  }, [procesoId, clave, vuelta]);

  if (!preguntas) return error ? <Aviso mensaje={error} onReintentar={() => setVuelta((v) => v + 1)} /> : sinPreguntas ? <EstadoCargando /> : null;
  const pregunta = preguntas[actual];
  if (!pregunta) return <>{sinPreguntas}</>;

  const contestar = async (r: Respuesta) => {
    setEnviando(true);
    setError(null);
    try {
      await responder(pregunta.id, clave, r);
      setActual((n) => n + 1);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setEnviando(false);
    }
  };
  return (
    <VistaPregunta key={pregunta.id} pregunta={pregunta} numero={actual + 1} total={preguntas.length} enviando={enviando} error={error} onResponder={contestar} />
  );
}

/** "Fuentes consultadas sobre el oficio". Si no hay o no se pudieron traer, no se ve nada roto. */
export function FuentesConsultadas({ procesoId, clave = "" }: { procesoId: number; clave?: string }) {
  const [datos, setDatos] = useState<{ titulo: string; fuentes: Fuente[] } | null>(null);
  useEffect(() => {
    let vivo = true;
    setDatos(null);
    cargarFuentes(procesoId, clave).then((d) => vivo && setDatos(d), () => undefined);
    return () => { vivo = false; };
  }, [procesoId, clave]);
  return datos && <VistaFuentes {...datos} />;
}
