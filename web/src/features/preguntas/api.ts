import { ErrorDelTaller, type Fuente, type Pregunta, type Respuesta } from "./logica";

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

export const cargarPreguntas = async (procesoId: number, clave: string) =>
  (await pedir<{ preguntas: Pregunta[] }>(`/api/procesos/${procesoId}/preguntas`, clave)).preguntas;

export const cargarFuentes = (procesoId: number, clave: string) =>
  pedir<{ titulo: string; fuentes: Fuente[] }>(`/api/procesos/${procesoId}/fuentes`, clave);

export const responder = (preguntaId: number, clave: string, respuesta: Respuesta) =>
  pedir<{ pregunta: Pregunta }>(`/api/preguntas/${preguntaId}/respuesta`, clave, respuesta);
