import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Boton, Enlace } from "../../lib/ui/Button";
import { EstadoError } from "../../lib/ui/Estados";
import { EncabezadoVista } from "../../lib/ui/Shell";
import { EncabezadoSeccion, Estadistica, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { Taller } from "../../lib/ui/taller/Taller";
import {
  CLAVE_DEMO,
  CLAVE_PIEZA,
  decidirDemoGuardada,
  demoDesdeRespuesta,
  enlacesDemo,
  espacioParaPieza,
  leerDemo,
  type Demo,
  type RespuestaEspacio,
} from "./logica";

// P1 · Inicio: la portada que abre el jurado. Receta `landing-story`, hero el encuadre de C4 en claro y cálido.
// Cifras solo de IDEA.md §10, cada una con su fuente tal como está ahí.

type Estado = { tipo: "inicio" } | { tipo: "preparando" } | { tipo: "lista"; demo: Demo } | { tipo: "error" };

/** Una pieza de la demo sigue viva en el servidor. true: existe. false: ya no (404). null: no se pudo saber. */
async function existePieza(id: number): Promise<boolean | null> {
  try {
    const r = await fetch(`/api/piezas/${id}`, { cache: "no-store" });
    if (r.status === 200) return true;
    if (r.status === 404) return false;
    return null;
  } catch {
    return null;
  }
}

/** Crea la copia de la demo y la guarda en las dos llaves: la de La pieza y la propia de Inicio. */
async function crearDemo(): Promise<Demo> {
  const r = await fetch("/api/espacios", { method: "POST", cache: "no-store" });
  if (r.status !== 201) throw new Error("espacios");
  const d = demoDesdeRespuesta((await r.json()) as RespuestaEspacio);
  if (!d) throw new Error("demo incompleta");
  try {
    localStorage.setItem(CLAVE_PIEZA, espacioParaPieza(d));
    localStorage.setItem(CLAVE_DEMO, JSON.stringify(d));
  } catch {
    // Sin almacenamiento la demo sigue funcionando; solo no se recuerda al recargar.
  }
  return d;
}

/**
 * La demo de esta persona: la guardada si sigue viva, o una nueva. Los dos botones de la portada pasan por aquí,
 * así quien aparta y quien avisa ven el mismo lote. Si no se pudo saber si sigue viva, es un error: no se pisa.
 */
async function conseguirDemo(): Promise<Demo> {
  const guardada = leerDemo(localStorage.getItem(CLAVE_DEMO));
  const existe = guardada ? await existePieza(guardada.piezaId) : false;
  if (existe === null) throw new Error("no se sabe si la demo sigue viva");
  const demo = decidirDemoGuardada(guardada, existe);
  if (!demo) return crearDemo();
  localStorage.setItem(CLAVE_PIEZA, espacioParaPieza(demo));
  return demo;
}

function Demostracion({ demo }: { demo: Demo }) {
  const e = enlacesDemo(demo);
  const [copiada, setCopiada] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(demo.claveTaller);
      setCopiada(true);
    } catch {
      setCopiada(false);
    }
  };
  return (
    <Superficie className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <InsigniaDato>Datos ficticios para probar</InsigniaDato>
        <EncabezadoSeccion titulo="Tu demostración" />
        <p className="text-lg text-text-2">Dura 48 horas. Abre cada enlace en otro celular para ver el mismo lote desde los dos lados.</p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-base text-text-2">Clave del taller (escríbela en Mi taller)</p>
        <div className="flex flex-wrap items-center gap-3">
          <code className="rounded-[var(--radius-sm)] bg-bg px-3 py-2 font-body text-lg font-semibold text-text break-all">{demo.claveTaller}</code>
          <Boton variante="linea" tamano="sm" onClick={copiar}>Copiar clave</Boton>
          <span role="status" className="whitespace-nowrap text-base text-text-2">{copiada ? "Copiada" : ""}</span>
        </div>
      </div>

      <ul className="flex flex-col divide-y divide-line border-y border-line">
        <li className="py-4">
          <a href={e.taller} className="inline-flex min-h-[48px] items-center text-lg font-semibold text-accent underline-offset-4 hover:underline">Mi taller</a>
          <p className="text-base text-text-2">Aquí la maestra escribe la clave del taller y avisa cada paso.</p>
        </li>
        <li className="py-4">
          <a href={e.lote} className="inline-flex min-h-[48px] items-center text-lg font-semibold text-accent underline-offset-4 hover:underline">El lote</a>
          <p className="text-base text-text-2">Quién apartó y cuántos lugares quedan en el horno.</p>
        </li>
        <li className="py-4">
          <a href={e.miPieza} className="inline-flex min-h-[48px] items-center text-lg font-semibold text-accent underline-offset-4 hover:underline">Mi pieza de {demo.apodo}</a>
          <p className="text-base text-text-2">Lo que ve la clienta. Ábrelo en otro celular.</p>
        </li>
      </ul>
    </Superficie>
  );
}

