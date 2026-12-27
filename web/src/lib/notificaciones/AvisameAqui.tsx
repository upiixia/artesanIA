import { useEffect, useState } from "react";
import { Boton } from "../ui/Button";
import { activarAvisos, crearVigia, estadoInicial, navegadorReal, type EstadoAvisos } from "./notificar";

const INTERVALO_MS = 3000;
const CLAVE = /^[0-9a-f]{32}$/;

const TEXTOS: Record<EstadoAvisos, string> = {
  "por-pedir": "Te avisamos en este navegador mientras dejes esta página abierta.",
  "sin-respuesta": "No diste permiso todavía. Toca otra vez si quieres los avisos.",
  activo: "Listo. Deja esta página abierta y te avisamos cuando el taller avance.",
  negado: "Los avisos están apagados en este navegador. Aquí puedes seguir viendo tu pieza.",
  "sin-soporte": "Este navegador no puede avisarte desde aquí. Vuelve a esta página para ver tu pieza.",
  fallo: "No pudimos activar los avisos en este navegador. Vuelve a esta página para ver tu pieza.",
};

/**
 * Consulta la pieza por su cuenta, también en segundo plano: Mi pieza deja de consultar cuando la pestaña
 * se oculta, y ese es justo el momento del aviso. Solo consulta con los avisos activos.
 */
export function useAvisosDelTaller(clave: string | null): { estado: EstadoAvisos; activar: () => void } {
  const [navegador] = useState(navegadorReal);
  const [estado, setEstado] = useState(() => estadoInicial(navegador));

  useEffect(() => {
    if (estado !== "activo" || clave === null || !CLAVE.test(clave)) return;
    const vigia = crearVigia(navegador);
    let vivo = true;
    let enVuelo = false;
    let etag: string | null = null;
    let temporizador: number | undefined;

    const consultar = async () => {
      if (!vivo || enVuelo) return;
      enVuelo = true;
      window.clearTimeout(temporizador);
      let seguir = true;
      try {
        const res = await fetch(`/api/mi-pieza/${clave}`, { headers: etag ? { "If-None-Match": etag } : {} });
        if (res.status === 404) seguir = false;
        else if (res.status === 200) {
          const cuerpo: unknown = await res.json();
          if (!vivo) return;
          etag = res.headers.get("ETag");
          if (vigia.observar(cuerpo) === "fallo") setEstado("fallo");
        }
      } catch {
        // Sin red: se vuelve a intentar en la siguiente vuelta.
      } finally {
        enVuelo = false;
        if (vivo && seguir) temporizador = window.setTimeout(consultar, INTERVALO_MS);
      }
    };

    // Al volver a la página se consulta de inmediato: lo que ya se ve no se avisa después.
    const alCambiar = () => {
      if (!document.hidden) void consultar();
    };
    document.addEventListener("visibilitychange", alCambiar);
    void consultar();
    return () => {
      vivo = false;
      window.clearTimeout(temporizador);
      document.removeEventListener("visibilitychange", alCambiar);
    };
  }, [estado, clave, navegador]);

  return { estado, activar: () => void activarAvisos(navegador).then(setEstado) };
}

/** El botón "Avísame aquí" con su explicación. Se monta una sola vez por pantalla. */
export function AvisameAqui({ clave }: { clave: string | null }) {
  const { estado, activar } = useAvisosDelTaller(clave);
  if (clave === null || !CLAVE.test(clave)) return null;
  const conBoton = estado === "por-pedir" || estado === "sin-respuesta";
  return (
    <div className="flex flex-col items-start gap-2">
      {conBoton && (
        <Boton variante="linea" tamano="sm" onClick={activar}>
          Avísame aquí
        </Boton>
      )}
      <p role="status" className="text-base text-text-2">{TEXTOS[estado]}</p>
    </div>
  );
}
