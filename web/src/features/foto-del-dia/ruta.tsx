import { useEffect, useState, type FormEvent } from "react";
import type { Componente } from "../../lib/motor/dibujar";
import { Escena } from "../../lib/motor/Escena";
import { crearPieza } from "../../lib/motor/pieza";
import { Boton } from "../../lib/ui/Button";
import { EstadoCargando, EstadoError } from "../../lib/ui/Estados";
import { EncabezadoSeccion, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { EncabezadoVista } from "../../lib/ui/Shell";
import { FotoDelPaso } from "./FotoDelPaso";
import { ultimaDelPaso, type FotoDeAviso } from "./logica";
import { SubirFoto } from "./SubirFoto";
import { loteDeLaDireccion, pasoActual, type Lote } from "./vista";

export const titulo = "Foto del día";
export const enBarra = false;

// La biblioteca base son dibujos del repo (los mismos que siembra la API).
const BIBLIOTECA = import.meta.glob<Componente>("../../../../biblioteca/{fondos,personas,herramientas,efectos}/*.json", { eager: true, import: "default" });
const COMPONENTES: ReadonlyMap<string, Componente> = new Map(Object.values(BIBLIOTECA).map((c) => [c.slug, c]));

// Una jarra sencilla para la escena: el ancho de cada fila, de la boca al pie.
const ANCHOS = [10, 8, 8, 8, 10, 14, 18, 20, 22, 22, 22, 22, 20, 18, 16, 14, 14, 16];
const PIXELES = new Uint8ClampedArray(22 * ANCHOS.length * 4);
ANCHOS.forEach((ancho, y) => {
  for (let x = (22 - ancho) / 2; x < (22 + ancho) / 2; x++) PIXELES.set([36, 70, 200, 255], (y * 22 + x) * 4);
});
const PIEZA = crearPieza({ width: 22, height: ANCHOS.length, data: PIXELES });

type Datos = { lote: Lote; fotos: FotoDeAviso[] };

/** /foto-del-dia/<número del lote>: lo que ve quien apartó y, con la clave, donde la maestra sube la foto. */
export default function RutaFotoDelDia() {
  const [loteId] = useState(() => loteDeLaDireccion(window.location.pathname));
  const [clave, setClave] = useState<string | undefined>();
  const [borrador, setBorrador] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [fallo, setFallo] = useState(false);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    if (loteId === null) return;
    let vivo = true;
    setFallo(false);
    const pedir = async <T,>(url: string): Promise<T> => {
      const r = await fetch(url, clave ? { headers: { "x-clave-maestro": clave }, cache: "no-store" } : {});
      if (!r.ok) throw r.status;
      return (await r.json()) as T;
    };
    Promise.all([pedir<Lote>(`/api/lotes/${loteId}`), pedir<{ fotos: FotoDeAviso[] }>(`/api/lotes/${loteId}/fotos`)]).then(
      ([lote, { fotos }]) => vivo && setDatos({ lote, fotos }),
      (estado: unknown) => {
        if (!vivo) return;
        if (estado === 403) {
          setAviso("Esa clave no es la de este taller.");
          setClave(undefined);
        } else setFallo(true);
      },
    );
    return () => { vivo = false; };
  }, [loteId, clave, vuelta]);

  if (loteId === null)
    return <EncabezadoVista titulo="Foto del día" apoyo="Falta decir de qué lote. Abre esta página desde Mi pieza o Mi taller." />;
  if (fallo) return <EstadoError onReintentar={() => setVuelta((v) => v + 1)} />;
  if (!datos) return <EstadoCargando />;

  const { lote, fotos } = datos;
  const actual = pasoActual(lote);
  const foto = ultimaDelPaso(fotos, actual.pasoId);
  const nombre = actual.paso?.titulo ?? undefined;
  const reservado = actual.paso?.reservado === true;
  const entrar = (e: FormEvent) => {
    e.preventDefault();
    setAviso(null);
    if (borrador.trim()) setClave(borrador.trim());
    setBorrador("");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Cabecera de un renglón: la foto y su fecha tienen que verse al entrar. */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="font-display text-xl text-text">{lote.pieza.nombre}</h1>
        <p className="text-lg text-text-2">{actual.texto}</p>
        {lote.taller.ficticio && <InsigniaDato>Ejemplo ficticio</InsigniaDato>}
      </header>
      {/* Para el cliente la foto se queda con todo el ancho; la maestra la ve a un lado de su botón. */}
      <div className={clave === undefined ? "flex flex-col gap-8" : "grid gap-8 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] [&>*]:min-w-0"}>
        <div>
          {actual.paso?.escena ? (
            <FotoDelPaso
              dibujo={<Escena escena={actual.paso.escena} componentes={COMPONENTES} pieza={PIEZA} texto={actual.texto} />}
              foto={foto}
              paso={nombre}
              clave={clave}
            />
          ) : (
            <p className="text-lg text-text-2">{actual.paso ? "Hay un paso que el taller prefiere guardar." : "Cuando el taller avise el primer paso, aquí se ve."}</p>
          )}
        </div>
        <Superficie className={`flex flex-col gap-4 self-start ${clave === undefined ? "w-full max-w-[520px]" : ""}`}>
          <EncabezadoSeccion titulo="Foto de este paso" />
          {clave === undefined ? (
            <form onSubmit={entrar} className="flex flex-col gap-4">
              <label className="flex flex-col gap-2 text-lg text-text">
                Clave del taller
                <input type="password" required autoComplete="off" value={borrador} onChange={(e) => setBorrador(e.target.value)}
                  className="min-h-[52px] rounded-[var(--radius-md)] border border-text-2 bg-bg px-4 text-lg text-text" />
              </label>
              {aviso && <p role="alert" className="text-lg text-bad">{aviso}</p>}
              <Boton type="submit" variante="linea">Entrar como maestra</Boton>
            </form>
          ) : actual.eventoId === null ? (
            <p className="text-lg text-text-2">Primero avisa en Mi taller que empezó un paso. Después le pones su foto.</p>
          ) : (
            <SubirFoto
              loteId={lote.id}
              eventoId={actual.eventoId}
              clave={clave}
              actual={fotos.find((f) => f.eventoId === actual.eventoId) ?? null}
              paso={nombre}
              reservado={reservado}
              onGuardada={() => setVuelta((v) => v + 1)}
            />
          )}
        </Superficie>
      </div>
    </div>
  );
}
