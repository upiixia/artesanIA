import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Boton, Enlace } from "../../lib/ui/Button";
import { EstadoCargando, EstadoError, EstadoVacio } from "../../lib/ui/Estados";
import { Chip, EncabezadoSeccion, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { DisenoVista } from "../../lib/ui/Shell";
import { Taller } from "../../lib/ui/taller/Taller";
import {
  enlaceDeAvisos, leerDireccion, leerGuardado, ordenarAvisos, partirAviso, pedirAviso, piezaDelEnlace, piezasSinLugar,
  type Guardado, type MisAvisos, type Pedir,
} from "./logica";

export const titulo = "Avisos";
// La barra ya tiene sus seis vistas: a esta se llega por su dirección. El orden alto evita que sea la portada.
export const orden = 90;
export const enBarra = false;

const INTERVALO_MS = 3000;
const GUARDADO = "artesania.avisos.cliente";
const ESPACIO_DE_LA_PIEZA = "artesania.pieza.espacio";

const fecha = new Intl.DateTimeFormat("es-MX", {
  day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City",
});

const pedirApi: Pedir = async (ruta, { metodo, cuerpo, cabeceras }) => {
  const r = await fetch(ruta, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...cabeceras },
    body: JSON.stringify(cuerpo),
  });
  return { status: r.status, cuerpo: await r.json().catch(() => null) };
};

// El navegador puede negar el almacenamiento (modo privado): la pantalla sigue sirviendo sin recordar.
const leer = (llave: string) => {
  try {
    return localStorage.getItem(llave);
  } catch {
    return null;
  }
};
const recordar = (g: Guardado) => {
  try {
    localStorage.setItem(GUARDADO, JSON.stringify(g));
  } catch {
    /* sin almacenamiento queda el enlace en pantalla */
  }
};

type Estado = { tipo: "cargando" } | { tipo: "listo"; datos: MisAvisos } | { tipo: "no-encontrado"; mensaje: string } | { tipo: "error" };

/** Consulta cada 3 s con la pestaña visible, con ETag: el aviso llega solo. Un fallo no borra lo que ya se ve. */
function useAvisos(clave: string | null, version: number): Estado {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  useEffect(() => {
    if (!clave) return;
    let vivo = true;
    let etag: string | null = null;
    let temporizador: number | undefined;
    const fallo = () => setEstado((antes) => (antes.tipo === "listo" ? antes : { tipo: "error" }));
    const consultar = async () => {
      if (!document.hidden) {
        try {
          const r = await fetch(`/api/mi-pieza/${encodeURIComponent(clave)}`, { headers: etag ? { "If-None-Match": etag } : {} });
          if (!vivo) return;
          if (r.status === 404) {
            const cuerpo = await r.json().catch(() => null);
            setEstado({ tipo: "no-encontrado", mensaje: cuerpo?.error?.mensaje ?? "Revisa que tu enlace esté completo." });
            return;
          }
          if (r.status === 200) {
            const datos = (await r.json()) as MisAvisos;
            if (!vivo) return;
            etag = r.headers.get("ETag");
            setEstado({ tipo: "listo", datos });
          } else if (r.status !== 304) fallo();
        } catch {
          if (vivo) fallo();
        }
      }
      if (vivo) temporizador = window.setTimeout(consultar, INTERVALO_MS);
    };
    void consultar();
    return () => {
      vivo = false;
      window.clearTimeout(temporizador);
    };
  }, [clave, version]);
  return estado;
}

