import { useEffect, useRef, useState, type FormEvent } from "react";
import { Boton } from "../../lib/ui/Button";
import { EncabezadoSeccion, Superficie } from "../../lib/ui/Piezas";
import { Grabadora } from "../../lib/voz/Grabadora";
import { crearAviso, llaveNueva, resumenDelLote, type Estado } from "./logica";
import { VistaAviso } from "./Vista";

export type AvisarPasoProps = {
  loteId: number;
  claveMaestro: string;
  /** Se llama cuando el aviso ya quedó anotado: para volver a pedir el lote. */
  alConfirmar?: () => void;
};

// La grabadora llega sin estilo: aquí toma los controles del taller (48 px, mismo radio y colores del lock).
const estiloGrabadora = [
  "[&_label]:text-lg [&_label]:text-text",
  "[&_textarea]:mt-2 [&_textarea]:h-24 [&_textarea]:resize-y [&_textarea]:rounded-[var(--radius-md)] [&_textarea]:border [&_textarea]:border-text-2 [&_textarea]:bg-bg [&_textarea]:p-4 [&_textarea]:text-lg",
  "[&_button]:min-h-[48px] [&_button]:rounded-[var(--radius-md)] [&_button]:px-4 [&_button]:text-base [&_button]:font-semibold [&_button]:text-accent [&_button]:shadow-[inset_0_0_0_2px_var(--color-accent)]",
  "[&_audio]:mt-2 [&_audio]:rounded-[var(--radius-md)] [&_audio]:bg-bg [&_audio::-webkit-media-controls-panel]:bg-bg",
  // Con una nota grabada, lo que sigue es pasarla a texto: ese botón va relleno.
  "[&_audio+div_button:first-of-type]:bg-accent [&_audio+div_button:first-of-type]:text-accent-ink",
  "[&_audio+div_button:disabled]:bg-line [&_audio+div_button:disabled]:text-text-2 [&_audio+div_button:disabled]:shadow-none",
  "[&_p]:text-base [&_p]:text-text-2 [&_p:not(:empty)]:mt-2",
].join(" ");

/** "ya metí las jarras al horno": voz o texto, la app pregunta y solo Confirmar anota el paso. */
function Aviso({ loteId, claveMaestro, alConfirmar }: AvisarPasoProps) {
  const [estado, setEstado] = useState<Estado>({ fase: "escribiendo" });
  const [texto, setTexto] = useState("");
  const confirmado = useRef(alConfirmar);
  useEffect(() => {
    confirmado.current = alConfirmar;
  });
  const [aviso] = useState(() =>
    crearAviso({
      loteId,
      claveMaestro,
      pedir: (url, init) => fetch(url, init),
      nuevaLlave: llaveNueva,
      alCambiar(nuevo) {
        setEstado(nuevo);
        if (nuevo.fase === "avisado") setTexto("");
      },
      alConfirmar: () => confirmado.current?.(),
    }),
  );

  // El lote sobre el que se pregunta. Si no llega, la pregunta sale igual, sin esa línea.
  const [lote, setLote] = useState<string>();
  const preguntando = estado.fase === "preguntando";
  useEffect(() => {
    let vigente = true;
    fetch(`/api/lotes/${loteId}`, { headers: { "x-clave-maestro": claveMaestro }, cache: "no-store" })
      .then(async (r) => {
        if (r.ok && vigente) setLote(resumenDelLote(await r.json()));
      })
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [loteId, claveMaestro, preguntando]);

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    void aviso.enviarTexto(texto);
  }

  return (
    <Superficie className="flex flex-col gap-4">
      {(estado.fase === "escribiendo" || estado.fase === "entendiendo") && <EncabezadoSeccion titulo="Avisa qué hiciste" />}
      <VistaAviso
        estado={estado}
        lote={lote}
        acciones={{
          confirmar: () => void aviso.confirmar(),
          corregir: aviso.corregir,
          elegirBoton: aviso.elegirBoton,
          cargarBotones: () => void aviso.cargarBotones(),
        }}
        campo={
          <form onSubmit={enviar} className="flex flex-col gap-4 [&:has(audio)>button[type=submit]]:hidden">
            <div className={estiloGrabadora}>
              <Grabadora etiqueta="Graba o escribe, por ejemplo: «ya metí las jarras al horno»" texto={texto} alCambiarTexto={setTexto} />
            </div>
            <Boton type="submit" disabled={estado.fase === "entendiendo" || !texto.trim()}>Avisar</Boton>
          </form>
        }
      />
    </Superficie>
  );
}

/** Otro lote u otra clave empiezan de cero: nunca se confirma en un lote la pregunta de otro. */
export function AvisarPaso(props: AvisarPasoProps) {
  return <Aviso key={`${props.loteId}·${props.claveMaestro}`} {...props} />;
}
