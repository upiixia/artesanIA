import { useEffect, useRef, useState, type FormEvent } from "react";
import { Boton } from "../../lib/ui/Button";
import { EncabezadoSeccion, Superficie } from "../../lib/ui/Piezas";
import { Grabadora } from "../../lib/voz/Grabadora";
import { crearAviso, llaveNueva, type Estado } from "./logica";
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
  "[&_textarea]:mt-2 [&_textarea]:h-32 [&_textarea]:resize-y [&_textarea]:rounded-[var(--radius-md)] [&_textarea]:border [&_textarea]:border-line [&_textarea]:bg-bg [&_textarea]:p-4 [&_textarea]:text-lg",
  "[&_button]:min-h-[48px] [&_button]:rounded-[var(--radius-md)] [&_button]:px-4 [&_button]:text-base [&_button]:font-semibold [&_button]:text-accent [&_button]:shadow-[inset_0_0_0_2px_var(--color-accent)]",
  "[&_audio]:mt-2 [&_p]:text-base [&_p]:text-text-2 [&_p:not(:empty)]:mt-2",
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

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    void aviso.enviarTexto(texto);
  }

  return (
    <Superficie className="flex flex-col gap-4">
      <EncabezadoSeccion titulo="Avisa qué hiciste" />
      <VistaAviso
        estado={estado}
        acciones={{
          confirmar: () => void aviso.confirmar(),
          corregir: aviso.corregir,
          elegirBoton: aviso.elegirBoton,
          cargarBotones: () => void aviso.cargarBotones(),
        }}
        campo={
          <form onSubmit={enviar} className="flex flex-col gap-4">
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