/** El botón "Avísame" de una pieza. Con clave basta un toque; sin ella pide el apodo. */
function Avisame({ piezaId, nombre, ficticio, clave: claveInicial, conEnlace }: {
  piezaId: number;
  nombre: string;
  ficticio: boolean;
  clave: string | null;
  conEnlace: boolean;
}) {
  const [clave, setClave] = useState(claveInicial);
  const [apodo, setApodo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [respuesta, setRespuesta] = useState<{ ok: boolean; mensaje: string } | null>(null);
  const enCurso = useRef(false); // cada envío con apodo da de alta a alguien: un toque a la vez

  async function alPedir(e: FormEvent) {
    e.preventDefault();
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    const r = await pedirAviso({ piezaId, apodo, clave, pedir: pedirApi });
    if (r.ok) {
      setClave(r.clave);
      recordar({ clave: r.clave, ficticio });
    } else if (r.claveAjena) setClave(null);
    setRespuesta(r);
    enCurso.current = false;
    setEnviando(false);
  }

  if (respuesta?.ok) {
    const enlace = enlaceDeAvisos(clave!, piezaId);
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="status" className="text-xl font-semibold text-text">{respuesta.mensaje}</p>
        {conEnlace && (
          <>
            <p className="text-base text-text-2">Guarda este enlace: con él ves tus avisos.</p>
            <p className="max-w-full break-all text-base text-text">{window.location.origin + enlace}</p>
            <Enlace href={enlace}>Ver mis avisos</Enlace>
          </>
        )}
      </div>
    );
  }

  const campo = `apodo-${piezaId}`;
  return (
    <form onSubmit={alPedir} className="flex flex-col items-start gap-3" noValidate>
      <p className="text-lg text-text">Si al terminar el lote queda sin dueño alguna pieza de {nombre}, te avisamos.</p>
      {!clave && (
        <div className="flex w-full max-w-[360px] flex-col gap-2">
          <label htmlFor={campo} className="text-base text-text">Tu apodo, sin datos personales</label>
          <input
            id={campo}
            autoComplete="nickname"
            maxLength={40}
            value={apodo}
            onChange={(e) => setApodo(e.target.value)}
            className="min-h-[52px] rounded-[var(--radius-md)] border-2 border-text-2 bg-surface px-4 text-lg text-text"
          />
        </div>
      )}
      <Boton type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Avísame"}</Boton>
      {respuesta && <p role="alert" className="text-base text-bad">{respuesta.mensaje}</p>}
    </form>
  );
}

const verLaPieza = <Enlace href="/pieza">Ver la pieza</Enlace>;

/** El mismo marco de los estados del kit, con el mensaje del servidor y a dónde seguir. */
function NoEncontrado({ titulo, mensaje }: { titulo: string; mensaje: string }) {
  return (
    <Superficie className="flex flex-col items-start gap-3">
      <EncabezadoSeccion titulo={titulo} />
      <p role="alert" className="text-lg text-text-2">{mensaje}</p>
      {verLaPieza}
    </Superficie>
  );
}

/** Quien llega desde una pieza sin lugares: el nombre de la pieza y el botón. */
function PedirDePieza({ piezaId, clave, conEnlace }: { piezaId: number; clave: string | null; conEnlace: boolean }) {
  const [pieza, setPieza] = useState<{ nombre: string; taller: string; ficticio: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let vivo = true;
    setError(null);
    fetch(`/api/piezas/${piezaId}`)
      .then(async (r) => {
        const cuerpo = await r.json();
        if (!vivo) return;
        if (r.ok) setPieza({ nombre: cuerpo.nombre, taller: cuerpo.taller.nombre, ficticio: cuerpo.taller.ficticio });
        else setError(cuerpo.error?.mensaje ?? "");
      })
      .catch(() => vivo && setError(""));
    return () => {
      vivo = false;
    };
  }, [piezaId, version]);

  if (error === "") return <EstadoError onReintentar={() => setVersion((v) => v + 1)} />;
  if (error) return <NoEncontrado titulo="No encontramos esa pieza" mensaje={error} />;
  if (!pieza) return <EstadoCargando />;
  return (
    <Superficie className="flex max-w-[640px] flex-col gap-4">
      {pieza.ficticio && <InsigniaDato>Ejemplo ficticio</InsigniaDato>}
      <EncabezadoSeccion titulo={pieza.nombre}>
        <p className="text-base text-text-2">{pieza.taller}</p>
      </EncabezadoSeccion>
      <Avisame piezaId={piezaId} nombre={pieza.nombre} ficticio={pieza.ficticio} clave={clave} conEnlace={conEnlace} />
    </Superficie>
  );
}

/** La banda de arriba: lo que el taller avisa, a todo lo ancho, con su escena. */
function Banda({ children, terminada }: { children: ReactNode; terminada: boolean }) {
  return (
    <section className="grid overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface md:grid-cols-2" aria-live="polite">
      <div className="flex flex-col items-start justify-center gap-4 p-6 md:p-12">{children}</div>
      <div className="self-center">
        {terminada ? (
          <Taller fx={418} fy={128} ventana={110} ratio={0.64} etiqueta="Jarra azul ya pintada, en la repisa del taller" />
        ) : (
          <Taller fx={300} fy={130} ventana={170} ratio={0.64} etiqueta="La repisa del taller, con jarras de barro" />
        )}
      </div>
    </section>
  );
}

