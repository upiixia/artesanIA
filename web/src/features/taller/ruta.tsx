import { useEffect, useRef, useState, type FormEvent } from "react";
import { Boton, Enlace } from "../../lib/ui/Button";
import { EstadoCargando, EstadoError, EstadoVacio } from "../../lib/ui/Estados";
import { Chip, EncabezadoSeccion, Estadistica, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import { audiosDelLote, type AudioDePaso } from "../../lib/audio-paso/api";
import { PublicarVoz } from "../../lib/audio-paso/PublicarVoz";
import { cargarLote, enviarAccion, type LoteVista } from "./api";
import { DiarioDelLote } from "./DiarioDelLote";
import { conLoteNuevo, recargarLote } from "./diario";
import {
  accionDelBoton,
  cifraDeCuentas,
  nuevaLlave,
  preguntaDeTiempo,
  puedeReintentar,
  RechazoDelTaller,
  tocarAnular,
  type Accion,
} from "./logica";
import { CLAVE_ESPACIO_DEMO, CLAVE_SESION_LOTES, consultaDeLotes, decidirLotes, textoDeLotesAbiertos } from "./lotes";
import { conAudioDePaso, pasoElegido, pasosParaVoz } from "./voz";

// P5 · Mi taller (receta lista): los lotes abiertos en columnas, el botón grande de avisar el siguiente paso.
// La clave del taller se escribe en el campo y vive solo en la memoria de la pestaña; nunca va en la URL ni en almacenamiento.
// Los lotes llegan en la URL como ?lotes=1,2 (los ids que devuelve POST /api/espacios). Si la dirección no los trae,
// se usan los de esta pestaña y, después, el lote de la demostración de este navegador (ver lotes.ts).

/**
 * Turno de un lote. Mientras no esté "listo" no se puede tocar nada del lote: después de un aviso
 * se pasa por "actualizando" hasta que llega el lote nuevo, así un segundo toque no usa datos viejos.
 */
type Turno =
  | { fase: "listo" }
  | { fase: "confirmando"; accion: Accion }
  | { fase: "enviando"; accion: Accion; llave: string }
  | { fase: "actualizando"; accion: Accion }
  | { fase: "error"; accion: Accion; llave: string; mensaje: string };

type Carga = { tipo: "cargando" } | { tipo: "listo"; lotes: LoteVista[] } | { tipo: "error"; mensaje: string };

const formatoFecha = (iso: string) => new Date(iso).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });

/** Lee la dirección y los almacenes del navegador. Un almacén bloqueado (privado, sin permiso) cuenta como vacío. */
function decisionInicial() {
  const leer = (almacen: Storage, llave: string) => {
    try {
      return almacen.getItem(llave);
    } catch {
      return null;
    }
  };
  return decidirLotes({
    direccion: new URLSearchParams(window.location.search).get("lotes"),
    sesion: leer(sessionStorage, CLAVE_SESION_LOTES),
    demo: leer(localStorage, CLAVE_ESPACIO_DEMO),
  });
}

function guardarLotesAbiertos(ids: number[]) {
  try {
    sessionStorage.setItem(CLAVE_SESION_LOTES, textoDeLotesAbiertos(ids));
  } catch {
    // Sin sessionStorage la pestaña solo pierde la memoria de lotes: la dirección sigue funcionando.
  }
}

function tituloDelPaso(lote: LoteVista, accion: Accion): string | null {
  if (accion.tipo === "empezo") return lote.pasos[lote.punto.numero]?.titulo ?? null;
  if (accion.tipo === "termino") return lote.pasos[lote.punto.numero - 1]?.titulo ?? null;
  return null;
}

/** Qué aviso se va a anular: el paso y la fecha, para que la maestra sepa cuál es. */
function avisoAAnular(lote: LoteVista, anulaId: number | undefined): string {
  const evento = lote.historial.find((e) => e.id === anulaId);
  if (!evento) return "el último aviso";
  const paso = lote.pasos.find((p) => p.id === evento.pasoId)?.titulo ?? "un paso del taller";
  const verbo = evento.tipo === "empezo" ? "Empezó" : "Terminó";
  return `${verbo} "${paso}", ${formatoFecha(evento.ocurrioEn)}`;
}

