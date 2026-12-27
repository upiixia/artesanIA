// Reglas puras. Copiadas tal cual de IDEA.md §6.2; si cambian, cambian allá primero.
const plano = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const citaExiste = (cita: string, relato: string) =>
  plano(cita).length > 0 && ` ${plano(relato)} `.includes(` ${plano(cita)} `);

export type EventoPaso = { id: number; pasoId: string; tipo: "empezo" | "termino" | "anulado"; anulaId?: number; ocurrioEn: Date };

// El punto en el que va la pieza sale solo de lo que confirmó el taller. El reloj nunca avanza un paso.
export function puntoActual(pasos: string[], eventos: EventoPaso[]) {
  const anulados = new Set(eventos.filter((e) => e.tipo === "anulado").map((e) => e.anulaId));
  const ultimo = eventos.filter((e) => e.tipo !== "anulado" && !anulados.has(e.id)).sort((a, b) => a.id - b.id).at(-1);
  if (!ultimo) return { estado: "por-empezar" as const, indice: -1, desde: null };
  const indice = pasos.indexOf(ultimo.pasoId);
  if (indice < 0) throw new Error("El evento apunta a un paso que no es de este proceso");
  if (ultimo.tipo === "empezo") return { estado: "en-curso" as const, indice, desde: ultimo.ocurrioEn };
  return { estado: indice === pasos.length - 1 ? ("lista" as const) : ("en-pausa" as const), indice, desde: ultimo.ocurrioEn };
}

export function cuentas(costoLote: number, libresPorPieza: number[]) {
  const suma = libresPorPieza.reduce((a, b) => a + b, 0);
  return { sePaga: suma >= costoLote, libre: suma - costoLote };
}
