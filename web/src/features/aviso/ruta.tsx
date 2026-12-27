import { useEffect, useState, type FormEvent } from "react";
import { Boton, Enlace } from "../../lib/ui/Button";
import { Chip, EncabezadoSeccion, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { DisenoVista, EncabezadoVista } from "../../lib/ui/Shell";
import { AvisarPaso } from "./AvisarPaso";

// El aviso vive dentro de Mi taller. Esta ruta es para verlo solo: /aviso?lote=<id>.
// La clave del taller se escribe aquí y vive solo en la memoria de la pestaña; nunca va en la dirección.
export const enBarra = false;
export const titulo = "Avisar";

type Lote = {
  pieza: { nombre: string };
  taller: { nombre: string; ficticio: boolean };
  punto: { estado: string; numero: number; total: number; titulo: string | null };
};
type Carga = { tipo: "cargando" } | { tipo: "listo"; lote: Lote } | { tipo: "error"; mensaje: string; otraClave: boolean };

function dondeVa({ estado, numero, total, titulo }: Lote["punto"]): string {
  if (estado === "lista") return "La pieza ya está lista";
  if (estado === "en-curso") return `Paso ${numero} de ${total}: ${titulo ?? "sin nombre"}`;
  return numero === 0 ? "Todavía no empieza" : `Terminó el paso ${numero} de ${total}`;
}

export default function Avisar() {
  const [loteId] = useState(() => Number(new URLSearchParams(window.location.search).get("lote")));
  const [borrador, setBorrador] = useState("");
  const [clave, setClave] = useState<string | null>(null);
  const [carga, setCarga] = useState<Carga>({ tipo: "cargando" });
  const [recargas, setRecargas] = useState(0);
  const hayLote = Number.isSafeInteger(loteId) && loteId > 0;

  useEffect(() => {
    if (clave === null) return;
    let vigente = true;
    void (async () => {
      const r = await fetch(`/api/lotes/${loteId}`, { headers: { "x-clave-maestro": clave }, cache: "no-store" }).catch(() => null);
      const cuerpo = await r?.json().catch(() => null);
      if (!vigente) return;
      setCarga(
        r?.ok && cuerpo
          ? { tipo: "listo", lote: cuerpo as Lote }
          : {
              tipo: "error",
              mensaje: cuerpo?.error?.mensaje ?? "No pudimos conectar con el taller. Revisa tu internet.",
              // Con la clave mal, reintentar daría lo mismo.
              otraClave: r?.status === 403,
            },
      );
    })();
    return () => {
      vigente = false;
    };
  }, [clave, loteId, recargas]);

  function entrar(evento: FormEvent) {
    evento.preventDefault();
    setCarga({ tipo: "cargando" });
    setClave(borrador.trim());
  }

  function salir() {
    setClave(null);
    setBorrador("");
  }

  return (
    <DisenoVista receta="lista">
      <EncabezadoVista
        titulo="Avisar un paso"
        apoyo="Dilo como lo contarías. La app pregunta y tú confirmas."
      />
      {!hayLote ? (
        <Superficie className="flex max-w-[560px] flex-col items-start gap-4">
          <p className="text-lg text-text">Falta decir de qué lote. Entra desde Mi taller.</p>
          <Enlace href="/taller" variante="linea" tamano="sm">Ir a Mi taller</Enlace>
        </Superficie>
      ) : clave === null ? (
        <Superficie className="max-w-[560px]">
          <form onSubmit={entrar} className="flex flex-col gap-4">
            <label className="flex flex-col gap-2 text-lg text-text">
              Clave del taller
              <input
                type="password"
                autoComplete="off"
                value={borrador}
                onChange={(e) => setBorrador(e.target.value)}
                className="min-h-[52px] rounded-[var(--radius-md)] border border-text-2 bg-bg px-4 text-lg text-text"
              />
            </label>
            <Boton type="submit" disabled={!borrador.trim()}>Entrar</Boton>
          </form>
        </Superficie>
      ) : carga.tipo === "cargando" ? (
        <Superficie className="max-w-[560px]">
          <p role="status" className="text-lg text-text-2">Cargando el lote…</p>
        </Superficie>
      ) : carga.tipo === "error" ? (
        <Superficie className="flex max-w-[560px] flex-col items-start gap-4">
          <p role="alert" className="text-lg text-bad">{carga.mensaje}</p>
          <div className="flex flex-wrap gap-3">
            {!carga.otraClave && <Boton tamano="sm" onClick={() => setRecargas((n) => n + 1)}>Reintentar</Boton>}
            <Boton variante={carga.otraClave ? "principal" : "linea"} tamano="sm" onClick={salir}>Escribir otra clave</Boton>
          </div>
        </Superficie>
      ) : (
        <DisenoVista receta="flujo">
          <AvisarPaso loteId={loteId} claveMaestro={clave} alConfirmar={() => setRecargas((n) => n + 1)} />
          <aside className="flex flex-col gap-4">
            {carga.lote.taller.ficticio && <InsigniaDato>Ejemplo ficticio</InsigniaDato>}
            <EncabezadoSeccion titulo={`Lote de ${carga.lote.pieza.nombre.toLowerCase()}`} />
            <p className="text-lg text-text-2">{carga.lote.taller.nombre}</p>
            <Chip tono={carga.lote.punto.estado === "en-curso" ? "ambar" : "neutro"}>{dondeVa(carga.lote.punto)}</Chip>
            <Boton variante="linea" tamano="sm" className="self-start" onClick={salir}>Salir del taller</Boton>
          </aside>
        </DisenoVista>
      )}
    </DisenoVista>
  );
}
