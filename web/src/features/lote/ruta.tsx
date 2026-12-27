import { useEffect, useMemo, useRef, useState } from "react";
import { Enlace } from "../../lib/ui/Button";
import { EstadoCargando, EstadoError } from "../../lib/ui/Estados";
import { Chip, Estadistica, EncabezadoSeccion, InsigniaDato, Leyenda, Superficie } from "../../lib/ui/Piezas";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import {
  accionDeRespuesta,
  cabecerasDeSondeo,
  CLAVE_ESPACIO_PIEZA,
  CLAVE_ULTIMO_LOTE,
  elegirLote,
  colorDeApartada,
  debeConsultar,
  esIdValido,
  esLoteVista,
  leerSinFallar,
  etiquetaTrasLeer,
  INTERVALO_MS,
  lugarRecien,
  lugaresDelHorno,
  recienVigente,
  recordadoTras404,
  textoDeLugares,
  textoDelPaso,
  ultimosApodos,
  type Cifras,
  type Lugar,
  type LoteVista,
} from "./logica.js";

type Lote = LoteVista;

type Estado = { tipo: "cargando" } | { tipo: "listo"; lote: Lote; sinConexion?: boolean } | { tipo: "error" } | { tipo: "no-existe" };

// Jarra en 11 x 15 pixeles: "#" contorno (madera clara, se lee sobre el fondo oscuro), "o" cuerpo con el color
// de la pieza, "h" brillo, "." vacío. Se dibuja a escala 2 dentro del horno: cada pixel de la jarra son 2 unidades.
const JARRA = [
  "...#####...",
  "....#o#....",
  "....#o#....",
  "...#ooo#...",
  "..#ooooo#..",
  "..#hoooo##.",
  "..#hoooo#.#",
  "..#ooooo#.#",
  "..#ooooo#.#",
  "..#ooooo##.",
  "..#ooooo#..",
  "...#ooo#...",
  "....#o#....",
  "...#ooo#...",
  "...#####...",
];

