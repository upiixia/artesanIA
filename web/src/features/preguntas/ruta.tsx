import { useState, type FormEvent } from "react";
import { Boton } from "../../lib/ui/Button";
import { EncabezadoSeccion, Superficie } from "../../lib/ui/Piezas";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import { procesoDeLaDireccion } from "./logica";
import { FuentesConsultadas, PreguntasDelProceso } from "./PreguntasDelProceso";

export const titulo = "Preguntas";
export const orden = 30;
export const enBarra = false;

/** /preguntas/<número del proceso>. La clave se escribe aquí y vive solo en la memoria de la pestaña. */
export default function RutaPreguntas() {
  const [borrador, setBorrador] = useState("");
  const [clave, setClave] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const procesoId = procesoDeLaDireccion(window.location.pathname);

  if (procesoId === null)
    return <EncabezadoVista titulo="Preguntas del oficio" apoyo="Falta decir de qué proceso. Abre esta página desde Crear proceso." />;

  if (clave === null) {
    const entrar = (e: FormEvent) => {
      e.preventDefault();
      setAviso(null);
      setClave(borrador.trim());
    };
    return (
      <DisenoVista receta="lista">
        <EncabezadoVista titulo="Preguntas del oficio" apoyo="Entra con la clave del taller para contestarlas." />
        <Superficie className="max-w-[520px]">
          <form onSubmit={entrar} className="flex flex-col gap-4">
            <label className="flex flex-col gap-2 text-lg text-text">
              Clave del taller
              <input type="password" autoComplete="off" value={borrador} onChange={(e) => setBorrador(e.target.value)}
                className="min-h-[52px] rounded-[var(--radius-md)] border border-text-2 bg-bg px-4 text-lg text-text" />
            </label>
            {aviso && <p role="alert" className="text-lg text-bad">{aviso}</p>}
            <Boton type="submit" disabled={!borrador.trim()}>Entrar</Boton>
          </form>
        </Superficie>
      </DisenoVista>
    );
  }

  return (
    <DisenoVista receta="flujo">
      <div className="flex flex-col gap-6">
        <EncabezadoVista titulo="Preguntas del oficio" apoyo="Solo cuenta lo que tú contestes. Nada se agrega a tus pasos." />
        <PreguntasDelProceso
          procesoId={procesoId}
          clave={clave}
          onClaveIncorrecta={(mensaje) => { setAviso(mensaje); setClave(null); }}
          sinPreguntas={
            <Superficie className="flex flex-col gap-2">
              <div role="status"><EncabezadoSeccion titulo="No hay preguntas por contestar" /></div>
              <p className="text-lg text-text-2">Ya puedes volver a tu proceso. Las que se saltan no vuelven a salir.</p>
            </Superficie>
          }
        />
      </div>
      <FuentesConsultadas procesoId={procesoId} clave={clave} />
    </DisenoVista>
  );
}
