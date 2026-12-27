import { useEffect, useRef, useState } from "react";
import { Boton } from "../../lib/ui/Button";
import { EncabezadoSeccion, InsigniaDato, Superficie } from "../../lib/ui/Piezas";
import { enlaceSeguro, MAXIMO_LETRAS, sitio, type Fuente, type Pregunta, type Respuesta } from "./logica";

function EnlaceFuente({ titulo, url }: { titulo: string; url: string }) {
  const enlace = enlaceSeguro(url);
  if (!enlace) return <span className="text-lg text-text">{titulo}</span>;
  return (
    <span className="flex min-w-0 flex-col items-start">
      <a href={enlace} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[48px] items-center break-words text-lg font-semibold text-accent underline underline-offset-4">{titulo}</a>
      <span className="text-base text-text-2">{sitio(url)}, se abre en otra pestaña</span>
    </span>
  );
}

type PreguntaProps = {
  pregunta: Pregunta;
  numero: number;
  total: number;
  enviando: boolean;
  error: string | null;
  onResponder: (r: Respuesta) => void;
};

/** Una pregunta a la vez, con la página de donde salió. Contestar, decir que no o saltarla: las tres valen. */
export function VistaPregunta({ pregunta, numero, total, enviando, error, onResponder }: PreguntaProps) {
  const [texto, setTexto] = useState("");
  const titulo = useRef<HTMLDivElement>(null);
  // Al pasar a la siguiente, el foco va a su texto: así se lee sin buscarla.
  useEffect(() => {
    if (numero > 1) titulo.current?.focus();
  }, [numero]);
  const limpio = texto.trim();
  const { fuente } = pregunta;
  return (
    <Superficie className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 text-base text-text-2">
        <span className="tabular-nums">Pregunta {numero} de {total}</span>
        {pregunta.grabada && <InsigniaDato>Respuesta grabada</InsigniaDato>}
      </div>
      <div ref={titulo} tabIndex={-1} className="max-w-[40ch]"><EncabezadoSeccion titulo={pregunta.texto} /></div>
      {fuente && (
        <div className="flex flex-col">
          <span className="text-base text-text-2">Lo leímos en</span>
          <EnlaceFuente {...fuente} />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {fuente && (
          <>
            <Boton variante="linea" disabled={enviando} onClick={() => onResponder({ respuesta: "sí" })}>Sí, así lo hago</Boton>
            <Boton variante="linea" disabled={enviando} onClick={() => onResponder({ respuesta: "no" })}>No lo hago así</Boton>
          </>
        )}
        <Boton variante="linea" disabled={enviando} onClick={() => onResponder({ saltada: true })}>Saltar</Boton>
      </div>
      {error && <p role="alert" className="text-lg text-bad">{error}</p>}
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (limpio && !enviando) onResponder({ respuesta: limpio });
        }}
      >
        <label className="flex flex-col gap-2 text-lg text-text">
          {fuente ? "O cuéntalo con tus palabras" : "Cuéntalo con tus palabras"}
          <textarea
            rows={3}
            maxLength={MAXIMO_LETRAS}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="rounded-[var(--radius-md)] border border-text-2 bg-bg px-4 py-3 text-lg text-text"
          />
        </label>
        <Boton type="submit" className="self-start" disabled={!limpio || enviando}>{enviando ? "Guardando…" : "Guardar respuesta"}</Boton>
      </form>
    </Superficie>
  );
}

/** Lo que dicen otros, aparte de lo que dijo el taller. Sin fuentes no se ve nada. */
export function VistaFuentes({ titulo, fuentes }: { titulo: string; fuentes: Fuente[] }) {
  if (!fuentes.length) return null;
  return (
    <section className="flex flex-col gap-4">
      <EncabezadoSeccion titulo={titulo}>
        <p className="text-base text-text-2">Esto no lo dijo el taller. Solo sirvió para hacerle preguntas.</p>
      </EncabezadoSeccion>
      {fuentes.some((f) => f.grabada) && <InsigniaDato>Respuesta grabada</InsigniaDato>}
      <ul className="flex flex-col divide-y divide-line">
        {fuentes.map((f) => <li key={f.url} className="py-2"><EnlaceFuente titulo={f.titulo} url={f.url} /></li>)}
      </ul>
    </section>
  );
}
