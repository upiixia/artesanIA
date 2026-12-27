import { useEffect, useMemo, useRef, useState } from "react";
import { Boton } from "../../lib/ui/Button";
import { EstadoCargando } from "../../lib/ui/Estados";
import { EncabezadoSeccion, Superficie } from "../../lib/ui/Piezas";
import { cargarComoSeDibujo, cargarProceso, decidir } from "./api";
import { conDecision, esDeClave, paraLaEscena, pasoDe, sinDibujo, type Biblioteca, type ComoSeDibujo, type Decision, type DibujoNuevo, type ProcesoVista } from "./logica";
import { FilaDibujo, VistaComoSeDibujo } from "./Vistas";

const CADA_MS = 3000;
/** Un dibujo tarda segundos. Pasado esto se deja de preguntar: la escena ya está completa con lo que hay. */
const HASTA_MS = 3 * 60_000;
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "Vuelve a intentarlo.");

type Props = {
  procesoId: number;
  clave: string;
  biblioteca: Biblioteca;
  onClaveIncorrecta?: (mensaje: string) => void;
};

/** Lo nuevo por revisar y "Cómo se dibujó". Los dibujos que se están haciendo entran solos, sin recargar. */
export function DibujosDelProceso({ procesoId, clave, biblioteca, onClaveIncorrecta }: Props) {
  const [datos, setDatos] = useState<{ proceso: ProcesoVista; como: ComoSeDibujo } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const [turno, setTurno] = useState<{ slug: string; decision: Decision | null; error: string | null } | null>(null);

  /** El proceso que ya se ve. Dura entre consultas: después de decidir, una que falle también se repite. */
  const visto = useRef<number | null>(null);

  useEffect(() => {
    let vivo = true;
    let reloj: number | undefined;
    const inicio = Date.now();
    const otraVez = () => { if (Date.now() - inicio < HASTA_MS) reloj = window.setTimeout(traer, CADA_MS); };
    const traer = async () => {
      try {
        const [proceso, como] = await Promise.all([cargarProceso(procesoId, clave), cargarComoSeDibujo(procesoId, clave)]);
        if (!vivo) return;
        visto.current = procesoId;
        setDatos({ proceso, como });
        setError(null);
        const espera = proceso.estado === "generando" || sinDibujo(proceso.pasos, como.dibujos).length > 0;
        if (espera) otraVez();
      } catch (e) {
        if (!vivo) return;
        if (esDeClave(e) && onClaveIncorrecta) onClaveIncorrecta(mensajeDe(e));
        // Con los dibujos ya a la vista, una consulta perdida no los quita: se vuelve a preguntar.
        else if (visto.current === procesoId) otraVez();
        else setError(mensajeDe(e));
      }
    };
    void traer();
    return () => { vivo = false; window.clearTimeout(reloj); };
  }, [procesoId, clave, vuelta]);

  const dibujos = datos?.como.dibujos;
  const componentes = useMemo(() => paraLaEscena(biblioteca, dibujos ?? []), [biblioteca, dibujos]);

  if (!datos)
    return error ? (
      <div role="alert" className="flex flex-col items-start gap-3 text-lg text-text">
        <p>{error}</p>
        <Boton variante="linea" tamano="sm" onClick={() => setVuelta((v) => v + 1)}>Reintentar</Boton>
      </div>
    ) : <EstadoCargando />;

  const elegir = async (d: DibujoNuevo, decision: Decision) => {
    setTurno({ slug: d.slug, decision, error: null });
    try {
      const decidido = await decidir(d.id, clave, decision);
      // Se ve al instante; después se piden los números, que los cuenta el servidor.
      setDatos((v) => v && { ...v, como: { ...v.como, dibujos: conDecision(v.como.dibujos, decidido) } });
      setTurno(null);
      setVuelta((v) => v + 1);
    } catch (e) {
      setTurno({ slug: d.slug, decision: null, error: mensajeDe(e) });
    }
  };

  const { proceso, como } = datos;
  const faltan = sinDibujo(proceso.pasos, como.dibujos);
  return (
    <div className="flex flex-col gap-8">
      {como.dibujos.map((d) => (
        <FilaDibujo
          key={d.slug}
          dibujo={d}
          paso={pasoDe(proceso.pasos, d.slug)}
          componentes={componentes}
          grabada={proceso.grabada}
          enviando={turno?.slug === d.slug ? turno.decision : null}
          ocupado={turno?.decision != null}
          error={turno?.slug === d.slug ? turno.error : null}
          onDecidir={(decision) => void elegir(d, decision)}
        />
      ))}
      {!como.dibujos.length && !faltan.length && (
        <Superficie>
          <EncabezadoSeccion titulo={proceso.estado === "generando" ? "Estamos armando las escenas" : "No hay dibujos nuevos por revisar"}>
            <p className="text-lg text-text-2">{proceso.estado === "generando" ? "Si falta algún dibujo, aparecerá aquí." : "Todo lo que pide tu relato ya estaba dibujado."}</p>
          </EncabezadoSeccion>
        </Superficie>
      )}
      {faltan.length > 0 && (
        <p role="status" className="text-lg text-text">Falta dibujar: {faltan.join("; ")}. Mientras, la escena usa otro parecido.</p>
      )}
      <VistaComoSeDibujo datos={como} grabada={proceso.grabada && como.dibujos.length > 0} />
    </div>
  );
}