/** Si el enlace trae la pieza pedida, se pregunta si su taller es de ejemplo. */
function useEjemploDelEnlace(): boolean {
  const [ficticio, setFicticio] = useState(false);
  useEffect(() => {
    const id = piezaDelEnlace(window.location.search);
    if (id === null) return;
    let vivo = true;
    fetch(`/api/piezas/${id}`)
      .then((r) => r.json())
      .then((p) => vivo && setFicticio(p.taller?.ficticio === true))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);
  return ficticio;
}

function Avisos({ clave, guardado }: { clave: string; guardado: Guardado | null }) {
  const [version, setVersion] = useState(0);
  const estado = useAvisos(clave, version);
  const ejemploDelEnlace = useEjemploDelEnlace();

  if (estado.tipo === "cargando") return <EstadoCargando />;
  if (estado.tipo === "error") return <EstadoError onReintentar={() => setVersion((v) => v + 1)} />;
  if (estado.tipo === "no-encontrado") return <NoEncontrado titulo="No encontramos tus avisos" mensaje={estado.mensaje} />;

  const { datos } = estado;
  const [nuevo, ...anteriores] = ordenarAvisos(datos.avisos);
  const ficticio = datos.piezas.some((p) => p.lote.taller.ficticio) || (guardado?.clave === clave && guardado.ficticio) || ejemploDelEnlace;
  const grande = nuevo ? partirAviso(nuevo.texto) : null;
  // Quien no tiene lugar (o se enteró de que sobran piezas) va a la pieza; quien tiene la suya, a verla.
  const aLaPieza = datos.piezas.length === 0 || nuevo?.texto.startsWith("Quedaron piezas sin dueño");
  return (
    <>
      <Banda terminada={grande?.terminada ?? false}>
        {ficticio && <InsigniaDato>Ejemplo ficticio</InsigniaDato>}
        {anteriores.length > 0 && <Chip tono="ambar">Lo más nuevo</Chip>}
        <h1 className="font-display text-[40px] leading-tight text-text md:text-[56px]">{grande?.titulo ?? "Todavía no hay avisos"}</h1> {/* design-lint: ok, 40 y 56 px son pasos de la escala */}
        {grande?.detalle && <p className="text-lg text-text">{grande.detalle}</p>}
        <p className="text-base text-text-2">
          {nuevo ? fecha.format(new Date(nuevo.creadoEn)) : "Cuando el taller tenga noticias para ti, aparecen aquí."}
        </p>
        {aLaPieza ? verLaPieza : <Enlace href={`/mi-pieza/${clave}`}>Ver mi pieza</Enlace>}
      </Banda>

      {piezasSinLugar(datos).map((p) => (
        <Superficie key={p.id} className="max-w-[640px]">
          <Avisame piezaId={p.id} nombre={p.nombre} ficticio={ficticio} clave={clave} conEnlace={false} />
        </Superficie>
      ))}

      {anteriores.length > 0 && (
        <section className="flex max-w-[640px] flex-col gap-3">
          <EncabezadoSeccion titulo="Avisos anteriores" />
          <ul className="flex flex-col divide-y divide-line">
            {anteriores.map((a) => (
              <li key={a.id} className="flex flex-col gap-1 py-3">
                <span className="text-lg text-text">{a.texto}</span>
                <span className="text-base text-text-2">{fecha.format(new Date(a.creadoEn))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Avisos del taller: /avisos/<clave> los muestra; /avisos?pieza=<id> pide uno de esa pieza. */
export default function PantallaAvisos() {
  // Se lee una vez: guardar la clave al pedir no debe cambiar de pantalla y borrar la confirmación.
  const [{ guardado, clave, piezaId }] = useState(() => {
    const guardado = leerGuardado(leer(GUARDADO));
    return { guardado, ...leerDireccion(window.location.pathname, window.location.search, guardado, leer(ESPACIO_DE_LA_PIEZA)) };
  });

  if (piezaId === null && clave === null) return <EstadoVacio accion="Ver la pieza" onAccion={() => window.location.assign("/pieza")} />;
  return (
    <DisenoVista receta="lista">
      {piezaId !== null ? <PedirDePieza piezaId={piezaId} clave={clave} conEnlace /> : <Avisos clave={clave!} guardado={guardado} />}
    </DisenoVista>
  );
}
