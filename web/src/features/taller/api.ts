import { pedidoDeEvento, type Accion, type Cuentas, type Lote } from "./logica";

/** Lo que GET /api/lotes/:id devuelve con la clave del taller. */
export type LoteVista = Lote & {
  pieza: { nombre: string; precio: number; alturaCm: number };
  ultimaNoticia: string | null;
  cuentas?: Cuentas;
};

/** Error que se muestra tal cual: el servidor ya dice qué hacer. */
export class ErrorDelTaller extends Error {}

async function pedir(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new ErrorDelTaller("No pudimos conectar con el taller. Revisa tu conexión y vuelve a intentarlo.");
  }
}

async function errorDeRespuesta(r: Response): Promise<ErrorDelTaller> {
  const cuerpo = (await r.json().catch(() => null)) as { error?: { mensaje?: string } } | null;
  return new ErrorDelTaller(cuerpo?.error?.mensaje ?? "El taller no respondió como esperábamos. Vuelve a intentarlo.");
}

export async function cargarLote(id: number, clave: string): Promise<LoteVista> {
  const r = await pedir(`/api/lotes/${id}`, { headers: { "x-clave-maestro": clave }, cache: "no-store" });
  if (!r.ok) throw await errorDeRespuesta(r);
  return (await r.json()) as LoteVista;
}

/** Manda un aviso. La llave viene de quien toca: un reintento usa la misma. */
export async function enviarAccion(id: number, clave: string, accion: Accion, llave: string): Promise<void> {
  const { url, init } = pedidoDeEvento(id, clave, accion, llave);
  const r = await pedir(url, init);
  if (!r.ok) throw await errorDeRespuesta(r);
}
