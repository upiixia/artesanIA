import type { Pedir } from "./logica";

/** Lo que devuelve GET /api/piezas/:id (rutas/piezas.ts, vistaPieza). Sin costo ni lo que le queda a la maestra. */
export type PasoApi = { id: string; titulo: string | null; cita: string | null; duracionDicha: string | null; reservado: boolean };
export type PiezaApi = {
  id: number;
  nombre: string;
  color: string;
  precio: number;
  alturaCm: number;
  existencias: number;
  foto: string | null;
  glb: string | null;
  etiquetaModelo: string | null;
  taller: { nombre: string; oficio: string; localidad: string; ficticio: boolean };
  proceso: { id: number; version: number; pasos: PasoApi[] } | null;
  lote: {
    id: number;
    pasoLimite: string | null;
    lugares: { total: number; guardados: number; paraApartar: number; apartados: number; disponibles: number };
  } | null;
};

/** Lo que devuelve POST /api/espacios: una copia de la demo con sus claves. */
export type EspacioApi = {
  espacio: { clave: string; venceEn: string };
  piezas: { id: number; nombre: string }[];
  lotes: { id: number; piezaId: number }[];
};

/** Un pedido JSON al servidor del mismo origen. Devuelve el estado y el cuerpo, con error de red como excepción. */
export const pedirApi: Pedir = async (ruta, { metodo, cuerpo, cabeceras }) => {
  const r = await fetch(ruta, {
    method: metodo,
    cache: "no-store",
    headers: { ...(cuerpo !== undefined ? { "Content-Type": "application/json" } : {}), ...cabeceras },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const json: unknown = await r.json().catch(() => null);
  return { status: r.status, cuerpo: json };
};

/** Una llave por toque (UUID v4). Sin crypto.randomUUID (solo en contexto seguro), se arma con getRandomValues. */
export function nuevaLlave(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
