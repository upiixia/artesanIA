import type { Cola, Trabajo } from "./cola.js";

export const TRABAJOS_A_LA_VEZ = 2;
export const MAXIMO_INTENTOS = 3;
/** Más que lo que tarda un dibujo con todos sus reintentos (4 llamadas de 30 segundos). */
export const VENCE_MS = 5 * 60_000;

/** Hace un trabajo. Si lanza, se guarda el error y se vuelve a intentar. Puede correr dos veces: no debe duplicar nada. */
export type Manejador = (entrada: never) => Promise<unknown>;

export type OpcionesTrabajador = {
  cola: Cola;
  /** Uno por tipo de trabajo. Los tipos que no están aquí no se toman. */
  manejadores: Record<string, Manejador>;
  venceMs?: number;
  maximoIntentos?: number;
};

export function crearTrabajador({
  cola, manejadores, venceMs = VENCE_MS, maximoIntentos = MAXIMO_INTENTOS,
}: OpcionesTrabajador) {
  const opciones = { tipos: Object.keys(manejadores), maximo: TRABAJOS_A_LA_VEZ, venceMs, maximoIntentos };

  async function hacer(trabajo: Trabajo) {
    try {
      await manejadores[trabajo.tipo](trabajo.entrada as never);
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      return cola.fallar(trabajo, error, trabajo.intentos < maximoIntentos);
    }
    await cola.terminar(trabajo);
  }

  async function turno() {
    for (let t = await cola.tomar(opciones); t; t = await cola.tomar(opciones)) await hacer(t);
  }

  /**
   * Hace los trabajos pendientes, 2 a la vez, y termina cuando ya no puede tomar más. Se puede llamar desde
   * cada consulta de la pantalla, sin esperarla: el máximo se cuenta en la cola, así que llamarla de más no lo rebasa.
   */
  async function avanzar(): Promise<void> {
    const turnos = await Promise.allSettled(Array.from({ length: TRABAJOS_A_LA_VEZ }, turno));
    const fallido = turnos.find((t) => t.status === "rejected");
    if (fallido) throw fallido.reason;
  }

  /** Avanza solo, cada tanto, en este mismo proceso. Devuelve cómo detenerlo. */
  function iniciar(cadaMs = 1000): () => void {
    let activos = 0;
    // Un turno por vuelta mientras haya lugar: uno largo ocupa el suyo y los demás siguen avanzando.
    const reloj = setInterval(() => {
      if (activos >= TRABAJOS_A_LA_VEZ) return;
      activos++;
      turno()
        .catch((e: unknown) => console.error("No se pudo avanzar la cola:", e instanceof Error ? e.message : e))
        .finally(() => activos--);
    }, cadaMs);
    reloj.unref(); // no impide que el servidor se apague
    return () => clearInterval(reloj);
  }

  return { avanzar, iniciar };
}
