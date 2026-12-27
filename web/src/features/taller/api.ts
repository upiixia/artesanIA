import type { FotoDeAviso } from "../foto-del-dia/logica";
import { ErrorDeRed, pedidoDeEvento, RechazoDelTaller, type Accion, type Cuentas, type Lote } from "./logica";

/** Lo que GET /api/lotes/:id devuelve con la clave del taller. */
export type LoteVista = Lote & {
  pieza: { nombre: string; precio: number; alturaCm: number };
  ultimaNoticia: string | null;
  cuentas?: Cuentas;
};

async function pedir(url: string, init?: RequestInit): Promise<Response> {
  try {
    const r = await fetch(url, init);
    // Un 5xx no dice que el taller rechazó nada: se trata como fallo de red (se puede reintentar).
    if (r.status >= 500) throw new ErrorDeRed("El taller no respondió. Revisa tu conexión y vuelve a intentarlo.");
    return r;
  } catch (e) {
    if (e instanceof ErrorDeRed) throw e;
    throw new ErrorDeRed("No pudimos conectar con el taller. Revisa tu conexión y vuelve a intentarlo.");
  }
}

async function rechazo(r: Response): Promise<RechazoDelTaller> {
  const cuerpo = (await r.json().catch(() => null)) as { error?: { mensaje?: string } } | null;
  return new RechazoDelTaller(cuerpo?.error?.mensaje ?? "El taller no respondió como esperábamos. Vuelve a intentarlo.");
}

export async function cargarLote(id: number, clave: string): Promise<LoteVista> {
  const r = await pedir(`/api/lotes/${id}`, { headers: { "x-clave-maestro": clave }, cache: "no-store" });
  if (!r.ok) throw await rechazo(r);
  return (await r.json()) as LoteVista;
}

/** Manda un aviso. La llave viene de quien toca: un reintento de red usa la misma. */
export async function enviarAccion(id: number, clave: string, accion: Accion, llave: string): Promise<void> {
  const { url, init } = pedidoDeEvento(id, clave, accion, llave);
  const r = await pedir(url, init);
  if (!r.ok) throw await rechazo(r);
}

/** Las fotos del lote. Con la clave del taller salen también las de pasos reservados. */
export async function cargarFotos(id: number, clave: string): Promise<FotoDeAviso[]> {
  const r = await pedir(`/api/lotes/${id}/fotos`, { headers: { "x-clave-maestro": clave }, cache: "no-store" });
  if (!r.ok) throw await rechazo(r);
  return ((await r.json()) as { fotos: FotoDeAviso[] }).fotos;
}