const PASOS_COMO_FUNCIONA = [
  { titulo: "Aparta tu jarra", texto: "Eliges la pieza antes de que exista y pones tu apodo. Así la maestra sabe para quién la hace." },
  { titulo: "Entra a ver en qué va", texto: "Tu pieza tiene sus pasos: amasar, secar, quemar, pintar. Entras con tu clave cualquier día." },
  { titulo: "La maestra avanza con un toque", texto: "Cuando mete las jarras al horno, tu pieza cambia de paso en tu celular." },
];

const CIFRAS = [
  {
    valor: "18.9 %",
    etiqueta: "del PIB del sector cultural lo dieron las artesanías en 2025",
    fuente: "INEGI, Cuenta Satélite de la Cultura 2025",
    url: "https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/cultura/CSCM2025_RR.pdf",
  },
  {
    valor: "1,118,232",
    etiqueta: "personas artesanas",
    fuente: "Auditoría Superior de la Federación",
    url: "https://www.asf.gob.mx/Trans/Informes/IR2021c/Documentos/Auditorias/2021_0127_a.pdf",
  },
  {
    valor: "54.6 %",
    etiqueta: "de las personas artesanas en pobreza moderada o extrema (datos de 2018)",
    fuente: "Auditoría Superior de la Federación",
    url: "https://www.asf.gob.mx/Trans/Informes/IR2021c/Documentos/Auditorias/2021_0127_a.pdf",
  },
];

