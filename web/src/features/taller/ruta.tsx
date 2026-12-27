import { useEffect, useState, type FormEvent } from "react";
import { Boton } from "../../lib/ui/Button";
import { EstadoCargando, EstadoError, EstadoVacio } from "../../lib/ui/Estados";
import { Chip, EncabezadoSeccion, Estadistica, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import { cargarLote, enviarAccion, ErrorDelTaller, type LoteVista } from "./api";
import { accionDelBoton, nuevaLlave, preguntaDeTiempo, textoCuentas, tocarAnular, type Accion } from "./logica";

// P5 · Mi taller (receta lista): los lotes abiertos en columnas, el botón grande de avisar el siguiente paso.
// La clave del taller se escribe en el campo y vive solo en la memoria de la pestaña; nunca va en la URL.
// Los lotes llegan en la URL como ?lotes=1,2 (los ids que devuelve POST /api/espacios).

/** Turno de un lote: nada, pidiendo confirmación, enviando o con un error que se puede reintentar. */
type Turno =
  | { fase: "listo" }
  | { fase: "confirmando"; accion: Accion }
  | { fase: "enviando"; accion: Accion; llave: string }
  | { fase: "error"; accion: Accion; llave: string; mensaje: string };

type Carga = { tipo: "cargando" } | { tipo: "listo"; lotes: LoteVista[] } | { tipo: "error"; mensaje: string };

const formatoFecha = (iso: string) => new Date(iso).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });

function lotesDeLaURL(): number[] {
  const crudo = new URLSearchParams(window.location.search).get("lotes") ?? "";
  return crudo.split(",").map(Number).filter((n) => Number.isSafeInteger(n) && n > 0);
}

function tituloDelAviso(lote: LoteVista, accion: Accion): string | null {
  if (accion.tipo === "empezo") return lote.pasos[lote.punto.numero]?.titulo ?? null;
  if (accion.tipo === "termino") return lote.pasos[lote.punto.numero - 1]?.titulo ?? null;
  return null;
}

function preguntaDelLote(lote: LoteVista, ahora: Date): string | null {
  if (lote.punto.estado !== "en-curso" || !lote.punto.desde) return null;
  const paso = lote.pasos[lote.punto.numero - 1];
  if (!paso?.duracionDicha || !preguntaDeTiempo(paso.duracionDicha, lote.punto.desde, ahora)) return null;
  return `¿Ya terminó "${paso.titulo}"? El taller dijo que tarda ${paso.duracionDicha}.`;
}

