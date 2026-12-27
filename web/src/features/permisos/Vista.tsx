import type { ReactNode } from "react";
import { Boton } from "../../lib/ui/Button";
import { Chip, EncabezadoSeccion, Superficie } from "../../lib/ui/Piezas";
import { DisenoVista } from "../../lib/ui/Shell";
import type { Accion, Permisos, Respuesta } from "./logica";

export type PropsVista = {
  datos: Respuesta;
  confirmando: boolean;
  guardando: keyof Permisos | null;
  errores: Partial<Record<keyof Permisos, string>>;
  onAccion: (accion: Accion) => void;
  onCancelar: () => void;
};

function Pregunta({ titulo, dado, siDado, noDado, error, children }: {
  titulo: string; dado: boolean; siDado: string; noDado: string; error?: string; children: ReactNode;
}) {
  return (
    <Superficie>
      <fieldset className="min-w-0">
        <legend className="p-0">
          <EncabezadoSeccion titulo={titulo} />
        </legend>
        <div className="mt-4 flex flex-col items-start gap-4">
          <Chip tono={dado ? "ok" : "neutro"}>{dado ? siDado : noDado}</Chip>
          {children}
          {error && <p role="alert" className="text-lg font-semibold text-bad">{error}</p>}
        </div>
      </fieldset>
    </Superficie>
  );
}

/** Las dos preguntas, cada una con su respuesta. Nada se marca ni se guarda hasta que la maestra toca. */
export function VistaPermisos({ datos, confirmando, guardando, errores, onAccion, onCancelar }: PropsVista) {
  const { publicar, biblioteca } = datos.permisos;
  const ocupado = guardando !== null;
  return (
    <DisenoVista receta="flujo">
      <div className="flex flex-col gap-6">
        <Pregunta titulo="¿Publicamos los pasos de tu relato?" dado={publicar} siDado="Sí diste permiso"
          noDado="Todavía no das este permiso" error={errores.publicar}>
          <p className="max-w-[55ch] text-lg text-text-2">
            {publicar
              ? "La gente puede ver cómo haces la pieza, con tus palabras, en su página."
              : "Si dices que sí, la gente ve cómo haces la pieza, con tus palabras, en su página. Los pasos que guardaste no se muestran."}
          </p>
          {confirmando ? (
            <div role="group" aria-labelledby="titulo-retiro" className="flex w-full flex-col gap-3 border-t border-line pt-4">
              <div id="titulo-retiro" tabIndex={-1}>
                <EncabezadoSeccion titulo="¿Retiramos tu relato?" />
              </div>
              <p className="max-w-[55ch] text-lg text-text">
                Deja de verse en la página de la pieza, también el de las versiones anteriores.
              </p>
              <p className="max-w-[55ch] text-lg text-text">
                Los lotes en curso siguen igual: quien apartó sigue viendo los pasos y tus frases, tal como estaban al abrir el lote.
              </p>
              <div className="flex flex-wrap gap-3">
                <Boton disabled={ocupado} onClick={() => onAccion("confirmar-retiro")}>
                  {guardando === "publicar" ? "Retirando…" : "Sí, retirar"}
                </Boton>
                <Boton variante="linea" disabled={ocupado} onClick={onCancelar}>No, dejarlo como está</Boton>
              </div>
            </div>
          ) : publicar ? (
            <Boton variante="linea" disabled={ocupado} onClick={() => onAccion("retirar-relato")}>Retirar mi relato</Boton>
          ) : (
            <>
              <Boton disabled={ocupado} onClick={() => onAccion("publicar")}>
                {guardando === "publicar" ? "Guardando…" : "Sí, publicar mis pasos"}
              </Boton>
              <div className="flex w-full flex-col items-start gap-2 border-t border-line pt-4">
                <p className="text-base text-text-2">¿Ya habías publicado una versión anterior de esta pieza?</p>
                <Boton variante="linea" tamano="sm" disabled={ocupado} onClick={() => onAccion("retirar-relato")}>Retirar mi relato</Boton>
              </div>
            </>
          )}
        </Pregunta>

        <Pregunta titulo="¿Prestamos tus dibujos a otros talleres?" dado={biblioteca} siDado="Sí diste permiso"
          noDado="Todavía no das este permiso" error={errores.biblioteca}>
          <p className="max-w-[55ch] text-lg text-text-2">
            Son los dibujos que se hicieron para tu proceso y que tú aprobaste. Pasan a la biblioteca común y otros talleres
            pueden usarlos. Los que ya pasaron se quedan ahí, aunque después digas que no.
          </p>
          {datos.soloEnTuCopia && (
            <p className="max-w-[55ch] text-lg text-text">Estás en una copia de prueba: tu respuesta se guarda, pero ningún dibujo sale de ella.</p>
          )}
          {biblioteca ? (
            <Boton variante="linea" disabled={ocupado} onClick={() => onAccion("dejar-de-compartir")}>
              {guardando === "biblioteca" ? "Guardando…" : "Ya no prestar más dibujos"}
            </Boton>
          ) : (
            <Boton disabled={ocupado} onClick={() => onAccion("compartir")}>
              {guardando === "biblioteca" ? "Guardando…" : "Sí, prestar mis dibujos"}
            </Boton>
          )}
        </Pregunta>
      </div>

      <div className="flex flex-col gap-4 text-lg text-text-2">
        <p>Son dos permisos distintos. Puedes dar uno, los dos o ninguno.</p>
        <p>Tu relato es tuyo. Si no tocas nada, todo se queda como está.</p>
      </div>
    </DisenoVista>
  );
}
