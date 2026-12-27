/** Estado de un lugar del horno. */
export type Lugar = "apartado" | "libre" | "guardado";

/** Cifras de lugares tal como las da la API (`lugares` de GET /api/lotes/:id). */
export type Cifras = { total: number; guardados: number; paraApartar: number; apartados: number; disponibles: number };

/** Cada consulta del lote espera este tiempo, solo con la pestaña visible. */
export const INTERVALO_MS = 3000;

/**
 * Los lugares del horno en orden: primero los apartados (llenan desde el principio), luego los libres
 * y al final los guardados. Así un apartado nuevo ocupa el siguiente lugar libre y no toca los demás.
 * La API no separa guardados para el puesto de los guardados por rotura: aquí solo cuentan como "guardado".
 */
export function lugaresDelHorno(c: Cifras): Lugar[] {
  const total = Math.max(0, c.total);
  const apartados = Math.min(Math.max(0, c.apartados), total);
  const libres = Math.min(Math.max(0, c.disponibles), total - apartados);
  return Array.from({ length: total }, (_, i) =>
    i < apartados ? "apartado" : i < apartados + libres ? "libre" : "guardado",
  );
}

/** Lo que dice la pantalla sobre los lugares, con números reales de la API. */
export function textoDeLugares(c: Cifras): string {
  const apartadas = plural(c.apartados, "pieza apartada", "piezas apartadas");
  if (c.disponibles === 0) return `Ya no quedan lugares. ${apartadas} en esta quema.`;
  return `Quedan ${c.disponibles} de ${c.paraApartar} lugares. ${apartadas}.`;
}

/** Sin la pestaña visible no se consulta: la pantalla vuelve a consultar al regresar. */
export function debeConsultar(visible: boolean): boolean {
  return visible;
}

/** El número de lote sale de la dirección: /lote/12. Null si no es un número de lote válido. */
export function leerIdLote(ruta: string): number | null {
  const pedazo = ruta.split("/").filter(Boolean)[1] ?? "";
  const n = Number(pedazo);
  return /^[1-9]\d*$/.test(pedazo) && Number.isSafeInteger(n) ? n : null;
}

/** Color de la jarra apartada: el azul del taller es el cobalto de pincel; lo demás, barro crudo. */
export function colorDeJarra(color: string): string {
  return color === "azul" ? "var(--color-accent)" : "var(--color-clay)";
}

/** El azul del esmalte es color de la pieza: no cambia aunque cambie el de los botones. */
export const ESMALTE_AZUL = "var(--color-esmalte-azul, var(--color-accent))";

/** El color con el que se pinta una pieza apartada en el horno. */
export const colorDeApartada = (color: string): string => (color === "azul" ? ESMALTE_AZUL : colorDeJarra(color));

/** Clave de sessionStorage con el último lote abierto (sobrevive a ir a otra vista y volver). */
export const CLAVE_ULTIMO_LOTE = "artesania-lote-ultimo";

/**
 * El lote de la pantalla: el de la dirección si lo trae; si no, el último que se abrió (la barra navega a /lote sin id).
 * Null si no hay ninguno válido.
 */
export function resolverIdLote(ruta: string, guardado: string | null): number | null {
  return leerIdLote(ruta) ?? leerIdLote(`/lote/${guardado ?? ""}`);
}

/** Singular o plural según la cuenta: "1 pieza apartada" y "2 piezas apartadas". */
export function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

/** Los últimos `max` nombres que apartaron, y cuántos quedan fuera: "Ana, Beto, Cruz y 2 más". */
export function nombresQueApartaron(apodos: string[], max = 4): string {
  if (apodos.length === 0) return "";
  if (apodos.length <= max) return apodos.join(", ");
  const ultimos = apodos.slice(-max);
  return `${ultimos.join(", ")} y ${apodos.length - max} más`;
}

/** Índice del lugar recién apartado (el último en llenarse), o null si no hubo apartado nuevo. */
export function lugarRecien(antes: number | undefined, ahora: number): number | null {
  if (antes === undefined || ahora <= antes) return null;
  return ahora - 1;
}

/** Solo se guarda un id que la API pudo dar: entero seguro y positivo. */
export function esIdValido(id: number): boolean {
  return Number.isSafeInteger(id) && id > 0;
}

/** Lo que se hace con la respuesta de una consulta: 304 no cambia nada; 404 dice que el lote no existe. */
export function accionDeRespuesta(status: number): "ignorar" | "no-existe" | "leer" | "fallar" {
  if (status === 304) return "ignorar";
  if (status === 404) return "no-existe";
  if (status >= 200 && status < 300) return "leer";
  return "fallar";
}

/** Con etiqueta, la consulta es condicional (If-None-Match); sin ella, trae el lote completo. */
export function cabecerasDeSondeo(etiqueta: string | null): Record<string, string> {
  return etiqueta ? { "If-None-Match": etiqueta } : {};
}

/**
 * La etiqueta (ETag) solo se guarda si el cuerpo llegó completo y válido. Si no, se olvida para que la
 * siguiente consulta traiga 200 y no un 304 que deje la pantalla en error para siempre.
 */
