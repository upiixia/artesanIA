// Lógica pura de Inicio: qué se guarda, qué enlaces salen de la respuesta de la demo y qué hacer si algo falla.
// Sin React ni red aquí: las pruebas (logica.test.ts) cubren cada decisión.

/** La misma llave y forma que La pieza (feature pieza): así "Ver la jarra" abre el lote de la demo. */
export const CLAVE_PIEZA = "artesania.pieza.espacio";
/** Lo demás de la demo (claves y ids), para no crear otra copia al recargar. */
export const CLAVE_DEMO = "artesania.inicio.demo";

/** Lo que devuelve POST /api/espacios (server/src/rutas/espacios.ts). Trae claves privadas. */
export type RespuestaEspacio = {
  espacio: { clave: string; venceEn: string };
  taller: { id: number; nombre: string; claveMaestro: string };
  piezas: { id: number; nombre: string }[];
  lotes: { id: number; piezaId: number }[];
  clientes: { apodo: string; clave: string }[];
};

/** La copia de la demo que se muestra y se guarda. */
export type Demo = {
  piezaId: number;
  loteId: number;
  tallerNombre: string;
  claveTaller: string;
  apodo: string;
  clienteClave: string;
  venceEn: string;
};

const entero = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0;
const texto = (s: unknown): s is string => typeof s === "string" && s.trim().length > 0;

/**
 * Arma la demo desde la respuesta. Usa la primera pieza y su lote abierto. El primer cliente es Lupita
 * (la respuesta solo trae apodo y clave; el orden de la semilla pone a Lupita primero).
 * Devuelve null si falta algo: la demo es toda o nada.
 */
export function demoDesdeRespuesta(r: RespuestaEspacio): Demo | null {
  const pieza = r.piezas?.[0];
  if (!pieza || !entero(pieza.id)) return null;
  const lote = r.lotes?.find((l) => l.piezaId === pieza.id);
  const cliente = r.clientes?.[0];
  if (!lote || !entero(lote.id) || !cliente || !texto(cliente.clave)) return null;
  if (!texto(r.taller?.claveMaestro) || !texto(r.espacio?.venceEn)) return null;
  return {
    piezaId: pieza.id,
    loteId: lote.id,
    tallerNombre: r.taller.nombre,
    claveTaller: r.taller.claveMaestro,
    apodo: cliente.apodo,
    clienteClave: cliente.clave,
    venceEn: r.espacio.venceEn,
  };
}

/** Los enlaces de "Tu demostración". La clave del cliente va en la dirección, tal cual. */
export function enlacesDemo(d: Demo) {
  return {
    pieza: "/pieza",
    taller: `/taller?lotes=${d.loteId}`,
    lote: `/lote/${d.loteId}`,
    miPieza: `/mi-pieza/${d.clienteClave}`,
  };
}

/** Lo que La pieza lee de su llave: {piezaId, loteId}. */
export function espacioParaPieza(d: Demo): string {
  return JSON.stringify({ piezaId: d.piezaId, loteId: d.loteId });
}

/** Lee la demo guardada. Cualquier cosa rara (texto roto, campos que faltan) cuenta como no guardada. */
export function leerDemo(guardado: string | null): Demo | null {
  if (guardado === null) return null;
  try {
    const v = JSON.parse(guardado) as Partial<Demo>;
    if (!entero(v.piezaId) || !entero(v.loteId)) return null;
    if (!texto(v.claveTaller) || !texto(v.clienteClave) || !texto(v.apodo) || !texto(v.venceEn)) return null;
    return {
      piezaId: v.piezaId,
      loteId: v.loteId,
      tallerNombre: typeof v.tallerNombre === "string" ? v.tallerNombre : "",
      claveTaller: v.claveTaller,
      apodo: v.apodo,
      clienteClave: v.clienteClave,
      venceEn: v.venceEn,
    };
  } catch {
    return null;
  }
}

/** Una demo guardada solo vale si el servidor todavía tiene su pieza (la visita dura 48 horas). */
export function decidirDemoGuardada(guardada: Demo | null, existeEnServidor: boolean): Demo | null {
  return guardada && existeEnServidor ? guardada : null;
}

/**
 * Una sola demo por navegador. Sin guardada: se crea. Guardada y viva: se reúsa. Guardada y el servidor
 * responde 404: se crea otra (la anterior ya no existe). Si no se pudo saber (red o 5xx): no se crea
 * ni se pisa lo guardado; se falla y se puede reintentar.
 */
export type DecisionDemo = { tipo: "reusar"; demo: Demo } | { tipo: "crear" } | { tipo: "fallar" };

export function decidirAsegurar(guardada: Demo | null, existe: boolean | null): DecisionDemo {
  if (!guardada) return { tipo: "crear" };
  if (existe === true) return { tipo: "reusar", demo: guardada };
  if (existe === false) return { tipo: "crear" };
  return { tipo: "fallar" };
}

/**
 * ¿La llave de La pieza guarda una copia que no es la de Inicio? Pasa si alguien entró directo a /pieza:
 * esa copia no tiene clave de taller, así que la demo nueva la deja aparte y hay que avisarlo.
 */
export function copiaAjena(guardada: Demo | null, piezaTexto: string | null): boolean {
  if (piezaTexto === null) return false;
  try {
    const v = JSON.parse(piezaTexto) as { piezaId?: unknown; loteId?: unknown };
    if (!entero(v.piezaId) || !entero(v.loteId)) return false;
    return guardada === null || v.piezaId !== guardada.piezaId;
  } catch {
    return false;
  }
}

/** Mensaje de error sin códigos: qué pasó y qué hacer. */
export const MENSAJE_ERROR_DEMO = "No pudimos abrir la demostración. Tu lugar no se pierde: vuelve a intentarlo.";
