import { useEffect, useRef, type ReactNode } from "react";
import { Boton } from "../../lib/ui/Button";
import { InsigniaDato } from "../../lib/ui/Piezas";
import type { Botones, Estado } from "./logica";

export type Acciones = { confirmar(): void; corregir(): void; elegirBoton(): void; cargarBotones(): void };

// 28 y 40 px son dos pasos de la escala de DESIGN.md; Tailwind no los trae con nombre.
const grande = "font-display text-[28px] leading-tight text-text md:text-[40px] focus:outline-none"; // design-lint: ok
// Un aviso de varias líneas va un paso abajo que la pregunta.
const mediano = "font-display text-[28px] leading-tight text-text focus:outline-none"; // design-lint: ok
const fila = "flex scroll-mb-24 flex-col gap-3 sm:flex-row sm:flex-wrap";

/** Los botones de siempre: el siguiente aviso del lote, sin tener que hablar ni escribir. */
function BotonesDeSiempre({ botones, acciones }: { botones: Botones; acciones: Acciones }) {
  if (botones.tipo === "cargando") return <p className="text-lg text-text-2">Buscando el paso que sigue…</p>;
  if (botones.tipo === "error")
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-lg text-bad">{botones.mensaje}</p>
        <Boton tamano="sm" onClick={acciones.cargarBotones}>Reintentar</Boton>
      </div>
    );
  if (!botones.propuesta) return <p className="text-lg text-text-2">La pieza ya está lista: no queda ningún paso por avisar.</p>;
  const { tipo, titulo } = botones.propuesta;
  return (
    <Boton className="py-2" onClick={acciones.elegirBoton}>
      {tipo === "empezo" ? "Empezar" : "Terminar"} «{titulo}»
    </Boton>
  );
}

/** `campo` es la nota de voz o texto; el resto sale solo del estado. */
export function VistaAviso({ estado, campo, acciones }: { estado: Estado; campo: ReactNode; acciones: Acciones }) {
  const titular = useRef<HTMLParagraphElement>(null);
  const falla = useRef<HTMLParagraphElement>(null);
  const escritura = useRef<HTMLDivElement>(null);
  const antes = useRef(estado.fase);
  const error = estado.fase === "escribiendo" || estado.fase === "preguntando" ? estado.error : undefined;
  // El foco sigue a la respuesta: el botón que se tocó desaparece o queda apagado mientras se manda.
  useEffect(() => {
    const previa = antes.current;
    antes.current = estado.fase;
    if (error) {
      falla.current?.focus();
      // En el celular, los botones que siguen al error no deben quedar bajo la barra de abajo.
      falla.current?.nextElementSibling?.scrollIntoView({ block: "nearest" });
    }
    else if (estado.fase === "escribiendo") {
      if (previa !== "escribiendo") escritura.current?.querySelector("textarea")?.focus();
    } else if (estado.fase !== "entendiendo") titular.current?.focus();
  }, [estado.fase, error]);

  if (estado.fase === "escribiendo" || estado.fase === "entendiendo")
    return (
      <div ref={escritura} className="flex flex-col gap-4">
        {campo}
        {error && <p ref={falla} tabIndex={-1} role="alert" className="text-lg text-bad">{error}</p>}
        {estado.fase === "entendiendo" && <p role="status" className="text-lg text-text-2">Entendiendo tu aviso…</p>}
      </div>
    );

  if (estado.fase === "preguntando")
    return (
      <div className="flex flex-col gap-4">
        {estado.grabada && <InsigniaDato>Respuesta grabada</InsigniaDato>}
        <p ref={titular} tabIndex={-1} className={grande}>{estado.pregunta}</p>
        <p className="text-lg text-text-2">Nada se anota hasta que toques Confirmar.</p>
        {error && <p ref={falla} tabIndex={-1} role="alert" className="text-lg text-bad">{error}</p>}
        <div className={fila}>
          {!estado.sinReintento && (
            <Boton disabled={estado.enviando} onClick={acciones.confirmar}>
              {estado.enviando ? "Anotando…" : "Confirmar"}
            </Boton>
          )}
          <Boton variante="linea" disabled={estado.enviando} onClick={acciones.corregir}>No, corregir</Boton>
        </div>
      </div>
    );

  if (estado.fase === "avisado")
    return (
      <div className="flex flex-col items-start gap-4" role="status">
        <p ref={titular} tabIndex={-1} className={grande}>Quedó anotado</p>
        <p className="text-lg text-text-2">{estado.mensaje}</p>
        <Boton variante="linea" onClick={acciones.corregir}>Avisar otra cosa</Boton>
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      {estado.fase === "sin-propuesta" && estado.grabada && <InsigniaDato>Respuesta grabada</InsigniaDato>}
      <p ref={titular} tabIndex={-1} className={mediano}>{estado.fase === "sin-ia" ? estado.mensaje : estado.pregunta}</p>
      <p className="text-lg text-text-2">No se anotó nada.</p>
      <div className={fila}>
        <BotonesDeSiempre botones={estado.botones} acciones={acciones} />
        <Boton variante="linea" onClick={acciones.corregir}>Escribirlo de otra forma</Boton>
      </div>
    </div>
  );
}