export function etiquetaTrasLeer(etiquetaNueva: string | null, cuerpoValido: boolean): string | null {
  return cuerpoValido ? etiquetaNueva : null;
}

/** Tras un 404, el lote recordado se olvida solo si el que falló era el recordado. */
export function recordadoTras404(fallido: number, recordado: string | null): string | null {
  return recordado === String(fallido) ? null : recordado;
}

/** Sondeo: después de "no existe" no vuelve a consultar. */
export function sigueConsultando(estado: "cargando" | "listo" | "error" | "no-existe"): boolean {
  return estado !== "no-existe";
}

/** El resaltado solo vale mientras ese lugar siga apartado: si se canceló, no queda marcado en un lugar libre. */
export function recienVigente(recien: number | null, lugares: Lugar[]): number | null {
  return recien !== null && lugares[recien] === "apartado" ? recien : null;
}

/** Los últimos `max` apodos (para mostrarlos cada uno aislado) y cuántos quedan fuera. */
export function ultimosApodos(apodos: string[], max = 4): { lista: string[]; restantes: number } {
  return { lista: apodos.slice(-max), restantes: Math.max(0, apodos.length - max) };
}

/** Forma mínima de la respuesta de GET /api/lotes/:id: lo que la pantalla usa. */
export type LoteVista = {
  taller: { ficticio: boolean };
  pieza: { nombre: string; color: string };
  lugares: Cifras;
  ocupados: { turno: number; apodo: string }[];
  /** En qué paso va el taller (`punto` de la API). Opcional: sin él no se muestra la línea. */
  punto?: PuntoLote;
};

const numeroFinito = (v: unknown) => typeof v === "number" && Number.isFinite(v);

/** Un cuerpo cortado o de otra forma no pasa: la pantalla no muestra datos a medias. */
export function esLoteVista(x: unknown): x is LoteVista {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, any>;
  const l = o.lugares;
  return (
    typeof o.taller?.ficticio === "boolean" &&
    typeof o.pieza?.color === "string" &&
    typeof o.pieza?.nombre === "string" &&
    typeof l === "object" && l !== null &&
    ["total", "guardados", "paraApartar", "apartados", "disponibles"].every((k) => numeroFinito(l[k])) &&
    Array.isArray(o.ocupados) &&
    o.ocupados.every((q: any) => numeroFinito(q?.turno) && typeof q?.apodo === "string")
  );
}

/** Llave de La pieza y de la portada: { piezaId, loteId } del espacio de la demo de este navegador. */
export const CLAVE_ESPACIO_PIEZA = "artesania.pieza.espacio";

/** El lote de la demo guardado por La pieza o la portada. Corrupto, ausente o con un id no válido: null. */
export function loteDeLaDemo(crudo: string | null): number | null {
  if (crudo === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(crudo);
  } catch {
    return null;
  }
  if (typeof v !== "object" || v === null) return null;
  const id = (v as { loteId?: unknown }).loteId;
  return typeof id === "number" && esIdValido(id) ? id : null;
}

/** Lee un almacén que puede fallar (navegador privado, almacenamiento bloqueado): sin dato, null. */
export function leerSinFallar(leer: () => string | null): string | null {
  try {
    return leer();
  } catch {
    return null;
  }
}

export type OrigenLote = "direccion" | "ultimo" | "demo";

/**
 * Qué lote abre la pantalla: primero el de la dirección; si no, el último recordado en la pestaña;
 * si no, el lote de la demo de este navegador. Null si no hay ninguno.
 */
export function elegirLote(ruta: string, ultimo: string | null, demo: string | null): { id: number; origen: OrigenLote } | null {
  const direccion = leerIdLote(ruta);
  if (direccion !== null) return { id: direccion, origen: "direccion" };
  const recordado = leerIdLote(`/lote/${ultimo ?? ""}`);
  if (recordado !== null) return { id: recordado, origen: "ultimo" };
  const deLaDemo = loteDeLaDemo(demo);
  return deLaDemo !== null ? { id: deLaDemo, origen: "demo" } : null;
}

/** El punto del taller tal como lo da la API (`punto` de GET /api/lotes/:id). */
export type PuntoLote = { estado: "por-empezar" | "en-curso" | "en-pausa" | "lista"; numero: number; total: number; titulo: string | null };

/** Un paso reservado llega sin título: se dice así, sin inventar uno. */
const PASO_RESERVADO = "Un paso que el taller prefiere guardar";

/** Lo que dice la pantalla sobre en qué paso va el taller. */
export function textoDelPaso(p: PuntoLote): string {
  const titulo = p.titulo ?? PASO_RESERVADO;
  switch (p.estado) {
    case "por-empezar":
      return "Todavía no empieza. El taller avisará el primer paso.";
    case "en-curso":
      return `Paso ${p.numero} de ${p.total} · ${titulo}`;
    case "en-pausa":
      return `Terminó el paso ${p.numero} de ${p.total} · ${titulo}`;
    case "lista":
      return "Todos los pasos están terminados: la pieza está lista.";
  }
}