function preguntaDelLote(lote: LoteVista, ahora: Date): string | null {
  if (lote.punto.estado !== "en-curso" || !lote.punto.desde) return null;
  const paso = lote.pasos[lote.punto.numero - 1];
  if (!paso?.duracionDicha || !preguntaDeTiempo(paso.duracionDicha, lote.punto.desde, ahora)) return null;
  return `¿Ya terminó "${paso.titulo}"? El taller dijo que tarda ${paso.duracionDicha}.`;
}

type DialogoProps = {
  abierto: boolean;
  titulo: string;
  detalle: string;
  fase: Turno["fase"];
  mensaje?: string;
  onConfirmar: () => void;
  onCancelar: () => void;
};

/** Confirmación nativa y modal: se centra en la pantalla, atrapa el foco y Escape cancela (salvo mientras envía). */
function DialogoConfirmar({ abierto, titulo, detalle, fase, mensaje, onConfirmar, onCancelar }: DialogoProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const enviando = fase === "enviando";

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      d.showModal();
      d.querySelector<HTMLButtonElement>("[data-cancelar]")?.focus();
    }
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!enviando) onCancelar();
      }}
      className="m-auto w-[min(92vw,440px)] rounded-[var(--radius-md)] bg-surface p-6 text-text backdrop:bg-dark/50"
    >
      <div className="flex flex-col gap-4">
        <EncabezadoSeccion titulo={titulo} />
        <p className="text-lg text-text-2">{detalle}</p>
        {mensaje && <p role="alert" className="text-lg text-bad">{mensaje}</p>}
        <div className="flex flex-wrap gap-3">
          <Boton tamano="md" disabled={enviando} onClick={onConfirmar}>
            {enviando ? "Avisando…" : fase === "error" ? "Reintentar" : "Sí, confirmar"}
          </Boton>
          <Boton data-cancelar variante="linea" tamano="md" disabled={enviando} onClick={onCancelar}>
            Cancelar
          </Boton>
        </div>
      </div>
    </dialog>
  );
}

