// Lógica de "Mi taller": qué botón toca según el punto del lote, cómo se arma cada aviso y qué dicen las cuentas.
// Sin React ni red: todo se prueba con node:test. Los datos vienen de GET /api/lotes/:id (con clave de maestro).

export type Evento = { id: number; pasoId: string | null; tipo: "empezo" | "termino" | "anulado"; anulaId: number | null; ocurrioEn: string; anulado: boolean };
export type Paso = { id: string | null; titulo: string | null; cita: string | null; duracionDicha: string | null; reservado: boolean };
export type Punto = { estado: "por-empezar" | "en-curso" | "en-pausa" | "lista"; numero: number; total: number; pasoId: string | null; titulo: string | null; desde: string | null };
export type Cuentas = { costo: number; librePorPieza: number; apartadas: number; sePaga: boolean; libre: number };
export type Lote = {
  id: number;
  estado: string;
  taller: { nombre: string; oficio: string; localidad: string; ficticio: boolean };
  pasos: Paso[];
  punto: Punto;
  historial: Evento[];
  lugares: { total: number; guardados: number; paraApartar: number; apartados: number; disponibles: number };
  ocupados: { turno: number; apodo: string }[];
  cuentas?: Cuentas;
};
export type Accion = { tipo: "empezo" | "termino" | "anulado"; pasoId?: string; anulaId?: number; etiqueta: string };

/**
 * Qué toca el botón grande. `punto.numero` es el índice del paso actual + 1 (0 si no ha empezado),
 * así que el siguiente paso está en el índice `numero`. Siempre se manda el id real del paso: con la
 * clave del taller la API lo devuelve también para los reservados. Sin id, una pantalla atrasada
 * podría avanzar al paso que sigue y dar por hecho uno que nadie terminó.
 */
export function accionDelBoton(l: Lote): Accion | null {
  const { punto } = l;
  if (punto.estado === "lista") return null;
  if (punto.estado === "en-curso") {
    const actual = l.pasos[punto.numero - 1];
    if (!actual || actual.id === null) return null;
    return { tipo: "termino", pasoId: actual.id, etiqueta: "Marcar como terminado" };
  }
  const siguiente = l.pasos[punto.numero];
  if (!siguiente || siguiente.id === null) return null;
  return { tipo: "empezo", pasoId: siguiente.id, etiqueta: "Empezar siguiente paso" };
}

/** Error de red o del servidor sin respuesta de regla: reintentar con la misma llave es seguro. */
export class ErrorDeRed extends Error {}
/** El taller rechazó el aviso (409, 400, 403…): el lote cambió; no se reintenta, se recarga. */
export class RechazoDelTaller extends Error {}

export const puedeReintentar = (e: unknown): boolean => e instanceof ErrorDeRed;

/** Cabeceras de cada toque: la clave del taller y una llave de idempotencia (la misma en un reintento). */
export function cabecerasDelPedido(clave: string, llave: string): Record<string, string> {
  return { "content-type": "application/json", "x-clave-maestro": clave, "idempotency-key": llave };
}

/** Pedido listo para fetch. Solo se arma cuando ya confirmó la maestra. */
export function pedidoDeEvento(loteId: number, clave: string, accion: Accion, llave: string): { url: string; init: RequestInit } {
  const cuerpo: Record<string, unknown> = { tipo: accion.tipo };
  if (accion.pasoId !== undefined) cuerpo.pasoId = accion.pasoId;
  if (accion.anulaId !== undefined) cuerpo.anulaId = accion.anulaId;
  return {
    url: `/api/lotes/${loteId}/eventos`,
    init: { method: "POST", headers: cabecerasDelPedido(clave, llave), body: JSON.stringify(cuerpo) },
  };
}

/** Llave nueva por toque. Usa getRandomValues: randomUUID no existe fuera de contexto seguro (http en la red del salón). */
export function nuevaLlave(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** El aviso vigente más reciente (el que anula "Anular"). Null si no hay ninguno que anular. */
export function ultimoAvisoId(historial: Evento[]): number | null {
  let mayor: number | null = null;
  for (const e of historial) {
    if (e.tipo === "anulado" || e.anulado) continue;
    if (mayor === null || e.id > mayor) mayor = e.id;
  }
  return mayor;
}

export type EstadoAnular = { fase: "listo" | "confirmando"; accion?: Accion };

/** Tocar Anular no manda nada: abre la confirmación con el último aviso vigente. */
export function tocarAnular(_estado: EstadoAnular, l: Lote): EstadoAnular {
  const id = ultimoAvisoId(l.historial);
  if (id === null) return { fase: "listo" };
  return { fase: "confirmando", accion: { tipo: "anulado", anulaId: id, etiqueta: "Anular el último aviso" } };
}

export function pesos(n: number): string {
  const digitos = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${n < 0 ? "-" : ""}${digitos}`;
}

/** La cifra grande de las cuentas y su etiqueta: lo que se pinta en la pantalla. */
export function cifraDeCuentas(c: Cuentas): { valor: string; etiqueta: string } {
  if (c.sePaga) return { valor: pesos(c.libre), etiqueta: "pesos libres: el lote ya se paga" };
  return { valor: pesos(-c.libre), etiqueta: "pesos que faltan para que se pague el lote" };
}

/** Lo que dice el lote: cuándo se paga, o cuánto falta. Cifras con coma de miles. */
export function textoCuentas(c: Cuentas): string {
  if (c.sePaga) return c.libre > 0 ? `El lote ya se paga: ${pesos(c.libre)} pesos libres.` : "El lote ya se paga.";
  return `Todavía faltan ${pesos(-c.libre)} pesos para que se pague el lote.`;
}

const NUMEROS: Record<string, number> = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30,
};
const MINUTOS: Record<string, number> = { hora: 60, dia: 1440, semana: 10080, mes: 43200 };

/** "dos semanas" → minutos. Null si el taller lo dijo de otra forma: entonces no se pregunta nada. */
export function minutosDeDuracion(texto: string): number | null {
  // El taller dice "como dos semanas" o "unas horas": las muletillas de al inicio no cambian la cuenta.
  const limpio = texto.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/^((como|unas|unos|mas o menos|aproximadamente|casi)\s+)+/, "");
  const m = limpio.match(/^(\d+|[a-z]+)\s+(hora|dia|semana|mes)s?$/);
  if (!m) return null;
  const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMEROS[m[1]];
  return n === undefined ? null : n * MINUTOS[m[2]];
}

/** ¿Ya pasó el tiempo que dijo el taller desde que empezó el paso? */
export function preguntaDeTiempo(duracionDicha: string | null, desde: string, ahora: Date): boolean {
  if (!duracionDicha) return false;
  const minutos = minutosDeDuracion(duracionDicha);
  if (minutos === null) return false;
  return ahora.getTime() - new Date(desde).getTime() >= minutos * 60_000;
}

