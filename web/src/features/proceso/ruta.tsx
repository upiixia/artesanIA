import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
// Relato de ejemplo del repo (demo/), el mismo del taller ficticio.
import relatoDeEjemplo from "../../../../demo/relato-jarra.txt?raw";
import type { Componente } from "../../lib/motor/dibujar";
import { Boton, Enlace } from "../../lib/ui/Button";
import { EstadoCargando, EstadoError } from "../../lib/ui/Estados";
import { Chip, EncabezadoSeccion, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import { Grabadora } from "../../lib/voz/Grabadora";
import { crearApi, ErrorDelTaller, type CambiosPaso, type PiezaDelTaller } from "./api";
import {
  CADA_CONSULTA_MS, confirmacionLista, escribirDireccion, leerDireccion, MAXIMO_PASOS, MINIMO_PASOS, puedeAprobar, resumirPreguntas,
  tocarAprobacion,
  type Aprobacion, type Paso, type Toque, type VistaProceso,
} from "./logica";
import { COMPONENTES, ESCENA_DE_ESPERA, PIEZA_MUESTRA } from "./recursos";
import { Campo, CAMPO, ConfirmarAprobacion, Cuadro, ElegirFrase, ErrorAqui, ListaDePasos, type AccionesPaso } from "./vistas";

// P6 · Crear proceso (receta flujo): contar, separar, revisar y aprobar. Un botón principal por paso.
// La clave del taller vive solo en la memoria de la pestaña; en la dirección van la pieza y el proceso.

export const titulo = "Crear proceso";
export const orden = 5;

const api = crearApi();
/** Se conserva al cambiar de vista; al recargar la página se pide otra vez. */
let claveEnMemoria: string | null = null;
/** La del taller de ejemplo recién creado: quien lo abrió la necesita para volver o entrar a otra pantalla. */
let claveDeEjemplo: string | null = null;

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "Algo salió mal. Vuelve a intentarlo.");

function Avance({ en }: { en: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="Avance" className="flex flex-wrap gap-x-2 gap-y-1 text-base md:gap-x-6">
      {["Contar", "Separar", "Revisar", "Aprobar"].map((n, i) => (
        <li key={n} aria-current={i + 1 === en ? "step" : undefined}
          className={i + 1 === en ? "border-b-4 border-amber font-semibold text-text" : "border-b-4 border-transparent text-text-2"}>
          {i + 1}. {n}
        </li>
      ))}
    </ol>
  );
}

function Aviso({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="text-lg text-bad">{children}</p> : null;
}

/** El título de la vista, a 40 px también en computadora: lo que importa son los pasos. */
function Cabecera({ titulo, apoyo, acciones }: { titulo: string; apoyo?: string; acciones?: ReactNode }) {
  return (
    <div className="md:[&_h1]:text-[40px]"> {/* design-lint: ok · paso 40 de la escala; EncabezadoVista no lo ofrece en md */}
      <EncabezadoVista titulo={titulo} apoyo={apoyo} acciones={acciones} />
    </div>
  );
}

function EscenaDelTaller({ grande = false }: { grande?: boolean }) {
  return (
    <Cuadro escena={ESCENA_DE_ESPERA} componentes={COMPONENTES} pieza={PIEZA_MUESTRA} grande={grande}
      texto="Dibujo de muestra: una persona levanta una pieza en el torno, dentro del taller" />
  );
}

/** Ir a otra pantalla sin recargar, con el mismo aviso que ya escucha App: la clave en memoria no se pierde. */
function irSinRecargar(e: MouseEvent<HTMLAnchorElement>) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  window.history.pushState(null, "", e.currentTarget.getAttribute("href"));
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo(0, 0);
}

const ENLACE = "flex min-h-12 items-center text-lg font-semibold text-accent underline";