export default function MiTaller() {
  const [clave, setClave] = useState<string | null>(null);
  const [borrador, setBorrador] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [decision] = useState(decisionInicial);
  const ids = decision.ids;
  const [carga, setCarga] = useState<Carga>({ tipo: "cargando" });
  const [recargas, setRecargas] = useState(0);
  const [turnos, setTurnos] = useState<Record<number, Turno>>({});
  const [avisos, setAvisos] = useState<Record<number, string | null>>({});
  const [voces, setVoces] = useState<Record<number, AudioDePaso[]>>({});
  const [pasosDeVoz, setPasosDeVoz] = useState<Record<number, string>>({});
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    const reloj = setInterval(() => setAhora(new Date()), 60_000);
    return () => clearInterval(reloj);
  }, []);

  // Si el lote vino de la pestaña o de la demostración, la dirección lo lleva: recargar y compartir funcionan.
  useEffect(() => {
    if (ids.length === 0 || decision.origen === "direccion") return;
    history.replaceState(null, "", `${window.location.pathname}${consultaDeLotes(ids)}`);
  }, [decision, ids]);

  useEffect(() => {
    if (clave === null || ids.length === 0) return;
    let vigente = true;
    // Una recarga del lote no borra lo que ya se ve: solo la primera vez muestra "cargando".
    setCarga((previo) => (previo.tipo === "listo" ? previo : { tipo: "cargando" }));
    Promise.all(ids.map((id) => cargarLote(id, clave)))
      .then((lotes) => {
        if (!vigente) return;
        guardarLotesAbiertos(ids);
        setCarga({ tipo: "listo", lotes });
      })
      .catch((e: unknown) => {
        if (!vigente) return;
        if (e instanceof RechazoDelTaller && /clave/i.test(e.message)) {
          setClave(null);
          setAviso(e.message);
          return;
        }
        setCarga({ tipo: "error", mensaje: e instanceof Error ? e.message : "Error" });
      });
    return () => {
      vigente = false;
    };
  }, [clave, ids, recargas]);

  // Las voces ya publicadas de cada lote. Se piden cada vez que cambia la carga; si fallan, el control sale sin voz previa.
  useEffect(() => {
    if (carga.tipo !== "listo") return;
    let vigente = true;
    for (const lote of carga.lotes) {
      audiosDelLote(lote.id)
        .then((lista) => {
          if (vigente) setVoces((v) => ({ ...v, [lote.id]: lista }));
        })
        .catch(() => undefined);
    }
    return () => {
      vigente = false;
    };
  }, [carga]);

  function entrar(evento: FormEvent) {
    evento.preventDefault();
    const limpia = borrador.trim();
    if (!limpia) return;
    setAviso(null);
    setClave(limpia);
  }

  function salir() {
    setClave(null);
    setBorrador("");
    setCarga({ tipo: "cargando" });
    setTurnos({});
    setAvisos({});
  }

  function ponerTurno(id: number, turno: Turno) {
    setTurnos((t) => ({ ...t, [id]: turno }));
  }

  /** Trae el lote de nuevo y lo cambia en la lista. El turno vuelve a "listo" solo al terminar. */
  async function refrescar(id: number) {
    if (clave === null) return;
    await recargarLote(id, {
      cargar: (cual) => cargarLote(cual, clave),
      alTener: (nuevo) => setCarga((previo) => (previo.tipo === "listo" ? { tipo: "listo", lotes: conLoteNuevo(previo.lotes, nuevo) } : previo)),
      alFallar: () => setAvisos((a) => ({ ...a, [id]: "No pudimos traer lo último del taller. Recarga la página antes de avisar." })),
    });
    ponerTurno(id, { fase: "listo" });
  }

  /** Después de un aviso por voz o texto: el lote se vuelve a pedir y mientras tanto no se puede avisar. */
  function releer(id: number) {
    setAvisos((a) => ({ ...a, [id]: null }));
    ponerTurno(id, { fase: "actualizando", accion: { tipo: "empezo", etiqueta: "Actualizando…" } });
    void refrescar(id);
  }

  /**
   * Manda el aviso con una llave. Un fallo de red deja reintentar con la misma llave (el servidor no lo
   * registra dos veces). Un rechazo del taller (paso fuera de orden, lote terminado…) no se reintenta:
   * se muestra su mensaje y se recarga el lote para ofrecer lo que toca ahora.
   */
  async function confirmar(lote: LoteVista, accion: Accion, llave: string) {
    if (clave === null) return;
    ponerTurno(lote.id, { fase: "enviando", accion, llave });
    try {
      await enviarAccion(lote.id, clave, accion, llave);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : "No pudimos avisar. Vuelve a intentarlo.";
      if (puedeReintentar(e)) {
        ponerTurno(lote.id, { fase: "error", accion, llave, mensaje });
        return;
      }
      setAvisos((a) => ({ ...a, [lote.id]: mensaje }));
      ponerTurno(lote.id, { fase: "actualizando", accion });
      await refrescar(lote.id);
      return;
    }
    setAvisos((a) => ({ ...a, [lote.id]: null }));
    ponerTurno(lote.id, { fase: "actualizando", accion });
    await refrescar(lote.id);
  }

  function avisar(lote: LoteVista, accion: Accion) {
    ponerTurno(lote.id, { fase: "confirmando", accion });
  }

  function tocarAnularEn(lote: LoteVista) {
    const estado = tocarAnular({ fase: "listo" }, lote);
    if (estado.fase === "confirmando" && estado.accion) ponerTurno(lote.id, { fase: "confirmando", accion: estado.accion });
  }

  if (ids.length === 0) {
    return (
      <DisenoVista receta="lista">
        <EncabezadoVista titulo="Mi taller" apoyo="Aquí avisas cada paso de tu pieza cuando empieza o termina." />
        <Superficie className="flex max-w-[520px] flex-col items-start gap-4">
          <EncabezadoSeccion titulo="Todavía no hay un lote abierto" />
          <p className="text-lg text-text-2">Abre Mi taller desde la portada, en «Soy la maestra (demostración)».</p>
          <Enlace variante="linea" tamano="md" href="/">Ir a la portada</Enlace>
        </Superficie>
      </DisenoVista>
    );
  }

  if (clave === null) {
    return (
      <DisenoVista receta="lista">
        <EncabezadoVista titulo="Mi taller" apoyo="Entra con la clave del taller para avisar cada paso." />
        <Superficie className="flex max-w-[520px] flex-col gap-4">
          <form onSubmit={entrar} className="flex flex-col gap-4">
            <label className="flex flex-col gap-2 text-lg text-text">
              Clave del taller
              <input
                type="password"
                autoComplete="off"
                value={borrador}
                onChange={(e) => setBorrador(e.target.value)}
                className="min-h-[52px] rounded-[var(--radius-md)] border border-line bg-bg px-4 text-lg text-text focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-accent"
              />
            </label>
            <Boton type="submit" tamano="md" disabled={!borrador.trim()}>Entrar</Boton>
          </form>
          {aviso && <p role="alert" className="text-lg text-bad">{aviso}</p>}
        </Superficie>
      </DisenoVista>
    );
  }

  return (
    <DisenoVista receta="lista">
      <EncabezadoVista
        titulo="Mi taller"
        apoyo="Avisa cada paso cuando empieza o termina. Cada aviso queda registrado y se puede anular."
        acciones={<Boton variante="linea" tamano="sm" onClick={salir}>Salir del taller</Boton>}
      />
      {carga.tipo === "cargando" && <EstadoCargando />}
      {carga.tipo === "error" && <EstadoError onReintentar={() => setRecargas((n) => n + 1)} />}
      {carga.tipo === "listo" && carga.lotes.length === 0 && <EstadoVacio />}
      {carga.tipo === "listo" && carga.lotes.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2">
          {carga.lotes.map((lote) => {
            const turno: Turno = turnos[lote.id] ?? { fase: "listo" };
            const accion = turno.fase === "listo" ? accionDelBoton(lote) : turno.accion;
            const pregunta = preguntaDelLote(lote, ahora);
            const enCurso = lote.punto.estado === "en-curso";
            const titulo =
              accion?.tipo === "anulado"
                ? "¿Anular el último aviso?"
                : accion?.tipo === "empezo"
                  ? `¿Empezó "${(accion && tituloDelPaso(lote, accion)) ?? "el siguiente paso"}"?`
                  : `¿Terminó "${(accion && tituloDelPaso(lote, accion)) ?? "el paso en curso"}"?`;
            const detalle =
              accion?.tipo === "anulado"
                ? `Se anula el aviso (${avisoAAnular(lote, accion.anulaId)}). No se borra nada: queda un aviso nuevo que lo anula.`
                : "Revisa que sea el paso correcto antes de confirmar.";
            const cifra = lote.cuentas ? cifraDeCuentas(lote.cuentas) : null;
            const vocesDelLote = voces[lote.id] ?? [];
            const vozDelPaso = pasoElegido(lote, vocesDelLote, pasosDeVoz[lote.id]);
            const vozPublicada = vocesDelLote.find((a) => a.pasoId === vozDelPaso?.id) ?? null;
            return (
              <Superficie key={lote.id} className="flex flex-col gap-6">
                <div className="flex flex-col gap-3">
                  {lote.taller.ficticio && <InsigniaDato>Ejemplo ficticio</InsigniaDato>}
                  <EncabezadoSeccion titulo={`Lote de ${lote.pieza.nombre.toLowerCase()}`}>
                    <p className="text-lg text-text-2">
                      {lote.punto.estado === "lista"
                        ? "La pieza ya está lista."
                        : enCurso
                          ? `En curso: paso ${lote.punto.numero} de ${lote.punto.total}, ${lote.punto.titulo ?? "sin nombre"}.`
                          : lote.punto.numero === 0
                            ? `Todavía no empieza. El primer paso es ${lote.pasos[0]?.titulo ?? "el primero"}.`
                            : `Último aviso: terminó el paso ${lote.punto.numero}. Sigue el paso ${lote.punto.numero + 1}.`}
                    </p>
                  </EncabezadoSeccion>
                </div>

                {pregunta && <p className="rounded-[var(--radius-md)] bg-amber/25 p-4 text-lg text-text">{pregunta}</p>}

                {avisos[lote.id] && <p role="alert" className="text-lg text-bad">{avisos[lote.id]}</p>}

                {turno.fase === "actualizando" ? (
                  <Boton tamano="md" disabled>Actualizando…</Boton>
                ) : (
                  turno.fase === "listo" &&
                  accion && (
                    <Boton tamano="md" onClick={() => avisar(lote, accion)}>
                      {accion.etiqueta}
                    </Boton>
                  )
                )}

                <DiarioDelLote lote={lote} clave={clave} alCambiarElLote={() => releer(lote.id)} />

                <DialogoConfirmar
                  abierto={turno.fase === "confirmando" || turno.fase === "enviando" || turno.fase === "error"}
                  titulo={titulo}
                  detalle={detalle}
                  fase={turno.fase}
                  mensaje={turno.fase === "error" ? turno.mensaje : undefined}
                  onConfirmar={() => {
                    if (turno.fase === "confirmando") confirmar(lote, turno.accion, nuevaLlave());
                    if (turno.fase === "error") confirmar(lote, turno.accion, turno.llave);
                  }}
                  onCancelar={() => {
                    if (turno.fase === "enviando") return;
                    if (turno.fase === "error") {
                      // No se sabe si el taller registró el aviso: se trae el lote antes de dejar tocar.
                      ponerTurno(lote.id, { fase: "actualizando", accion: turno.accion });
                      refrescar(lote.id);
                      return;
                    }
                    ponerTurno(lote.id, { fase: "listo" });
                  }}
                />

                <ol className="flex flex-col gap-2" aria-label={`Pasos del lote de ${lote.pieza.nombre.toLowerCase()}`}>
                  {lote.pasos.map((paso, i) => {
                    const hecho = enCurso ? i < lote.punto.numero - 1 : i < lote.punto.numero;
                    const actual = enCurso && i === lote.punto.numero - 1;
                    return (
                      <li key={i} className={`flex items-center justify-between gap-3 text-lg ${hecho || actual ? "text-text" : "text-text-2"}`}>
                        <span>{paso.titulo ?? "Un paso que el taller prefiere guardar"}</span>
                        <span className="shrink-0 whitespace-nowrap">
                          <Chip tono={hecho ? "ok" : actual ? "ambar" : "neutro"}>{hecho ? "Listo" : actual ? "En curso" : "Falta"}</Chip>
                        </span>
                      </li>
                    );
                  })}
                </ol>

                {vozDelPaso && (
                  <details className="border-t border-line pt-2">
                    <summary className="flex min-h-12 scroll-mb-24 cursor-pointer items-center text-lg font-semibold text-accent">
                      {vocesDelLote.length > 0 ? `Tu voz en los pasos (${vocesDelLote.length})` : "Pon tu voz en los pasos"}
                    </summary>
                    <section aria-label="Tu voz en los pasos" className="flex flex-col gap-4 pt-3">
                      <label className="flex flex-col gap-2 text-base text-text">
                        Paso
                        <select
                          value={vozDelPaso.id}
                          onChange={(e) => setPasosDeVoz((v) => ({ ...v, [lote.id]: e.target.value }))}
                          className="min-h-[52px] w-full rounded-[var(--radius-md)] border border-text-2 bg-bg px-4 text-lg text-text"
                        >
                          {pasosParaVoz(lote).map((p) => (
                            <option key={p.id} value={p.id}>
                              {vocesDelLote.some((a) => a.pasoId === p.id) ? `${p.titulo} · ya se oye` : p.titulo}
                            </option>
                          ))}
                        </select>
                      </label>
                      <PublicarVoz
                        key={vozDelPaso.id}
                        loteId={lote.id}
                        paso={vozDelPaso}
                        clave={clave}
                        publicado={vozPublicada}
                        alCambiar={(audio) => setVoces((v) => ({ ...v, [lote.id]: conAudioDePaso(v[lote.id] ?? [], vozDelPaso.id, audio) }))}
                      />
                    </section>
                  </details>
                )}

                <div className="flex flex-wrap gap-8">
                  <Estadistica valor={lote.lugares.apartados} etiqueta={`personas esperan su pieza (de ${lote.lugares.paraApartar})`} />
                  {cifra && <Estadistica valor={cifra.valor} etiqueta={cifra.etiqueta} />}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-base text-text-2">
                  <span>{lote.ultimaNoticia ? `Última noticia: ${formatoFecha(lote.ultimaNoticia)}` : "Todavía no hay avisos."}</span>
                  <Boton
                    variante="linea"
                    tamano="sm"
                    disabled={turno.fase !== "listo" || !lote.historial.some((e) => e.tipo !== "anulado" && !e.anulado)}
                    onClick={() => tocarAnularEn(lote)}
                  >
                    Anular el último aviso
                  </Boton>
                </div>
              </Superficie>
            );
          })}
        </div>
      )}
    </DisenoVista>
  );
}