export default function Inicio() {
  const [estado, setEstado] = useState<Estado>({ tipo: "inicio" });
  const enCurso = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const pedidoPorClic = useRef(false);

  // Tras un clic, el panel (o el error) se lleva a la vista. Al recargar no se mueve nada.
  useEffect(() => {
    if (!pedidoPorClic.current) return;
    if (estado.tipo !== "lista" && estado.tipo !== "error") return;
    pedidoPorClic.current = false;
    const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;
    panelRef.current?.scrollIntoView({ block: "start", behavior: reducido ? "auto" : "smooth" });
  }, [estado]);

  // Al abrir, si la demo guardada sigue viva en el servidor se muestra sin crear otra copia.
  useEffect(() => {
    const guardada = leerDemo(localStorage.getItem(CLAVE_DEMO));
    if (!guardada) return;
    let vivo = true;
    void existePieza(guardada.piezaId).then((existe) => {
      const d = decidirDemoGuardada(guardada, existe === true);
      if (vivo && d) setEstado({ tipo: "lista", demo: d });
    });
    return () => {
      vivo = false;
    };
  }, []);

  const abrir = async (alTenerla: (demo: Demo) => void) => {
    if (enCurso.current) return;
    enCurso.current = true;
    pedidoPorClic.current = true;
    setEstado({ tipo: "preparando" });
    try {
      alTenerla(await conseguirDemo());
    } catch {
      setEstado({ tipo: "error" });
    } finally {
      enCurso.current = false;
    }
  };
  const demostrar = () => abrir((demo) => setEstado({ tipo: "lista", demo }));
  /** "Ver la jarra" abre la misma demo que "Soy la maestra". Con Ctrl o Cmd el enlace se comporta como siempre. */
  const verLaJarra = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    void abrir((demo) => {
      // Al volver con "atrás", la portada muestra la demo y no "Preparando".
      setEstado({ tipo: "lista", demo });
      window.location.assign(enlacesDemo(demo).pieza);
    });
  };

  return (
    <div className="flex flex-col gap-16">
      <section className="grid items-center gap-8 md:grid-cols-[minmax(0,6fr)_minmax(0,7fr)] md:gap-12">
        <div className="flex flex-col gap-6">
          <EncabezadoVista
            titulo={"Mira cómo nace tu\u00A0pieza."}
            apoyo="Aparta una jarra antes de que exista y mira en qué punto va."
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Enlace href="/pieza" onClick={verLaJarra} className="whitespace-nowrap">Ver la jarra</Enlace>
            <Boton
              variante="linea"
              onClick={demostrar}
              disabled={estado.tipo === "preparando"}
              className="whitespace-nowrap disabled:shadow-[inset_0_0_0_2px_var(--color-line)]"
            >
              {estado.tipo === "preparando" ? "Preparando la demostración…" : "Soy la maestra (demostración)"}
            </Boton>
          </div>
        </div>

        <figure className="flex flex-col gap-3">
          <div className="overflow-hidden rounded-[var(--radius-lg)] border border-line">
            <Taller
              fx={310}
              fy={140}
              ventana={288}
              etiqueta="Una jarra azul secando a la sombra en el taller de demostración Barro Vivo, paso 3 de 7"
            />
          </div>
          <figcaption className="text-base text-text-2">Ejemplo ficticio · Jarra azul, Taller Barro Vivo, paso 3 de 7: secando a la sombra.</figcaption>
        </figure>
      </section>

      {(estado.tipo === "error" || estado.tipo === "lista") && (
        <div ref={panelRef} className="scroll-mt-6 md:max-w-[640px]">
          {estado.tipo === "error" && <EstadoError onReintentar={demostrar} />}
          {estado.tipo === "lista" && (
            <section aria-label="Tu demostración">
              <Demostracion demo={estado.demo} />
            </section>
          )}
        </div>
      )}

      <section className="flex flex-col gap-8">
        <EncabezadoSeccion titulo="Cómo funciona" />
        <ol className="grid gap-8 md:grid-cols-3">
          {PASOS_COMO_FUNCIONA.map((p, i) => (
            <li key={p.titulo} className="flex flex-col gap-3 border-t border-line pt-6">
              <span className="font-display text-xl leading-none text-accent tabular-nums">{i + 1}</span>
              <h3 className="text-xl font-semibold text-text">{p.titulo}</h3>
              <p className="text-lg text-text-2">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-8">
        <EncabezadoSeccion titulo="Por qué importa" />
        <div className="grid gap-8 md:grid-cols-3">
          {CIFRAS.map((c) => (
            <div key={c.valor} className="flex flex-col gap-3 border-t border-line pt-6">
              <Estadistica valor={c.valor} etiqueta={c.etiqueta} />
              <p className="text-base text-text-2">
                Fuente:{" "}
                <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-accent underline-offset-4 hover:underline">
                  {c.fuente}
                </a>
              </p>
            </div>
          ))}
        </div>
        <p className="text-base text-text-2">
          La cifra de pobreza es de 2018. La auditoría advierte que algunas etiquetas de pobreza no coinciden entre sí.
        </p>
      </section>

      <footer className="flex flex-col gap-4 border-t border-line pt-8 md:flex-row md:items-center md:justify-between">
        <p className="text-base text-text-2">Los talleres y las personas de esta demostración son ficticios.</p>
        <Enlace href="/pieza" onClick={verLaJarra} variante="principal" tamano="sm">Ver la jarra</Enlace>
      </footer>
    </div>
  );
}