/** Entrada: la clave del taller, o una copia de la demo para probar. */
function Entrada({ hayPieza, aviso, alEntrar, alEjemplo, ocupado }: {
  hayPieza: boolean; aviso: string | null; alEntrar: (clave: string) => void; alEjemplo: () => void; ocupado: boolean;
}) {
  const [clave, setClave] = useState("");
  const textoEjemplo = ocupado ? "Preparando el ejemplo…" : "Probar con un ejemplo ficticio";
  return (
    <DisenoVista receta="panel">
      <div className="flex flex-col gap-6">
        <Cabecera titulo="Crear proceso" apoyo="Cuenta cómo haces tu pieza y la separamos en pasos, cada uno con su dibujo." />
        {hayPieza ? (
          <Superficie className="flex max-w-[520px] flex-col gap-4">
            <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (clave.trim()) alEntrar(clave.trim()); }}>
              <Campo etiqueta="Clave del taller">
                {(id) => (
                  <input id={id} type="password" autoComplete="off" className={`${CAMPO} min-h-12`} value={clave}
                    onChange={(e) => setClave(e.target.value)} />
                )}
              </Campo>
              <Aviso>{aviso}</Aviso>
              <Boton type="submit" disabled={!clave.trim()}>Entrar</Boton>
            </form>
            <Boton variante="linea" tamano="sm" disabled={ocupado} onClick={alEjemplo}>{textoEjemplo}</Boton>
          </Superficie>
        ) : (
          <div className="flex max-w-[60ch] flex-col items-start gap-4">
            <p className="text-lg text-text-2">
              Todavía no hay una pieza elegida. Abre esta pantalla desde el enlace de tu pieza o prueba con el taller de ejemplo.
            </p>
            <Aviso>{aviso}</Aviso>
            <Boton disabled={ocupado} onClick={alEjemplo}>{textoEjemplo}</Boton>
          </div>
        )}
      </div>
      <EscenaDelTaller />
    </DisenoVista>
  );
}

function AgregarPaso({ relato, principal, error, alAgregar }: {
  relato: string; principal: boolean; error: string | null; alAgregar: (cuerpo: { titulo: string; cita: string }) => Promise<boolean>;
}) {
  const [nombre, setNombre] = useState("");
  const [cita, setCita] = useState("");
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (await alAgregar({ titulo: nombre.trim(), cita: cita.trim() })) {
      setNombre("");
      setCita("");
    }
  }
  return (
    <form onSubmit={enviar} className="flex flex-col gap-4 pt-4">
      <Campo etiqueta="Nombre del paso nuevo">
        {(id) => (
          <input id={id} className={`${CAMPO} min-h-12`} required minLength={2} maxLength={40} value={nombre}
            onChange={(e) => setNombre(e.target.value)} />
        )}
      </Campo>
      <ElegirFrase relato={relato} valor={cita} alElegir={setCita} />
      <ErrorAqui mensaje={error} />
      <Boton type="submit" variante={principal ? "principal" : "linea"} className="self-start">Agregar paso</Boton>
    </form>
  );
}

