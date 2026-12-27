import { useEffect, useState, useSyncExternalStore } from "react";
import { LineaDePasos } from "../../lib/linea-de-pasos/LineaDePasos";
import type { Componente } from "../../lib/motor/dibujar";
import { Escena } from "../../lib/motor/Escena";
import { Boton } from "../../lib/ui/Button";
import { EncabezadoSeccion, Estadistica, InsigniaDato } from "../../lib/ui/Piezas";
import { DisenoVista } from "../../lib/ui/Shell";
import { cuentaDelTapete, FICHA, fraseDeLaCuenta, PASOS, PENDIENTES } from "./datos";

const CADA_MS = 5000;
/** El tapete no tiene dibujo propio: la escena enseña el trabajo, no la pieza. */
const SIN_PIEZA = () => null;

const REDUCIDO = "(prefers-reduced-motion: reduce)";
const avisar = (aviso: () => void) => {
  const consulta = matchMedia(REDUCIDO);
  consulta.addEventListener("change", aviso);
  return () => consulta.removeEventListener("change", aviso);
};

export function VistaOtroOficio({ componentes }: { componentes: ReadonlyMap<string, Componente> }) {
  const [viendo, setViendo] = useState(1);
  const [corre, setCorre] = useState(true);
  const reducido = useSyncExternalStore(avisar, () => matchMedia(REDUCIDO).matches, () => true);
  const paso = PASOS[viendo - 1];
  const cuenta = cuentaDelTapete([...componentes.keys()]);

  useEffect(() => {
    if (!corre || reducido) return;
    const reloj = setInterval(() => {
      if (!document.hidden) setViendo((n) => (n % PASOS.length) + 1);
    }, CADA_MS);
    return () => clearInterval(reloj);
  }, [corre, reducido]);

  /** Quien elige un paso quiere verlo: ya no avanza solo. */
  const ver = (numero: number) => {
    setCorre(false);
    setViendo(numero);
  };

  return (
    <div className="flex flex-col gap-8">
      <DisenoVista receta="panel">
        <header className="flex flex-col gap-3 md:col-start-2">
          <h1 className="font-display text-4xl leading-tight text-text">{FICHA.presentacion}</h1>
          <div className="flex flex-wrap gap-3">
            <InsigniaDato>{FICHA.etiqueta}</InsigniaDato>
            <InsigniaDato>Respuesta grabada</InsigniaDato>
          </div>
          <p className="text-lg text-text-2">{FICHA.pieza}. No es del taller de la jarra.</p>
        </header>
        <div className="flex flex-col gap-3 md:col-start-1 md:row-span-2 md:row-start-1">
          <div className="overflow-hidden rounded-[var(--radius-md)] bg-dark">
            <Escena escena={paso.escena} componentes={componentes} pieza={SIN_PIEZA} texto={`Paso ${viendo} de ${PASOS.length}: ${paso.titulo}`} />
          </div>
          <div className="flex items-start justify-between gap-4">
            <EncabezadoSeccion titulo={`Paso ${viendo} de ${PASOS.length} · ${paso.titulo}`} />
            {!reducido && <Boton variante="linea" tamano="sm" className="shrink-0" onClick={() => setCorre((c) => !c)}>{corre ? "Pausar" : "Seguir"}</Boton>}
          </div>
          <p className="text-lg text-text-2">«{paso.cita}»</p>
        </div>
        <div className="md:col-start-2">
          <LineaDePasos pasos={PASOS} punto={null} viendo={viendo} onVer={ver} />
        </div>
      </DisenoVista>
      <section className="flex flex-col gap-4">
        <EncabezadoSeccion titulo="Lo que ya estaba dibujado">
          <p className="text-lg text-text">{fraseDeLaCuenta(cuenta)}</p>
        </EncabezadoSeccion>
        <div className="flex flex-wrap gap-x-12 gap-y-4">
          <Estadistica valor={cuenta.porcentaje === null ? "no medido" : `${cuenta.porcentaje} %`} etiqueta="reutilizado de la jarra" />
          <Estadistica valor={cuenta.soloDeLaBiblioteca} etiqueta="de la biblioteca" />
          <Estadistica valor={cuenta.nuevos} etiqueta="por dibujar" />
        </div>
        {PENDIENTES.length > 0 && (
          <p className="max-w-[60ch] text-lg text-text-2">Falta dibujar: {PENDIENTES.join("; ")}. Mientras, la escena usa otro parecido.</p>
        )}
      </section>
    </div>
  );
}
