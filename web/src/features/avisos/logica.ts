// Lógica de Avisos: sin React, para probarla con node:test. La pantalla la usa tal cual.

export type Aviso = { id: number; texto: string; creadoEn: string };

/** Lo que se lee de GET /api/mi-pieza/:clave. Quien solo pidió aviso llega con `piezas: []`. */
export type MisAvisos = {
  piezas: { estado: string; lote: { pieza: { id: number; nombre: string }; taller: { ficticio: boolean } } }[];
  avisos: Aviso[];
};

export type Pedir = (
  ruta: string,
  opciones: { metodo: string; cuerpo: unknown; cabeceras: Record<string, string> },
) => Promise<{ status: number; cuerpo: unknown }>;

/** El más nuevo primero; a la misma hora, el que se guardó después. */
export const ordenarAvisos = (avisos: Aviso[]): Aviso[] =>
  [...avisos].sort((a, b) => Date.parse(b.creadoEn) - Date.parse(a.creadoEn) || b.id - a.id);

/** Las piezas donde la persona no tiene lugar (se rompió, no confirmó, está en la fila): ahí se ofrece "Avísame". */
export function piezasSinLugar({ piezas }: MisAvisos): { id: number; nombre: string }[] {
  const conLugar = new Set(piezas.filter((p) => ["apartado", "confirmado", "entregado"].includes(p.estado)).map((p) => p.lote.pieza.id));
  return [...new Map(piezas.map((p) => [p.lote.pieza.id, p.lote.pieza])).values()].filter((p) => !conLugar.has(p.id));
}

const CLAVE = /^[0-9a-f]{32}$/;
const idValido = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0;

const leerJson = (texto: string | null): Record<string, unknown> => {
  try {
    return (JSON.parse(texto ?? "null") as Record<string, unknown> | null) ?? {};
  } catch {
    return {};
  }
};

/** Lo que Avisos guarda en este navegador para volver a ver los avisos sin escribir nada. */
export type Guardado = { clave: string; ficticio: boolean };
export function leerGuardado(texto: string | null): Guardado | null {
  const { clave, ficticio } = leerJson(texto);
  return typeof clave === "string" && CLAVE.test(clave) ? { clave, ficticio: ficticio === true } : null;
}

/**
 * Qué se pide ver. La clave viaja en la dirección (/avisos/<clave>) o quedó guardada; la pieza llega en `?pieza=<id>`.
 * Sin ninguna de las dos, la pieza de la copia de la demo que guardó "La pieza" en este navegador.
 */
export function leerDireccion(ruta: string, consulta: string, guardado: Guardado | null, espacio: string | null) {
  const escrita = ruta.split("/")[2] || null;
  const pedida = Number(new URLSearchParams(consulta).get("pieza"));
  const clave = escrita ?? guardado?.clave ?? null;
  const deLaDemo = leerJson(espacio).piezaId;
  const piezaId = idValido(pedida) ? pedida : clave === null && idValido(deLaDemo) ? deLaDemo : null;
  return { clave, piezaId };
}

export type Resultado =
  | { ok: true; clave: string; pieza: string; mensaje: string }
  | { ok: false; mensaje: string; claveAjena?: true };

const NO_SE_GUARDO = "No se guardó tu pedido. Vuelve a tocar Avísame.";

/** "Avísame". Con clave, sin apodo; la primera vez, con apodo. Solo dice "guardado" si el servidor lo guardó. */
export async function pedirAviso({ piezaId, apodo, clave, pedir }: {
  piezaId: number;
  apodo: string;
  clave: string | null;
  pedir: Pedir;
}): Promise<Resultado> {
  const limpio = apodo.trim().replace(/\s+/g, " ");
  if (!clave && !limpio) return { ok: false, mensaje: "Escribe un apodo de 1 a 40 letras." };
  let r;
  try {
    r = await pedir("/api/avisos-pedidos", {
      metodo: "POST",
      cuerpo: clave ? { piezaId } : { piezaId, apodo: limpio },
      cabeceras: clave ? { "X-Clave-Cliente": clave } : {},
    });
  } catch {
    return { ok: false, mensaje: NO_SE_GUARDO };
  }
  const cuerpo = (r.cuerpo ?? {}) as { clave?: string; pedido?: { pieza?: string }; error?: { codigo?: string; mensaje?: string } };
  if ((r.status === 200 || r.status === 201) && cuerpo.clave && cuerpo.pedido?.pieza) {
    const pieza = cuerpo.pedido.pieza;
    return { ok: true, clave: cuerpo.clave, pieza, mensaje: `Tu pedido quedó guardado. Te avisaremos de ${pieza}.` };
  }
  const mensaje = cuerpo.error?.mensaje ?? NO_SE_GUARDO;
  // Un enlace mal escrito o de otra copia de la demo no sirve para pedir: se pide el apodo.
  const ajena = clave !== null && ["cliente-no-encontrado", "clave-invalida"].includes(cuerpo.error?.codigo ?? "");
  return ajena ? { ok: false, mensaje, claveAjena: true } : { ok: false, mensaje };
}

/** El aviso como se muestra en grande: un título corto y, si la frase del taller es larga, la frase debajo. */
export function partirAviso(texto: string): { titulo: string; detalle: string | null; terminada: boolean } {
  const sinDueno = /^(Quedaron piezas sin dueño): (.+)$/.exec(texto);
  // La escena de la jarra azul ya pintada solo acompaña a un aviso que habla de una jarra terminada.
  if (sinDueno) return { titulo: sinDueno[1], detalle: sinDueno[2], terminada: sinDueno[2].startsWith("Jarra") };
  if (texto.length <= 40) return { titulo: texto, detalle: null, terminada: texto === "Tu jarra está lista" };
  const titulo = texto.startsWith("Se rompieron") ? "Tu lugar se quedó sin pieza"
    : texto.startsWith("Ya tienes lugar") ? "Ya tienes lugar"
    : /quedó libre/.test(texto) ? "Tu lugar quedó libre"
    : "Aviso del taller";
  return { titulo, detalle: texto, terminada: false };
}

/**
 * El enlace que la persona guarda. Lleva la pieza que pidió: quien aún no tiene lugar no la recibe en sus avisos,
 * y sin ella otro navegador no sabría si el taller es de ejemplo.
 */
export const enlaceDeAvisos = (clave: string, piezaId: number): string => `/avisos/${clave}?de=${piezaId}`;

export function piezaDelEnlace(consulta: string): number | null {
  const id = Number(new URLSearchParams(consulta).get("de"));
  return idValido(id) ? id : null;
}
