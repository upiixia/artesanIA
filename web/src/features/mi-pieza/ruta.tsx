import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Boton, Enlace } from "../../lib/ui/Button";
import { Chip, EncabezadoSeccion, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { EstadoCargando, EstadoError, EstadoVacio } from "../../lib/ui/Estados";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import { Escena } from "../../lib/motor/Escena";
import { AvisameAqui } from "../../lib/notificaciones/AvisameAqui";
import { FotoDelPaso } from "../foto-del-dia/FotoDelPaso";
import { fechaDeFoto, type FotoDeAviso } from "../foto-del-dia/logica";
import { useSrcDeFoto } from "../foto-del-dia/useFoto";
import { COMPONENTES, PIEZA_JARRA } from "./recursos";
import { interpretarRespuesta } from "./consulta";
import { fotoDelPasoVisto, pedirFotos } from "./fotos";
import { CLAVE_GUARDADA, CLAVE_PATRON, resolverDireccion } from "./direccion";
import { vistaDeMiPieza, type PiezaVista, type VistaMiPieza } from "./vista";
import { VozDelPaso } from "../../lib/audio-paso/VozDelPaso";
import { pedirVoces, vozDelPasoVisto } from "./voz";
import type { AudioDePaso } from "../../lib/audio-paso/api";

const INTERVALO_MS = 3000;
/** La foto llega después del aviso y no cambia la pieza: se pregunta aparte, con más calma. */
const INTERVALO_FOTOS_MS = 10_000;

type Estado =
  | { tipo: "sin-clave" }
  | { tipo: "cargando" }
  | { tipo: "datos"; vista: VistaMiPieza }
  | { tipo: "no-encontrada"; mensaje: string }
  | { tipo: "error" };

/**
 * Lee la clave de la dirección o de la última de esta pestaña. Si la recupera, corrige la dirección sin
 * recargar. La clave no se escribe en consola.
 */
function claveDeEstaVista(): string | null {
  let guardada: string | null = null;
  try {
    guardada = window.sessionStorage.getItem(CLAVE_GUARDADA);
  } catch {
    guardada = null;
  }
  const { clave, reescribir } = resolverDireccion(window.location.pathname, guardada);
  if (clave === null) return null;
  if (reescribir) window.history.replaceState(null, "", `/mi-pieza/${clave}${window.location.search}`);
  if (CLAVE_PATRON.test(clave)) {
    try {
      window.sessionStorage.setItem(CLAVE_GUARDADA, clave);
    } catch {
      // Sin almacenamiento (modo privado): simplemente no se recuerda.
    }
  }
  return clave;
}

/**
 * Consulta la pieza cada 3 s solo con la pestaña visible, con ETag: si nada cambió, el servidor responde 304.
 * Un fallo no borra lo último que se vio; el error solo aparece si todavía no hay datos.
 */
function useMiPieza(clave: string | null, version: number): Estado {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  useEffect(() => {
    if (clave === null) {
      setEstado({ tipo: "sin-clave" });
      return;
    }
    if (!CLAVE_PATRON.test(clave)) {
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

const MOVIL = "(max-width: 767px)";
const enMovil = () => window.matchMedia(MOVIL).matches;

function SinDibujo({ texto }: { texto: string }) {
  return (
    <div className="flex aspect-[176/112] items-center justify-center rounded-[var(--radius-lg)] bg-surface p-6 text-center text-lg text-text-2">
      {texto}
    </div>
  );
}

/** Las fotos del lote, solo con la pestaña visible. Si falla, se queda lo último que se vio. */
function useFotos(loteId: number): FotoDeAviso[] {
  const [fotos, setFotos] = useState<FotoDeAviso[]>([]);
  useEffect(() => {
    let vivo = true;
    const consultar = async () => {
      if (document.hidden) return;
      const nuevas = await pedirFotos(loteId);
      if (vivo && nuevas) setFotos(nuevas);
    };
    const temporizador = window.setInterval(consultar, INTERVALO_FOTOS_MS);
    document.addEventListener("visibilitychange", consultar);
    void consultar();
    return () => {
      vivo = false;
      window.clearInterval(temporizador);
      document.removeEventListener("visibilitychange", consultar);
    };
  }, [loteId]);
  return fotos;
}

/** La foto del taller del paso visto. Si la imagen no carga, no se muestra: el dibujo basta. */
function FotoDelTaller({ foto, paso, clase }: { foto: FotoDeAviso | null; paso: string; clase: string }) {
  const src = useSrcDeFoto(foto);
  const [rota, setRota] = useState<string | null>(null);
  if (!foto || src === null || src === rota) return null;
  const fecha = fechaDeFoto(foto.fecha);
  return (
    <figure className={`w-full max-w-[352px] gap-2 ${clase}`}>
      <img
        src={src}
        alt={`Foto del taller del paso ${paso}, ${fecha}`}
        onError={() => setRota(src)}
        className="h-auto w-full rounded-[var(--radius-lg)]"
      />
      <figcaption className="text-base text-text-2">Foto del taller, {fecha}</figcaption>
    </figure>
  );
}

/** Las voces publicadas del lote, cada 10 s con la pestaña visible. Si falla, se queda lo último que se vio. */
function useVoces(loteId: number): AudioDePaso[] {
  const [voces, setVoces] = useState<AudioDePaso[]>([]);
  useEffect(() => {
    let vivo = true;
    const consultar = async () => {
      if (document.hidden) return;
      const nuevas = await pedirVoces(loteId);
      if (vivo && nuevas) setVoces(nuevas);
    };
    const temporizador = window.setInterval(consultar, INTERVALO_FOTOS_MS);
    document.addEventListener("visibilitychange", consultar);
    void consultar();
    return () => {
      vivo = false;
      window.clearInterval(temporizador);
      document.removeEventListener("visibilitychange", consultar);
    };
  }, [loteId]);
  return voces;
}

function PiezaMiPieza({ pieza, apodo, avisame }: { pieza: PiezaVista; apodo: string; avisame: ReactNode }) {
  const [elegido, setElegido] = useState<number | null>(null);
  useEffect(() => setElegido(null), [pieza.paso.numero]);
  const ancla = useRef<HTMLDivElement>(null);

  const numeroActual = pieza.estado === "lista" ? pieza.pasos.length : Math.max(pieza.paso.numero, 1);
  const numeroVisto = elegido ?? numeroActual;
  const visto = pieza.pasos[numeroVisto - 1] ?? pieza.pasos[0];
  // Mismo objeto mientras la clave del paso visto no cambie: Escena no reinicia la animación en cada consulta.
  const escena = useMemo(() => visto.escena, [visto.clave]);
  const esViendoActual = elegido === null;
  const foto = fotoDelPasoVisto(useFotos(pieza.loteId), visto);
  const urlVoz = vozDelPasoVisto(useVoces(pieza.loteId), visto);
  const navegables = pieza.pasos.filter((p) => p.navegable);
  const indiceVisto = navegables.findIndex((p) => p.numero === visto.numero);
  const textoVisto = `Viendo el paso ${visto.numero} de ${pieza.pasos.length}: ${visto.texto}`;

  const elegirPaso = (numero: number) => {
    setElegido(numero === numeroActual ? null : numero);
    // En celular la escena va arriba y la lista abajo: al tocar un paso se lleva la escena a la vista.
    if (enMovil())
      ancla.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const queEs = (
    <>
      {pieza.ficticio && <InsigniaDato>Ejemplo ficticio</InsigniaDato>}
      <EncabezadoVista titulo={pieza.tituloPieza} />
      {esViendoActual ? (
        <p className="text-lg font-semibold text-text [overflow-wrap:anywhere]">{pieza.paso.texto}</p>
      ) : (
        <p className="text-lg text-text-2 [overflow-wrap:anywhere]">{textoVisto}</p>
      )}
    </>
  );

  return (
    <DisenoVista receta="panel">
      <div ref={ancla} className="mx-auto flex w-full max-w-[352px] flex-col gap-3 md:max-w-[704px]">
        {escena ? (
          <FotoDelPaso
            foto={null}
            paso={visto.texto}
            dibujo={<Escena escena={escena} componentes={COMPONENTES} pieza={PIEZA_JARRA} texto={esViendoActual ? pieza.paso.texto : textoVisto} />}
          />
        ) : (
          <SinDibujo texto={visto.texto} />
        )}
        {avisame}
        <FotoDelTaller foto={foto} paso={visto.texto} clase="hidden md:flex md:flex-col self-start" />
      </div>

      <Superficie className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          {queEs}
          {esViendoActual && pieza.confirmo && pieza.desde && (
            <p className="text-base text-text-2">{pieza.confirmo}, {pieza.desde}.</p>
          )}
          {visto.cita && <p className="text-lg text-text [overflow-wrap:anywhere]">“{visto.cita}”</p>}
          <FotoDelTaller foto={foto} paso={visto.texto} clase="flex flex-col md:hidden" />
          <VozDelPaso url={urlVoz} texto="Oír al taller" />
        </div>
        {navegables.length > 1 && (
          <div className="grid grid-cols-2 gap-2">
            <Boton variante="linea" tamano="sm" className="whitespace-nowrap px-2" disabled={indiceVisto <= 0} onClick={() => elegirPaso(navegables[indiceVisto - 1].numero)}>
              Paso anterior
            </Boton>
            <Boton variante="linea" tamano="sm" className="whitespace-nowrap px-2" disabled={indiceVisto < 0 || indiceVisto >= navegables.length - 1} onClick={() => elegirPaso(navegables[indiceVisto + 1].numero)}>
              Paso siguiente
            </Boton>
          </div>
        )}
        {!esViendoActual && (
          <Boton variante="linea" tamano="sm" onClick={() => setElegido(null)}>
            Volver al paso actual
          </Boton>
        )}
        <p className="text-base text-text-2">Apartada por {apodo}. {pieza.taller}.</p>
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
                <span className="text-lg [overflow-wrap:anywhere]">{p.numero}. {p.texto}</span>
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

/** Sin clave en esta vista: no es un error, dice cómo llegar a Mi pieza. */
function SinClave() {
  return (
    <Superficie className="flex max-w-[60ch] flex-col gap-4">
      <EncabezadoSeccion titulo="Abre el enlace que te dio el taller" />
      <p className="text-lg text-text-2">
        Ahí verás en qué paso va tu pieza y cómo cambia cuando el taller avisa. Si todavía no apartas una, empieza en La pieza.
      </p>
      <Enlace href="/pieza?vista=la-pieza" variante="linea" tamano="sm" className="self-start">
        Apartar una pieza
      </Enlace>
    </Superficie>
  );
}

export default function MiPieza() {
  const [clave] = useState(claveDeEstaVista);
  const [version, setVersion] = useState(0);
  const estado = useMiPieza(clave, version);
  const reintentar = () => setVersion((v) => v + 1);

  if (estado.tipo === "sin-clave") return <SinClave />;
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
  // Un solo botón por pantalla, aunque haya varias piezas; con todas listas ya no hay qué avisar.
  const conAvisos = vista.piezas.find((p) => p.estado !== "lista")?.apartadoId;
  return (
    <div className="flex flex-col gap-12">
      {vista.piezas.map((p) => (
        <PiezaMiPieza key={p.apartadoId} pieza={p} apodo={vista.apodo} avisame={p.apartadoId === conAvisos && <AvisameAqui clave={clave} />} />
      ))}
    </div>
  );
}
