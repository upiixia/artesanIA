import { useEffect, useRef, useState, type FormEvent } from "react";
import { Boton } from "../../lib/ui/Button";
import { EstadoCargando, EstadoError, EstadoVacio } from "../../lib/ui/Estados";
import { Chip, EncabezadoSeccion, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import { Taller } from "../../lib/ui/taller/Taller";
import { Visor3D } from "../../lib/visor3d/Visor3D";
import { EspacioApi, PiezaApi, nuevaLlave, pedirApi } from "./api";
import { apartar, CLAVE_ESPACIO, leerEspacioGuardado, pasosParaMostrar, textoBoton } from "./logica";

type Datos = { pieza: PiezaApi; loteId: number | null };
type Estado = { tipo: "cargando" } | { tipo: "listo"; datos: Datos } | { tipo: "error" } | { tipo: "sin-pieza" };

const sinCuerpo = { cuerpo: undefined, cabeceras: {} };

/**
 * La copia de la demo de esta persona. Se reutiliza la guardada en localStorage (recargar o volver no pierde lo apartado);
 * si ya no existe (404), se crea una nueva y se guarda.
 */
async function cargarPieza(): Promise<Datos | null> {
  const guardado = leerEspacioGuardado(localStorage.getItem(CLAVE_ESPACIO));
  if (guardado) {
    const r = await pedirApi(`/api/piezas/${guardado.piezaId}`, { metodo: "GET", ...sinCuerpo });
    if (r.status === 200) {
      const pieza = r.cuerpo as PiezaApi;
      return { pieza, loteId: pieza.lote?.id ?? null };
    }
  }
  const espacio = await pedirApi("/api/espacios", { metodo: "POST", ...sinCuerpo });
  if (espacio.status >= 300) throw new Error("espacio");
  const copia = espacio.cuerpo as EspacioApi;
  const piezaId = copia.piezas[0]?.id;
  if (!piezaId) return null;
  const respuesta = await pedirApi(`/api/piezas/${piezaId}`, { metodo: "GET", ...sinCuerpo });
  if (respuesta.status >= 300) throw new Error("pieza");
  const pieza = respuesta.cuerpo as PiezaApi;
  const lote = copia.lotes.find((l) => l.piezaId === piezaId);
  if (lote) localStorage.setItem(CLAVE_ESPACIO, JSON.stringify({ piezaId, loteId: lote.id }));
  return { pieza, loteId: lote?.id ?? null };
}

/** Texto en la barra y lugar en ella. Su dirección es /pieza. */
export const titulo = "La pieza";
export const orden = 1;

/** P2 · La pieza: la jarra, precio, medida, lugares libres, cómo se hace y el botón de apartar. */
export default function LaPieza() {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  const [apodo, setApodo] = useState("");
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // Un toque en curso bloquea los demás; la llave es la misma si el toque se reintenta tras una caída de red.
  const enCurso = useRef(false);
  const llave = useRef<string | null>(null);

  const cargar = () => {
    setEstado({ tipo: "cargando" });
    cargarPieza()
      .then((datos) => setEstado(datos ? { tipo: "listo", datos } : { tipo: "sin-pieza" }))
      .catch(() => setEstado({ tipo: "error" }));
  };

  useEffect(cargar, []);

  if (estado.tipo === "cargando") return <EstadoCargando />;
  if (estado.tipo === "error") return <EstadoError onReintentar={cargar} />;
  if (estado.tipo === "sin-pieza") return <EstadoVacio />;

  const { pieza, loteId } = estado.datos;
  const lote = pieza.lote;
  const disponibles = lote?.lugares.disponibles ?? 0;
  const boton = lote ? textoBoton({ disponibles }, true) : "Avísame";
  const puedeApartar = loteId !== null && boton === "Apartar";
  const pasos = pasosParaMostrar(pieza.proceso?.pasos ?? []);

  async function alApartar(e: FormEvent) {
    e.preventDefault();
    if (enCurso.current || loteId === null) return;
    enCurso.current = true;
    setEnviando(true);
    setMensaje(null);
    llave.current ??= nuevaLlave();
    try {
      const r = await apartar({ loteId, apodo, llave: llave.current, pedir: pedirApi });
      llave.current = null;
      if (r.ok) {
        window.location.assign(r.destino);
        return;
      }
      setMensaje(r.mensaje);
    } catch {
      setMensaje("No se envió. Vuelve a tocar Apartar.");
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  }

  return (
    <DisenoVista receta="flujo">
      {pieza.glb ? (
        <Visor3D
          src={pieza.glb}
          descripcion={`${pieza.nombre}, ${pieza.alturaCm} cm`}
          origen="modelo"
          pixeles={<Taller fx={280} fy={135} ventana={300} ratio={1} etiqueta={`${pieza.nombre} en su repisa, secando a la sombra`} />}
        />
      ) : (
        // Mientras no llega el modelo (ART-027), la jarra en pixeles ocupa su lugar sin dejar hueco.
        <Taller fx={280} fy={135} ventana={300} ratio={1} className="self-start rounded-[var(--radius-lg)]" etiqueta={`${pieza.nombre} en su repisa, secando a la sombra`} />
      )}
      <Superficie className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          {pieza.taller.ficticio && <InsigniaDato>Ejemplo ficticio</InsigniaDato>}
          <EncabezadoVista titulo={pieza.nombre} apoyo={`Hecha a mano en ${pieza.taller.nombre}.`} />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <span className="flex flex-col">
            <span className="font-display text-[28px] leading-none tabular-nums md:text-[40px]">{`${pieza.precio.toLocaleString("es-MX")} pesos`}</span>{/* design-lint: ok, 28 px es paso de la escala y 40 px en md */}
            <span className="text-base text-text-2">Precio</span>
          </span>
          <span className="flex flex-col">
            <span className="font-display text-[28px] leading-none tabular-nums md:text-[40px]">{`${pieza.alturaCm} cm`}</span>{/* design-lint: ok, 28 px es paso de la escala y 40 px en md */}
            <span className="text-base text-text-2">Alto</span>
          </span>
        </div>
        {lote && (
          <p className="text-lg text-text">{`Quedan ${disponibles} ${disponibles === 1 ? "lugar" : "lugares"} en el lote`}</p>
        )}

        {puedeApartar ? (
          <form onSubmit={alApartar} className="flex flex-col gap-3" noValidate>
            <label htmlFor="apodo" className="text-base text-text">
              Tu apodo, sin datos personales
            </label>
            <input
              id="apodo"
              name="apodo"
              type="text"
              autoComplete="nickname"
              maxLength={60}
              value={apodo}
              aria-describedby={mensaje ? "apodo-error" : undefined}
              onChange={(e) => {
                setApodo(e.target.value);
                llave.current = null;
              }}
              className="min-h-[52px] rounded-[var(--radius-md)] border-2 border-text-2 bg-surface px-4 text-lg text-text"
            />
            {mensaje && (
              <p id="apodo-error" role="alert" className="text-base text-bad">
                {mensaje}
              </p>
            )}
            <Boton type="submit" tamano="md" disabled={enviando}>
              {enviando ? "Apartando…" : boton}
            </Boton>
          </form>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-lg text-text-2">Ya no hay lugares libres en este lote.</p>
            <Boton type="button" variante="linea" tamano="md" disabled>
              Avísame
            </Boton>
          </div>
        )}
      </Superficie>

      {pasos.length > 0 && (
        <Superficie className="flex flex-col gap-4 md:col-span-2">
          <EncabezadoSeccion titulo="Cómo se hace" />
          <ol className="grid gap-3 md:grid-cols-2">
            {pasos.map((p) => (
              <li key={p.numero} className="flex gap-3 rounded-[var(--radius-sm)] p-3 text-lg text-text">
                <span className="font-semibold tabular-nums">{p.numero}</span>
                <span className="flex flex-col gap-1">
                  <span>{p.titulo}</span>
                  {p.cita && <span className="text-base text-text-2">{`“${p.cita}”`}</span>}
                </span>
              </li>
            ))}
          </ol>
        </Superficie>
      )}
    </DisenoVista>
  );
}