/** Una jarra en pixeles, con su esquina superior izquierda en (x, y) de la vista del horno. */
function Jarra({ x, y, colorCuerpo }: { x: number; y: number; colorCuerpo: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(2)`}>
      {JARRA.flatMap((fila, r) =>
        [...fila].map((c, k) => {
          if (c === ".") return null;
          const relleno = c === "#" ? "var(--color-wood)" : c === "h" ? "var(--color-surface)" : colorCuerpo;
          return <rect key={`${r}-${k}`} x={k} y={r} width="1" height="1" style={{ fill: relleno }} />;
        }),
      )}
    </g>
  );
}

/** El horno: arco de ladrillo, cuarenta nichos de 10 x 4 con su repisa y la jarra que está en cada uno. */
function Horno({ lugares, colorPieza, recien }: { lugares: Lugar[]; colorPieza: string; recien: number | null }) {
  const cuenta = (l: Lugar) => lugares.filter((x) => x === l).length;
  const descripcion = `Horno con ${lugares.length} lugares: ${cuenta("apartado")} apartados, ${cuenta("guardado")} guardados y ${cuenta("libre")} libres.`;
  return (
    <svg
      viewBox="16 0 288 168"
      role="img"
      aria-label={descripcion}
      className="mx-auto block h-auto w-64 xl:w-128"
      shapeRendering="crispEdges"
    >
      <rect x="0" y="0" width="320" height="168" style={{ fill: "var(--color-ladrillo, var(--color-clay))" }} />
      {Array.from({ length: 11 }, (_, r) => (
        <g key={`junta-${r}`}>
          <rect x="0" y={r * 16} width="320" height="1" style={{ fill: "var(--color-ladrillo-junta, var(--color-text-2))" }} />
          {Array.from({ length: 10 }, (_, k) => (
            <rect key={k} x={(r % 2) * 16 + k * 32} y={r * 16} width="1" height="16" style={{ fill: "var(--color-ladrillo-junta, var(--color-text-2))" }} />
          ))}
        </g>
      ))}
      <path d="M28 164 V40 A132 40 0 0 1 292 40 V164 Z" style={{ fill: "var(--color-dark)" }} />
      {lugares.map((lugar, i) => {
        const c = i % 10;
        const r = Math.floor(i / 10);
        const cx = 43 + c * 26;
        const y = 28 + r * 33;
        return (
          <g key={i} data-lugar={lugar} aria-hidden="true">
            <rect x={cx - 12} y={y + 30} width="24" height="2" style={{ fill: recien === i ? "var(--color-amber)" : "var(--color-wood)" }} />
            {lugar === "apartado" && <Jarra x={cx - 11} y={y} colorCuerpo={colorPieza} />}
            {lugar === "guardado" && <Jarra x={cx - 11} y={y} colorCuerpo="var(--color-clay)" />}
          </g>
        );
      })}
    </svg>
  );
}

function leerGuardado(): string | null {
  try {
    return window.sessionStorage.getItem(CLAVE_ULTIMO_LOTE);
  } catch {
    return null;
  }
}

/** La demo de este navegador (la escriben La pieza y la portada): su lote sirve si la barra no trae id. */
function leerDemo(): string | null {
  return leerSinFallar(() => window.localStorage.getItem(CLAVE_ESPACIO_PIEZA));
}

function guardar(valor: string | null) {
  try {
    if (valor === null) window.sessionStorage.removeItem(CLAVE_ULTIMO_LOTE);
    else window.sessionStorage.setItem(CLAVE_ULTIMO_LOTE, valor);
  } catch {
    // Sin sessionStorage (navegador privado): la pantalla funciona igual, solo no recuerda el lote.
  }
}

/** Consulta el lote cada tres segundos, solo con la pestaña visible; con ETag, lo que no cambió no vuelve a bajar. */
function useLote(id: number | null): Estado {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  const etiqueta = useRef<string | null>(null);

  useEffect(() => {
    if (id === null) return;
    let vivo = true;
    let detenido = false;
    let reloj = 0;
    const consultar = async () => {
      if (detenido || !debeConsultar(document.visibilityState === "visible")) return;
      try {
        const r = await fetch(`/api/lotes/${id}`, { headers: cabecerasDeSondeo(etiqueta.current) });
        const accion = accionDeRespuesta(r.status);
        if (!vivo) return;
        if (accion === "ignorar") {
          // 304: la API responde, así que ya no hay aviso de sin conexión.
          setEstado((previo) => (previo.tipo === "listo" && previo.sinConexion ? { ...previo, sinConexion: false } : previo));
          return;
        }
        if (accion === "no-existe") {
          // Solo se olvida el lote recordado si el que falló era ese.
          guardar(recordadoTras404(id, leerGuardado()));
          etiqueta.current = null;
          detenido = true;
          window.clearInterval(reloj);
          setEstado({ tipo: "no-existe" });
          return;
        }
        if (accion === "fallar") throw new Error("respuesta");
        const cuerpo: unknown = await r.json();
        const valido = esLoteVista(cuerpo);
        // La etiqueta se guarda solo con un cuerpo completo: si no, la siguiente consulta trae 200.
        etiqueta.current = etiquetaTrasLeer(r.headers.get("ETag"), valido);
        if (!valido) throw new Error("cuerpo");
        if (vivo) setEstado({ tipo: "listo", lote: cuerpo as Lote });
      } catch {
        etiqueta.current = null;
        if (vivo) setEstado((previo) => (previo.tipo === "listo" ? { ...previo, sinConexion: true } : { tipo: "error" }));
      }
    };
    void consultar();
    reloj = window.setInterval(consultar, INTERVALO_MS);
    const alVolver = () => void consultar();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      window.clearInterval(reloj);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [id]);

  return estado;
}

export default function ElLote() {
  // La barra navega a /lote sin id: el lote sale del último abierto en la pestaña o de la demo de este navegador.
  const id = useMemo(() => elegirLote(window.location.pathname, leerGuardado(), leerDemo())?.id ?? null, []);
  const estado = useLote(id);
  const [recien, setRecien] = useState<number | null>(null);
  const apartadosAhora = estado.tipo === "listo" ? estado.lote.lugares.apartados : undefined;
  const previos = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (id === null || !esIdValido(id)) return;
    guardar(String(id));
    if (window.location.pathname !== `/lote/${id}`) window.history.replaceState(null, "", `/lote/${id}${window.location.search}`);
  }, [id]);

  // La jarra recién apartada se marca un momento con el estante ámbar (estático: no hay animación que respetar).
  // Si se cancela un apartado, el resaltado se quita; el temporizador siempre lo quita al vencer.
  useEffect(() => {
    if (apartadosAhora === undefined) return;
    const antes = previos.current;
    previos.current = apartadosAhora;
    const idx = lugarRecien(antes, apartadosAhora);
    if (idx !== null) setRecien(idx);
    else if (antes !== undefined && apartadosAhora < antes) setRecien(null);
  }, [apartadosAhora]);

  useEffect(() => {
    if (recien === null) return;
    const fin = window.setTimeout(() => setRecien(null), 4000);
    return () => window.clearTimeout(fin);
  }, [recien]);

  if (id === null)
    return (
      <Superficie className="flex flex-col items-start gap-3">
        <EncabezadoSeccion titulo="Todavía no hay un lote que mostrar" />
        <p className="text-lg text-text-2">Aparta una pieza para ver su horno.</p>
        <Enlace href="/pieza" variante="linea" tamano="sm">Ir a La pieza</Enlace>
      </Superficie>
    );
  if (estado.tipo === "cargando") return <EstadoCargando />;
  if (estado.tipo === "error") return <EstadoError onReintentar={() => window.location.reload()} />;
  if (estado.tipo === "no-existe")
    return (
      <Superficie className="flex flex-col items-start gap-3">
        <EncabezadoSeccion titulo="Ese lote no existe" />
        <p className="text-lg text-text-2">Vuelve a la pieza y elige el lote abierto.</p>
      </Superficie>
    );

  const { lote } = estado;
  const c = lote.lugares;
  const lugares = lugaresDelHorno(c);
  const colorPieza = colorDeApartada(lote.pieza.color);
  const { lista, restantes } = ultimosApodos(lote.ocupados.map((o) => o.apodo));
  const marcado = recienVigente(recien, lugares);
  const textoPaso = lote.punto ? textoDelPaso(lote.punto) : null;

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoVista
        titulo="El lote de esta quema"
        apoyo={`${c.total} lugares en el horno. Se llenan en vivo.`}
        acciones={
          textoPaso || lote.taller.ficticio ? (
            <>
              {textoPaso && <p aria-live="polite" className="text-base font-semibold text-text">{textoPaso}</p>}
              {lote.taller.ficticio && <InsigniaDato>Ejemplo ficticio</InsigniaDato>}
            </>
          ) : undefined
        }
      />
      <DisenoVista receta="flujo">
        <Superficie>
          <Horno lugares={lugares} colorPieza={colorPieza} recien={marcado} />
        </Superficie>
        <Superficie className="flex flex-col gap-4">
          <Leyenda
            items={[
              { muestra: lote.pieza.color === "azul" ? "bg-[var(--color-esmalte-azul,var(--color-accent))] border-[var(--color-esmalte-azul,var(--color-accent))]" : "bg-accent border-accent", texto: `Apartados (${c.apartados})` },
              { muestra: "bg-clay border-clay", texto: `Guardados (${c.guardados})` },
              { muestra: "bg-dark border-wood", texto: `Libres (${c.disponibles})` },
            ]}
          />
          <div className="grid grid-cols-2 gap-4">
            <Estadistica valor={c.apartados} etiqueta={c.apartados === 1 ? "pieza apartada" : "piezas apartadas"} />
            <Estadistica valor={c.disponibles} etiqueta={c.disponibles === 1 ? "lugar libre" : "lugares libres"} />
          </div>
          {lista.length > 0 && (
            <p className="break-words text-base text-text-2">
              Apartaron:{" "}
              {lista.map((n, i) => (
                <span key={i}>
                  <bdi>{n}</bdi>
                  {i < lista.length - 1 ? ", " : ""}
                </span>
              ))}
              {restantes > 0 && ` y ${restantes} más`}
            </p>
          )}
          {estado.sinConexion && <Chip tono="warn">Sin conexión: mostramos lo último que llegó</Chip>}
        </Superficie>
      </DisenoVista>
      <p className="sr-only" aria-live="polite">{textoDeLugares(c)}</p>
    </div>
  );
}
