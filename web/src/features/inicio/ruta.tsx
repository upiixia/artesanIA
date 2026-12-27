import { useEffect, useRef, useState } from "react";
import { Boton } from "../../lib/ui/Button";
import { EstadoError } from "../../lib/ui/Estados";
import { EncabezadoSeccion, Estadistica, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { Taller } from "../../lib/ui/taller/Taller";
import {
  CLAVE_DEMO,
  CLAVE_PIEZA,
  copiaAjena,
  decidirAsegurar,
  demoDesdeRespuesta,
  enlacesDemo,
  espacioParaPieza,
  leerDemo,
  type Demo,
  type RespuestaEspacio,
} from "./logica";

// P1 · Inicio: la portada que abre el jurado. Receta `landing-story`, hero el encuadre de C4 en claro y cálido.
// Cifras solo de IDEA.md §10, cada una con su fuente tal como está ahí.

/** Qué botón se pulsó: "jarra" (Ver la jarra) o "maestra" (Soy la maestra). Los dos usan la misma demo. */
type Accion = "jarra" | "maestra";
type Estado =
  | { tipo: "inicio" }
  | { tipo: "preparando"; para: Accion }
  | { tipo: "lista"; demo: Demo; aviso: boolean }
  | { tipo: "error"; para: Accion };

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

/**
 * Asegura la demo: la guardada si sigue viva; si no, crea una. Un 5xx o un fallo de red lanza error
 * sin crear copia ni pisar lo guardado. `aviso` avisa que La pieza tenía otra copia (sin clave de taller).
 */
async function asegurarDemo(): Promise<{ demo: Demo; aviso: boolean }> {
  const guardada = leerDemo(localStorage.getItem(CLAVE_DEMO));
  const existe = guardada ? await existePieza(guardada.piezaId) : null;
  const decision = decidirAsegurar(guardada, existe);
  if (decision.tipo === "reusar") return { demo: decision.demo, aviso: false };
  if (decision.tipo === "fallar") throw new Error("sin comprobar la demo guardada");
  const aviso = copiaAjena(guardada, safeGet(CLAVE_PIEZA));
  return { demo: await crearDemo(), aviso };
}

function safeGet(clave: string): string | null {
  try {
    return localStorage.getItem(clave);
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

function Demostracion({ demo, aviso }: { demo: Demo; aviso: boolean }) {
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
        {aviso && (
          <p role="status" className="text-lg font-semibold text-text">
            Esta demostración es nueva: lo que apartaste antes quedó en otra copia.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-base text-text-2">Clave del taller (escríbela en Mi taller)</p>
        <div className="flex flex-wrap items-center gap-3">
          <code className="rounded-[var(--radius-sm)] bg-bg px-3 py-2 font-body text-lg font-semibold text-text break-all">{demo.claveTaller}</code>
          <Boton variante="linea" tamano="sm" onClick={copiar}>Copiar clave</Boton>
          <span role="status" className="whitespace-nowrap text-base text-text-2">{copiada ? "Copiada" : ""}</span>
        </div>
      </div>

      {/* Cada enlace es una fila completa de 48 px o más: el dedo lo alcanza. */}
      <ul className="flex flex-col divide-y divide-line border-y border-line">
        <li>
          <a href={e.taller} className="group flex min-h-[48px] flex-col justify-center gap-1 py-3 no-underline">
            <span className="text-lg font-semibold text-accent group-hover:underline">Mi taller</span>
            <span className="text-base text-text-2">Aquí la maestra escribe la clave del taller y avisa cada paso.</span>
          </a>
        </li>
        <li>
          <a href={e.lote} className="group flex min-h-[48px] flex-col justify-center gap-1 py-3 no-underline">
            <span className="text-lg font-semibold text-accent group-hover:underline">El lote</span>
            <span className="text-base text-text-2">Quién apartó y cuántos lugares quedan en el horno.</span>
          </a>
        </li>
        <li>
          <a href={e.miPieza} className="group flex min-h-[48px] flex-col justify-center gap-1 py-3 no-underline">
            <span className="text-lg font-semibold text-accent group-hover:underline">Mi pieza de {demo.apodo}</span>
            <span className="text-base text-text-2">Lo que ve la clienta. Ábrelo en otro celular.</span>
          </a>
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
  // Al volver con Atrás el navegador puede devolver esta página tal como quedó ("Preparando…"): se deja lista para tocar otra vez.
  useEffect(() => {
    const alMostrar = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      enCurso.current = false;
      pedidoPorClic.current = false;
      setEstado((actual) => (actual.tipo === "preparando" ? { tipo: "inicio" } : actual));
    };
    window.addEventListener("pageshow", alMostrar);
    return () => window.removeEventListener("pageshow", alMostrar);
  }, []);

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
      if (vivo && existe === true) setEstado({ tipo: "lista", demo: guardada, aviso: false });
    });
    return () => {
      vivo = false;
    };
  }, []);

  // Los dos botones pasan por aquí: una sola demo por navegador. "Ver la jarra" navega solo si la demo quedó lista.
  const ejecutar = async (para: Accion) => {
    if (enCurso.current) return;
    enCurso.current = true;
    pedidoPorClic.current = true;
    let navegando = false;
    setEstado({ tipo: "preparando", para });
    try {
      const { demo, aviso } = await asegurarDemo();
      if (para === "jarra") {
        navegando = true;
        window.location.assign("/pieza");
        return;
      }
      setEstado({ tipo: "lista", demo, aviso });
    } catch {
      setEstado({ tipo: "error", para });
    } finally {
      if (!navegando) enCurso.current = false;
    }
  };
  const ocupado = estado.tipo === "preparando";

  return (
    <div className="flex flex-col gap-16">
      {/* Primera vista: titular y los dos botones en una franja, y debajo la escena entera (2x, sin recortar objetos). */}
      <section className="flex flex-col gap-4 md:-mt-4 md:gap-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-titular leading-tight text-text">{"Mira cómo nace tu\u00A0pieza."}</h1>
            <p className="text-lg text-text-2">Aparta una jarra antes de que exista y mira en qué punto va.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap md:shrink-0">
            <Boton onClick={() => ejecutar("jarra")} disabled={ocupado} className="whitespace-nowrap">
              {estado.tipo === "preparando" && estado.para === "jarra" ? "Preparando…" : "Ver la jarra"}
            </Boton>
            <Boton
              variante="linea"
              onClick={() => ejecutar("maestra")}
              disabled={ocupado}
              className="text-center disabled:shadow-[inset_0_0_0_2px_var(--color-line)]"
            >
              {estado.tipo === "preparando" && estado.para === "maestra" ? "Preparando la demostración…" : "Soy la maestra (demostración)"}
            </Boton>
          </div>
        </div>

        <figure className="flex flex-col gap-3 md:mx-auto md:w-full md:max-w-[960px]">
          <div className="overflow-hidden rounded-[var(--radius-lg)] border border-line">
            <Taller
              fx={240}
              fy={143}
              ventana={460}
              ratio={0.5292}
              etiqueta="Una jarra azul secando a la sombra en el taller de demostración Barro Vivo, paso 3 de 7"
            />
          </div>
          <figcaption className="text-base text-text-2">Ejemplo ficticio · Jarra azul, Taller Barro Vivo, paso 3 de 7: secando a la sombra.</figcaption>
        </figure>
      </section>

      {(estado.tipo === "error" || estado.tipo === "lista") && (
        <div ref={panelRef} className="scroll-mt-6 md:max-w-[640px]">
          {estado.tipo === "error" && <EstadoError onReintentar={() => ejecutar(estado.para)} />}
          {estado.tipo === "lista" && (
            <section aria-label="Tu demostración">
              <Demostracion demo={estado.demo} aviso={estado.aviso} />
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
        <Boton onClick={() => ejecutar("jarra")} disabled={ocupado} tamano="sm" className="whitespace-nowrap">
          {estado.tipo === "preparando" && estado.para === "jarra" ? "Preparando…" : "Ver la jarra"}
        </Boton>
      </footer>
    </div>
  );
}
