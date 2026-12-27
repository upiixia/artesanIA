import { ErrorDelTaller, type ComoSeDibujo, type Decidido, type Decision, type ProcesoVista } from "./logica";

/** La clave del taller va en la cabecera, nunca en la dirección. */
async function pedir<T>(url: string, clave: string, cuerpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, {
      cache: "no-store",
      headers: { "x-clave-maestro": clave, ...(cuerpo === undefined ? {} : { "content-type": "application/json" }) },
      ...(cuerpo === undefined ? {} : { method: "POST", body: JSON.stringify(cuerpo) }),
    });
  } catch {
    throw new ErrorDelTaller("No pudimos conectar con el taller. Revisa tu conexión y vuelve a intentarlo.");
  }
  const json = (await r.json().catch(() => null)) as (T & { error?: { codigo?: string; mensaje?: string } }) | null;
  if (r.ok && json) return json;
  throw new ErrorDelTaller(json?.error?.mensaje ?? "El taller no respondió como esperábamos. Vuelve a intentarlo.", json?.error?.codigo);
}

export const cargarProceso = (id: number, clave: string) => pedir<ProcesoVista>(`/api/procesos/${id}`, clave);
export const cargarComoSeDibujo = (id: number, clave: string) => pedir<ComoSeDibujo>(`/api/procesos/${id}/como-se-dibujo`, clave);
export const decidir = async (id: number, clave: string, decision: Decision) =>
  (await pedir<{ componente: Decidido }>(`/api/componentes/${id}/decision`, clave, { decision })).componente;
