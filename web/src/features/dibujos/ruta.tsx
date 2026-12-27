import { useState, type FormEvent } from "react";
import { Boton } from "../../lib/ui/Button";
import { Superficie } from "../../lib/ui/Piezas";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import { BIBLIOTECA } from "./biblioteca";
import { DibujosDelProceso } from "./DibujosDelProceso";
import { procesoDeLaDireccion } from "./logica";

export const titulo = "Dibujos nuevos";
export const orden = 31;
export const enBarra = false;

/** /dibujos/<número del proceso>. La clave se escribe aquí y vive solo en la memoria de la pestaña. */
export default function RutaDibujos() {
  const [borrador, setBorrador] = useState("");
  const [clave, setClave] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const procesoId = procesoDeLaDireccion(window.location.pathname);

  if (procesoId === null)
    return <EncabezadoVista titulo="Dibujos nuevos" apoyo="Falta decir de qué proceso. Abre esta página desde Crear proceso." />;

  if (clave === null) {
    const entrar = (e: FormEvent) => {
      e.preventDefault();
      setAviso(null);
      setClave(borrador.trim());
    };
    return (
      <DisenoVista receta="lista">
        <EncabezadoVista titulo="Dibujos nuevos" apoyo="Entra con la clave del taller para revisarlos." />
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
    <DisenoVista receta="lista">
      <EncabezadoVista titulo="Dibujos nuevos" apoyo="¿Se parece a lo que usas? Solo entra a tu escena lo que tú apruebes." />
      <DibujosDelProceso procesoId={procesoId} clave={clave} biblioteca={BIBLIOTECA}
        onClaveIncorrecta={(mensaje) => { setAviso(mensaje); setClave(null); }} />
    </DisenoVista>
  );
}
