import { useEffect, useRef, useState } from "react";
import { Boton } from "../../lib/ui/Button";
import { Chip, EncabezadoSeccion, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { EstadoCargando, EstadoError, EstadoVacio } from "../../lib/ui/Estados";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import { Escena } from "../../lib/motor/Escena";
import { COMPONENTES, PIEZA_JARRA } from "./recursos";
import { interpretarRespuesta } from "./consulta";
import { vistaDeMiPieza, type PiezaVista, type VistaMiPieza } from "./vista";

const INTERVALO_MS = 3000;
const CLAVE = /^[0-9a-z]{16,64}$/i;

type Estado =
  | { tipo: "cargando" }
  | { tipo: "datos"; vista: VistaMiPieza }
  | { tipo: "no-encontrada"; mensaje: string }
  | { tipo: "error" };

/** La clave viaja en la dirección: /mi-pieza/<clave>. */
const claveDeLaDireccion = () => window.location.pathname.split("/")[2] ?? "";

/**
 * Consulta la pieza cada 3 s solo con la pestaña visible, con ETag: si nada cambió, el servidor responde 304.
 * Un fallo no borra lo último que se vio; el error solo aparece si todavía no hay datos.
 */
function useMiPieza(clave: string, version: number): Estado {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  useEffect(() => {
    if (!CLAVE.test(clave)) {
      setEstado({ tipo: "no-encontrada", mensaje: "No encontramos una pieza con ese enlace. Revisa que esté completo." });
      return;
    }
    let vivo = true;
    let etag: string | null = null;
    let enVuelo = false;
    let temporizador: number | undefined;

    const alFallar = () => setEstado((antes) => (antes.tipo === "datos" ? antes : { tipo: "error" }));

    const consultar = async () => {
      if (!vivo || enVuelo || document.hidden) return;
      enVuelo = true;
      window.clearTimeout(temporizador);
      let seguir = true;
      try {
        const res = await fetch(`/api/mi-pieza/${encodeURIComponent(clave)}`, {
          headers: etag ? { "If-None-Match": etag } : {},
        });
        const cuerpo = res.status === 304 ? undefined : await res.json().catch(() => null);
        if (!vivo) return;
        const r = interpretarRespuesta(res.status, cuerpo, res.headers.get("ETag"));
        if (r.tipo === "datos") {
          etag = r.etag;
          setEstado({ tipo: "datos", vista: vistaDeMiPieza(r.datos, new Date()) });
        } else if (r.tipo === "no-encontrada") {
          setEstado({ tipo: "no-encontrada", mensaje: r.mensaje });
          seguir = false;
        } else if (r.tipo === "fallo") {
          alFallar();
        }
      } catch {
        if (vivo) alFallar();
      } finally {
        enVuelo = false;
        if (vivo && seguir) temporizador = window.setTimeout(consultar, INTERVALO_MS);
      }
    };

    const alCambiarPestana = () => {
      if (!document.hidden) void consultar();
    };
    document.addEventListener("visibilitychange", alCambiarPestana);
    void consultar();
    return () => {
      vivo = false;
      window.clearTimeout(temporizador);
      document.removeEventListener("visibilitychange", alCambiarPestana);
    };
  }, [clave, version]);
  return estado;
}

function PiezaMiPieza({ pieza, apodo }: { pieza: PiezaVista; apodo: string }) {
  const [elegido, setElegido] = useState<number | null>(null);
  useEffect(() => setElegido(null), [pieza.paso.numero]);
  const ancla = useRef<HTMLDivElement>(null);

  const numeroActual = pieza.estado === "lista" ? pieza.pasos.length : Math.max(pieza.paso.numero, 1);
  const numeroVisto = elegido ?? numeroActual;
  const visto = pieza.pasos[numeroVisto - 1] ?? pieza.pasos[0];
  const esViendoActual = elegido === null;
  const navegables = pieza.pasos.filter((p) => p.navegable);
  const indiceVisto = navegables.findIndex((p) => p.numero === visto.numero);
  const textoEscena = esViendoActual ? pieza.paso.texto : `Viendo el paso ${visto.numero} de ${pieza.pasos.length}: ${visto.texto}`;

  const elegirPaso = (numero: number) => {
    setElegido(numero === numeroActual ? null : numero);
    // En celular la escena va arriba y la lista abajo: al tocar un paso se lleva la escena a la vista.
    if (window.matchMedia("(max-width: 767px)").matches)
      ancla.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <DisenoVista receta="panel">
      <div className="flex flex-col gap-3">
        <div ref={ancla} className="mx-auto w-full max-w-[352px] overflow-hidden rounded-[var(--radius-lg)] md:max-w-[704px]">
          {visto.escena ? (
            <Escena escena={visto.escena} componentes={COMPONENTES} pieza={PIEZA_JARRA} texto={textoEscena} />
          ) : (
            <div className="flex aspect-[176/112] items-center justify-center bg-surface p-6 text-center text-lg text-text-2">
              {visto.texto}
            </div>
          )}
        </div>
        {visto.escena && <p className="text-base text-text-2">Dibujo del paso</p>}
        {esViendoActual ? (
          <>
            <p className="text-lg font-semibold text-text">{pieza.paso.texto}</p>
            {pieza.confirmo && pieza.desde && <p className="text-base text-text-2">{pieza.confirmo}, {pieza.desde}.</p>}
          </>
        ) : (
          <p className="text-lg text-text-2">{textoEscena}</p>
        )}
        {visto.cita && <p className="text-lg text-text">“{visto.cita}”</p>}
        {navegables.length > 1 && (
          <div className="flex justify-between gap-2">
            <Boton variante="linea" tamano="sm" disabled={indiceVisto <= 0} onClick={() => elegirPaso(navegables[indiceVisto - 1].numero)}>
              Paso anterior
            </Boton>
            <Boton variante="linea" tamano="sm" disabled={indiceVisto < 0 || indiceVisto >= navegables.length - 1} onClick={() => elegirPaso(navegables[indiceVisto + 1].numero)}>
              Paso siguiente
            </Boton>
          </div>
        )}
        {!esViendoActual && (
          <Boton variante="linea" tamano="sm" onClick={() => setElegido(null)}>
            Volver al paso actual
          </Boton>
        )}
      </div>

      <Superficie className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          {pieza.ficticio && <InsigniaDato>Ejemplo ficticio</InsigniaDato>}
          <EncabezadoVista titulo={pieza.tituloPieza} />
          <p className="text-base text-text-2">Apartada por {apodo}. {pieza.taller}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip tono="ok">Listos: {pieza.listos}</Chip>
          {pieza.ahora > 0 && <Chip tono="ambar">Ahora: {pieza.ahora}</Chip>}
          <Chip>Faltan: {pieza.faltan}</Chip>
        </div>
        <ol className="flex flex-col gap-2" aria-label="Pasos de tu pieza">
          {pieza.pasos.map((p) => {
            const color = p.estado === "listo" ? "bg-ok" : p.estado === "ahora" ? "bg-amber" : "bg-line";
            const texto = p.estado === "pendiente" ? "text-text-2" : "text-text";
            const fila = (
              <>
                <span aria-hidden className={`inline-block size-4 shrink-0 rounded-full ${color}`} />
                <span className="text-lg">{p.numero}. {p.texto}</span>
              </>
            );
            return (
              <li key={p.numero} aria-current={p.estado === "ahora" ? "step" : undefined} className={`flex items-center gap-3 ${texto}`}>
                {p.navegable ? (
                  <button type="button" className="flex min-h-[48px] items-center gap-3 text-left" onClick={() => elegirPaso(p.numero)}>
                    {fila}
                  </button>
                ) : (
                  fila
                )}
              </li>
            );
          })}
        </ol>
        <section className="flex flex-col gap-2 border-t border-line pt-4" aria-label="Avisos del taller">
          <EncabezadoSeccion titulo="Avisos" />
          <p className="text-base text-text-2">{pieza.avisos.texto}</p>
          {pieza.avisos.lista.map((t, i) => (
            <p key={i} className="text-lg text-text">{t}</p>
          ))}
        </section>
      </Superficie>
    </DisenoVista>
  );
}

export default function MiPieza() {
  const clave = claveDeLaDireccion();
  const [version, setVersion] = useState(0);
  const estado = useMiPieza(clave, version);
  const reintentar = () => setVersion((v) => v + 1);

  if (estado.tipo === "cargando") return <EstadoCargando />;
  if (estado.tipo === "error") return <EstadoError onReintentar={reintentar} />;
  if (estado.tipo === "no-encontrada")
    return (
      <Superficie className="flex max-w-[60ch] flex-col gap-3">
        <EncabezadoSeccion titulo="No encontramos tu pieza" />
        <p className="text-lg text-text-2">{estado.mensaje}</p>
      </Superficie>
    );
  const { vista } = estado;
  if (vista.piezas.length === 0) return <EstadoVacio />;
  return (
    <div className="flex flex-col gap-12">
      {vista.piezas.map((p) => (
        <PiezaMiPieza key={p.apartadoId} pieza={p} apodo={vista.apodo} />
      ))}
    </div>
  );
}