export default function MiTaller() {
  const [clave, setClave] = useState<string | null>(null);
  const [borrador, setBorrador] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [ids] = useState(lotesDeLaURL);
  const [carga, setCarga] = useState<Carga>({ tipo: "cargando" });
  const [recargas, setRecargas] = useState(0);
  const [turnos, setTurnos] = useState<Record<number, Turno>>({});
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    const reloj = setInterval(() => setAhora(new Date()), 60_000);
    return () => clearInterval(reloj);
  }, []);

  useEffect(() => {
    if (clave === null) return;
    if (ids.length === 0) {
      setCarga({ tipo: "listo", lotes: [] });
      return;
    }
    let vigente = true;
    // Una recarga después de un aviso no borra lo que ya se ve: solo la primera vez muestra "cargando".
    setCarga((previo) => (previo.tipo === "listo" ? previo : { tipo: "cargando" }));
    Promise.all(ids.map((id) => cargarLote(id, clave)))
      .then((lotes) => vigente && setCarga({ tipo: "listo", lotes }))
      .catch((e: unknown) => {
        if (!vigente) return;
        if (e instanceof ErrorDelTaller && /clave/i.test(e.message)) {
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

  function entrar(evento: FormEvent) {
    evento.preventDefault();
    const limpia = borrador.trim();
    if (!limpia) return;
    setAviso(null);
    setClave(limpia);
  }

  function ponerTurno(id: number, turno: Turno) {
    setTurnos((t) => ({ ...t, [id]: turno }));
  }

  /** Manda el aviso con una llave. Un reintento reusa la misma llave: el servidor no lo registra dos veces. */
  async function confirmar(lote: LoteVista, accion: Accion, llave: string) {
    if (clave === null) return;
    ponerTurno(lote.id, { fase: "enviando", accion, llave });
    try {
      await enviarAccion(lote.id, clave, accion, llave);
      ponerTurno(lote.id, { fase: "listo" });
      setRecargas((n) => n + 1);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : "No pudimos avisar. Vuelve a intentarlo.";
      ponerTurno(lote.id, { fase: "error", accion, llave, mensaje });
    }
  }

  function avisar(lote: LoteVista, accion: Accion) {
    ponerTurno(lote.id, { fase: "confirmando", accion });
  }

  function tocarAnularEn(lote: LoteVista) {
    const estado = tocarAnular({ fase: "listo" }, lote);
    if (estado.fase === "confirmando" && estado.accion) ponerTurno(lote.id, { fase: "confirmando", accion: estado.accion });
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
        acciones={<Boton variante="linea" tamano="sm" onClick={() => setClave(null)}>Salir del taller</Boton>}
      />
      {carga.tipo === "cargando" && <EstadoCargando />}
      {carga.tipo === "error" && <EstadoError onReintentar={() => setRecargas((n) => n + 1)} />}
      {carga.tipo === "listo" && carga.lotes.length === 0 && <EstadoVacio />}
      {carga.tipo === "listo" && carga.lotes.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2">
          {carga.lotes.map((lote) => {
            const turno = turnos[lote.id] ?? { fase: "listo" as const };
            const accion = accionDelBoton(lote);
            const pregunta = preguntaDelLote(lote, ahora);
            const enCurso = lote.punto.estado === "en-curso";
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

                {turno.fase === "listo" && accion && (
                  <Boton variante={accion.tipo === "termino" ? "ambar" : "principal"} tamano="md" onClick={() => avisar(lote, accion)}>
                    {accion.etiqueta}
                  </Boton>
                )}

                {(turno.fase === "confirmando" || turno.fase === "enviando" || turno.fase === "error") && (
                  <div role="alertdialog" aria-label="Confirmar el aviso" className="flex flex-col gap-4 rounded-[var(--radius-md)] border border-line bg-bg p-5">
                    <EncabezadoSeccion
                      titulo={
                        turno.accion.tipo === "anulado"
                          ? "¿Anular el último aviso?"
                          : turno.accion.tipo === "empezo"
                            ? `¿Empezó "${tituloDelAviso(lote, turno.accion) ?? "el siguiente paso"}"?`
                            : `¿Terminó "${tituloDelAviso(lote, turno.accion) ?? "el paso en curso"}"?`
                      }
                    />
                    {turno.accion.tipo === "anulado" && (
                      <p className="text-lg text-text-2">No se borra nada: queda un aviso nuevo que lo anula.</p>
                    )}
                    {turno.fase === "error" && <p role="alert" className="text-lg text-bad">{turno.mensaje}</p>}
                    <div className="flex flex-wrap gap-3">
                      <Boton
                        tamano="md"
                        disabled={turno.fase === "enviando"}
                        onClick={() => (turno.fase === "error" ? confirmar(lote, turno.accion, turno.llave) : confirmar(lote, turno.accion, nuevaLlave()))}
                      >
                        {turno.fase === "enviando" ? "Avisando…" : turno.fase === "error" ? "Reintentar" : "Sí, confirmar"}
                      </Boton>
                      <Boton variante="linea" tamano="md" disabled={turno.fase === "enviando"} onClick={() => ponerTurno(lote.id, { fase: "listo" })}>
                        Cancelar
                      </Boton>
                    </div>
                  </div>
                )}

                <ol className="flex flex-col gap-2" aria-label={`Pasos del lote de ${lote.pieza.nombre.toLowerCase()}`}>
                  {lote.pasos.map((paso, i) => {
                    const hecho = enCurso ? i < lote.punto.numero - 1 : i < lote.punto.numero;
                    const actual = enCurso && i === lote.punto.numero - 1;
                    return (
                      <li key={i} className={`flex items-center justify-between gap-3 text-lg ${hecho || actual ? "text-text" : "text-text-2"}`}>
                        <span>{paso.titulo ?? "Un paso que el taller prefiere guardar"}</span>
                        <Chip tono={hecho ? "ok" : actual ? "ambar" : "neutro"}>{hecho ? "Listo" : actual ? "En curso" : "Falta"}</Chip>
                      </li>
                    );
                  })}
                </ol>

                <div className="flex flex-wrap gap-8">
                  <Estadistica valor={lote.lugares.apartados} etiqueta={`personas esperan su pieza (de ${lote.lugares.paraApartar})`} />
                  {lote.cuentas && <Estadistica valor={lote.cuentas.apartadas} etiqueta="piezas apartadas en cuentas" />}
                </div>
                {lote.cuentas && <p className="text-lg text-text">{textoCuentas(lote.cuentas)}</p>}

                <div className="flex flex-wrap items-center gap-3 text-base text-text-2">
                  <span>{lote.ultimaNoticia ? `Última noticia: ${formatoFecha(lote.ultimaNoticia)}` : "Todavía no hay avisos."}</span>
                  <Boton variante="linea" tamano="sm" disabled={turno.fase !== "listo" || !lote.historial.some((e) => e.tipo !== "anulado" && !e.anulado)} onClick={() => tocarAnularEn(lote)}>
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