export default function CrearProceso() {
  const [clave, setClave] = useState<string | null>(claveEnMemoria);
  const [{ pieza: piezaId, proceso: procesoId }, setDireccion] = useState(() => leerDireccion(window.location.search));
  const [pieza, setPieza] = useState<PiezaDelTaller | null>(null);
  const [proceso, setProceso] = useState<VistaProceso | null>(null);
  const [relato, setRelato] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [anuncio, setAnuncio] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aprobacion, setAprobacion] = useState<Aprobacion>("listo");
  const [errorAprobar, setErrorAprobar] = useState<string | null>(null);
  /** Cuándo se abrió la pregunta: un toque de "Sí, aprobar" muy pronto es el segundo del doble toque. */
  const abiertaEn = useRef(0);
  /** Dónde se hizo el último cambio (un paso o "agregar"): ahí se dice si falló. */
  const [lugar, setLugar] = useState("");
  const [recargas, setRecargas] = useState(0);
  const [componentes, setComponentes] = useState<ReadonlyMap<string, Componente>>(COMPONENTES);
  // Un cambio a la vez: un doble toque no manda dos.
  const enCurso = useRef(false);

  const irA = useCallback((datos: { pieza: number | null; proceso: number | null }) => {
    window.history.replaceState(null, "", `${window.location.pathname}${escribirDireccion(window.location.search, datos)}`);
    setDireccion(datos);
  }, []);

  const entrar = (nueva: string | null) => {
    claveEnMemoria = nueva;
    setClave(nueva);
    setAviso(null);
  };

  /** Una clave que no abre este taller regresa a la entrada con lo que dijo el servidor. */
  const fallo = useCallback((e: unknown) => {
    if (e instanceof ErrorDelTaller && (e.estado === 401 || e.estado === 403)) {
      claveEnMemoria = null;
      setClave(null);
    }
    setAviso(mensajeDe(e));
  }, []);

  useEffect(() => {
    if (piezaId === null) return;
    let vivo = true;
    api.pieza(piezaId).then((p) => vivo && setPieza(p)).catch(() => vivo && setPieza(null));
    return () => { vivo = false; };
  }, [piezaId]);

  // Trae el proceso y, mientras se separa, vuelve a preguntar cada pocos segundos con la pestaña a la vista.
  useEffect(() => {
    if (clave === null || procesoId === null) return;
    let vivo = true;
    let reloj: number | undefined;
    const consultar = async () => {
      window.clearTimeout(reloj);
      if (!vivo || document.hidden) return;
      try {
        const nuevo = await api.leer(clave, procesoId);
        if (!vivo) return;
        setProceso(nuevo);
        setAviso(null);
        if (nuevo.estado === "generando") reloj = window.setTimeout(consultar, CADA_CONSULTA_MS);
      } catch (e) {
        if (!vivo) return;
        fallo(e);
        if (e instanceof ErrorDelTaller && (e.estado === 0 || e.estado >= 500)) reloj = window.setTimeout(consultar, CADA_CONSULTA_MS);
      }
    };
    const alVolver = () => { if (!document.hidden) void consultar(); };
    document.addEventListener("visibilitychange", alVolver);
    void consultar();
    return () => {
      vivo = false;
      window.clearTimeout(reloj);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [clave, procesoId, recargas, fallo]);

  const listo = proceso !== null && proceso.estado !== "generando";
  useEffect(() => {
    if (!listo || clave === null || procesoId === null) return;
    let vivo = true;
    // Si no responde, se quedan los sustitutos: la escena ya está completa con ellos.
    api.dibujos(clave, procesoId).then(({ dibujos }) => {
      const aprobados = dibujos.filter((d) => d.estado === "aprobado");
      if (vivo && aprobados.length)
        setComponentes(new Map([...COMPONENTES, ...aprobados.map((d) => [d.slug, d.dibujo] as const)]));
    }).catch(() => undefined);
    return () => { vivo = false; };
  }, [listo, clave, procesoId]);

  async function hacer(accion: () => Promise<void>): Promise<boolean> {
    if (enCurso.current) return false;
    enCurso.current = true;
    setOcupado(true);
    setAviso(null);
    try {
      await accion();
      return true;
    } catch (e) {
      fallo(e);
      return false;
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }

  const probarEjemplo = () => void hacer(async () => {
    const copia = await api.ejemplo();
    const primera = copia.piezas[0];
    if (!primera) throw new Error("El ejemplo no trae ninguna pieza. Vuelve a intentarlo.");
    setProceso(null);
    setPieza(null);
    irA({ pieza: primera.id, proceso: null });
    claveDeEjemplo = copia.taller.claveMaestro;
    entrar(claveDeEjemplo);
  });

  if (clave === null)
    return <Entrada hayPieza={piezaId !== null || procesoId !== null} aviso={aviso} alEntrar={entrar} alEjemplo={probarEjemplo} ocupado={ocupado} />;

  const ejemplo = pieza?.taller.ficticio ?? false;
  const etiquetas = (
    <div className="flex flex-wrap items-center gap-3">
      {ejemplo && <InsigniaDato>Ejemplo ficticio</InsigniaDato>}
      {proceso?.grabada && <Chip>Respuesta grabada</Chip>}
      {pieza && <p className="hidden text-base text-text-2 md:block">{pieza.nombre} · {pieza.taller.nombre}</p>}
    </div>
  );
  const salir = (
    <div className="flex flex-col items-start gap-1">
      {clave === claveDeEjemplo && (
        <details>
          <summary className="flex min-h-12 cursor-pointer items-center text-base font-semibold text-accent">Ver la clave de tu taller de ejemplo</summary>
          <p className="text-base break-all text-text select-all">{clave}</p>
        </details>
      )}
      <button type="button" className="min-h-12 text-base font-semibold text-accent underline"
        onClick={() => { setProceso(null); entrar(null); }}>
        Salir del taller
      </button>
    </div>
  );

  // 1 · Contar
  if (procesoId === null) {
    const separar = (e: FormEvent) => {
      e.preventDefault();
      if (piezaId === null || !relato.trim()) return;
      void hacer(async () => {
        const { id } = await api.crear(clave, piezaId, relato.trim());
        setProceso(null);
        irA({ pieza: piezaId, proceso: id });
      });
    };
    return (
      <DisenoVista receta="panel">
        <form onSubmit={separar} className="flex flex-col gap-4">
          <Cabecera titulo="Cuenta tu proceso" />
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <Avance en={1} />
            {etiquetas}
          </div>
          <p className="text-lg text-text-2">Dilo como se lo contarías a quien empieza en el taller, en orden.</p>
          {ejemplo && !relato.trim() && (
            <Boton type="button" variante="linea" tamano="sm" className="self-start" onClick={() => setRelato(relatoDeEjemplo.trim())}>
              Usar el relato de ejemplo
            </Boton>
          )}
          {/* La grabadora es compartida y no trae estilo propio: aquí se le da el del taller, con cuatro renglones. */}
          <div className="text-lg [&_button]:rounded-[var(--radius-md)] [&_button]:border-2 [&_button]:border-accent [&_button]:font-semibold [&_button]:text-accent [&_label]:mb-2 [&_label]:block [&_label]:font-semibold [&_textarea]:h-32 [&_textarea]:rounded-[var(--radius-sm)] [&_textarea]:border [&_textarea]:border-text-2 [&_textarea]:bg-surface [&_textarea]:p-4">
            <Grabadora etiqueta="¿Cómo haces tu pieza?" texto={relato} alCambiarTexto={setRelato} />
          </div>
          {piezaId === null && <Aviso>Falta la pieza. Abre esta pantalla desde el enlace de tu pieza.</Aviso>}
          <Aviso>{aviso}</Aviso>
          <Boton type="submit" className="self-start" disabled={ocupado || piezaId === null || !relato.trim()}>
            {ocupado ? "Enviando…" : "Separar en pasos"}
          </Boton>
          {salir}
        </form>
        <EscenaDelTaller />
      </DisenoVista>
    );
  }

  const otro = () => {
    setRelato(proceso?.relato ?? "");
    setProceso(null);
    setComponentes(COMPONENTES);
    irA({ pieza: proceso?.piezaId ?? piezaId, proceso: null });
  };

  if (!proceso) {
    if (!aviso) return <EstadoCargando />;
    return (
      <DisenoVista receta="panel">
        <div className="flex flex-col items-start gap-4">
          <EstadoError onReintentar={() => { setAviso(null); setRecargas((n) => n + 1); }} />
          <Aviso>{aviso}</Aviso>
          <Boton variante="linea" onClick={otro}>Contar un proceso nuevo</Boton>
        </div>
        <EscenaDelTaller />
      </DisenoVista>
    );
  }

  // 2 · Separar: la espera se ve útil.
  if (proceso.estado === "generando") {
    return (
      <div className="flex flex-col gap-3">
        <Cabecera titulo="Separando tus pasos" />
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
          <Avance en={2} />
          {etiquetas}
        </div>
        <DisenoVista receta="flujo">
          <div className="flex flex-col gap-4">
            <EscenaDelTaller grande />
            <p role="status" className="text-lg text-text">
              Se está dibujando la escena de cada paso. Mientras, ves un dibujo de muestra: el taller, una persona y el torno.
            </p>
            <Aviso>{aviso}</Aviso>
            {salir}
          </div>
          <Superficie className="flex flex-col gap-3 self-start">
            <EncabezadoSeccion titulo="Tu relato" />
            <p className="text-lg break-words text-text-2">{proceso.relato}</p>
          </Superficie>
        </DisenoVista>
      </div>
    );
  }

  // 3 y 4 · Revisar y aprobar
  const aprobado = proceso.estado === "aprobado";
  const pasos = proceso.pasos;
  const cambiar = (en: string, pedido: () => Promise<VistaProceso>, dicho: string) =>
    hacer(async () => {
      setLugar(en);
      setAnuncio("");
      setProceso(await pedido());
      setAnuncio(dicho);
    });
  const acciones: AccionesPaso = {
    mover: (p: Paso, destino) => void cambiar(p.id, () => api.cambiar(clave, proceso.id, p.id, { orden: destino }),
      `«${p.titulo}» quedó en el lugar ${destino + 1}.`),
    reservar: (p) => void cambiar(p.id, () => api.cambiar(clave, proceso.id, p.id, { reservado: !p.reservado }),
      p.reservado ? `«${p.titulo}» se muestra a clientes.` : `«${p.titulo}» queda guardado para el taller.`),
    quitar: (p) => void cambiar(p.id, () => api.cambiar(clave, proceso.id, p.id, { quitar: true }), `Se quitó «${p.titulo}».`),
    corregir: (p, cambios: CambiosPaso) => cambiar(p.id, () => api.cambiar(clave, proceso.id, p.id, cambios), "Paso corregido."),
  };
  const agregar = (cuerpo: { titulo: string; cita: string }) =>
    cambiar("agregar", () => api.agregar(clave, proceso.id, cuerpo), `Se agregó «${cuerpo.titulo}».`);

  async function alAprobar(toque: Toque) {
    if (toque === "aprobar") abiertaEn.current = Date.now();
    const lista = confirmacionLista(abiertaEn.current, Date.now());
    const sigue = tocarAprobacion(aprobacion, toque, lista);
    setAprobacion(sigue.fase);
    setErrorAprobar(null);
    if (!sigue.enviar) return;
    try {
      setProceso(await api.aprobar(clave!, proceso!.id));
      setAprobacion("listo");
      window.scrollTo(0, 0);
    } catch (e) {
      setErrorAprobar(mensajeDe(e));
      setAprobacion("confirmando");
    }
  }

  const { nota, otras } = resumirPreguntas(proceso.preguntas);
  const errorAgregar = lugar === "agregar" ? aviso : null;
  const botonAprobar = puedeAprobar(proceso) && (
    <Boton className="w-full md:w-auto" disabled={ocupado} onClick={() => void alAprobar("aprobar")}>Aprobar el proceso</Boton>
  );
  const enlace = (ruta: string, texto: string) => (
    <a className={ENLACE} href={`/${ruta}/${proceso.id}${window.location.search}`} onClick={irSinRecargar}>{texto}</a>
  );

  return (
    <div className="flex flex-col gap-2">
      <Cabecera
        titulo={aprobado ? "Proceso aprobado" : "Revisa tus pasos"}
        acciones={aprobado
          ? <Enlace href="/taller" onClick={irSinRecargar}>Ir a Mi taller</Enlace>
          : botonAprobar && <div className="hidden md:block">{botonAprobar}</div>}
      />
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
        <Avance en={aprobado ? 4 : 3} />
        {etiquetas}
      </div>
      <p role="status" className="sr-only">{anuncio}</p>
      <div className="flex flex-col">
        {pasos.length === 0 && (
          <p className="border-t border-line pt-4 text-lg text-text">
            {nota ?? "No salieron pasos de tu relato. Agrégalos a mano."} Ponle nombre a cada uno y elige su frase.
          </p>
        )}
        <ListaDePasos pasos={pasos} editable={!aprobado} acciones={acciones} componentes={componentes}
          pieza={PIEZA_MUESTRA} relato={proceso.relato} error={aviso ? { paso: lugar, mensaje: aviso } : null} />
        {pasos.length > 0 && nota && !aprobado && <p className="border-t border-line py-3 text-lg text-text">{nota}</p>}
        {pasos.length > 0 && <p className="border-t border-line py-3 text-base text-text-2">La pieza que se ve en las escenas es un dibujo de muestra.</p>}
        {!aprobado && pasos.length < MAXIMO_PASOS && (
          pasos.length < MINIMO_PASOS ? (
            <AgregarPaso relato={proceso.relato} principal error={errorAgregar} alAgregar={agregar} />
          ) : (
            <details className="border-t border-line pt-2">
              <summary className="flex min-h-12 scroll-mb-24 cursor-pointer items-center text-lg font-semibold text-accent">¿Falta un paso? Agrégalo</summary>
              <AgregarPaso relato={proceso.relato} principal={false} error={errorAgregar} alAgregar={agregar} />
            </details>
          )
        )}
        {!aprobado && pasos.length < MINIMO_PASOS && (
          <p className="pt-3 text-lg text-text-2">Con {MINIMO_PASOS} pasos o más puedes aprobar el proceso.</p>
        )}
      </div>
      {!aprobado && botonAprobar && <div className="md:hidden">{botonAprobar}</div>}
      <div className="flex max-w-[800px] flex-col items-start gap-2 border-t border-line pt-3">
        <details className="w-full">
          <summary className="flex min-h-12 cursor-pointer items-center text-lg font-semibold text-accent">Leer tu relato completo</summary>
          <p className="pt-2 text-lg break-words text-text-2">{proceso.relato}</p>
        </details>
        {/* Los dibujos y las preguntas tienen su pantalla, que pide la clave por su cuenta. */}
        {pasos.length > 0 && enlace("dibujos", "Cómo se dibujó")}
        {otras.length > 0 && (
          <section aria-label="Preguntas sobre tu oficio" className="flex flex-col items-start gap-2 pt-3">
            <EncabezadoSeccion titulo="Preguntas para ti" />
            <ul className="flex flex-col gap-2 text-lg text-text-2">
              {otras.map((q) => <li key={q.id}>{q.texto}</li>)}
            </ul>
            {enlace("preguntas", "Contestar preguntas")}
          </section>
        )}
        {aprobado && (
          <>
            <p className="text-lg text-text-2">Ya no se edita. Tus próximos lotes siguen estos pasos.</p>
            <Boton variante="linea" onClick={otro}>Contar un proceso nuevo</Boton>
          </>
        )}
        {salir}
      </div>
      <ConfirmarAprobacion fase={aprobacion} error={errorAprobar} alTocar={(t) => void alAprobar(t)} />
    </div>
  );
}
