// Sin React: lo que se puede probar con node:test. La API es la de server/src/rutas/fotos.ts.

export const MAXIMO_BYTES = 10 * 1024 * 1024;
export const TIPOS = ["image/jpeg", "image/png", "image/webp"];

export type FotoDeAviso = { eventoId: number; pasoId: string; url: string; fecha: string; subidaEn: string };

const fechaLarga = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" });
/** "12 de diciembre", con el día que era en México. */
export const fechaDeFoto = (iso: string) => fechaLarga.format(new Date(iso));

/** Cambiar la foto no cambia su dirección: la hora de subida obliga a pedir la nueva. */
export const direccionDeFoto = (foto: FotoDeAviso) => `${foto.url}?v=${encodeURIComponent(foto.subidaEn)}`;

/** Quién ve la foto del paso que la maestra tiene a la vista. Un paso reservado todavía no lo ve el público. */
export const textoDeQuienLaVe = (reservado: boolean): string => (reservado ? "Todavía no la ve el público: se verá cuando el paso se abra." : "La foto que ve quien apartó.");

/** La foto más reciente de un paso, o null. */
export function ultimaDelPaso(fotos: readonly FotoDeAviso[], pasoId: string | null): FotoDeAviso | null {
  return fotos
    .filter((f) => f.pasoId === pasoId)
    .reduce<FotoDeAviso | null>((ultima, f) => (!ultima || f.fecha > ultima.fecha || (f.fecha === ultima.fecha && f.eventoId > ultima.eventoId) ? f : ultima), null);
}

const MUY_GRANDE = "La foto pesa más de 10 MB. Tómala en menor tamaño o recórtala.";
const NO_ES_FOTO = "Ese archivo no es una foto que podamos usar. Elige una imagen JPG, PNG o WebP.";

/** Lo que se puede saber antes de mandar. null: se puede mandar (el taller vuelve a revisar). */
export function revisarArchivo({ type, size }: { type: string; size: number }): string | null {
  if (type && !TIPOS.includes(type)) return NO_ES_FOTO;
  return size > MAXIMO_BYTES ? MUY_GRANDE : null;
}

const ERRORES: Record<number, string> = {
  401: "Entra con la clave del taller para guardar la foto.",
  403: "Esa clave no es la de este taller.",
  404: "Ese aviso ya no está en el lote. Recarga la página.",
  409: "Ese aviso se anuló. Agrega la foto a un aviso vigente.",
  413: MUY_GRANDE,
  415: NO_ES_FOTO,
  429: "Se guardaron muchas fotos seguidas. Espera un minuto y vuelve a intentarlo.",
};
export const mensajeDeError = (estado: number) => ERRORES[estado] ?? "No pudimos guardar la foto. Vuelve a intentarlo.";

export function pedidoDeSubida(loteId: number, eventoId: number, clave: string, archivo: File): { url: string; init: RequestInit } {
  return {
    url: `/api/lotes/${loteId}/eventos/${eventoId}/foto`,
    // El archivo va tal cual: ni JSON ni formulario. Sin tipo, el taller lo reconoce por sus bytes.
    init: { method: "POST", headers: { "x-clave-maestro": clave, "content-type": archivo.type || "application/octet-stream" }, body: archivo },
  };
}

export type Deps = {
  pedir: (url: string, init?: RequestInit) => Promise<Response>;
  crear: (bytes: Blob) => string;
  liberar: (url: string) => void;
};
const DEL_NAVEGADOR: Deps = {
  pedir: (url, init) => fetch(url, init),
  crear: (bytes) => URL.createObjectURL(bytes),
  liberar: (url) => URL.revokeObjectURL(url),
};

/** Un <img> no manda cabeceras: con clave, la foto se trae por fetch. Devuelve cómo soltarla. */
export function cargarFotoConClave(url: string, clave: string, alTener: (url: string | null) => void, deps: Deps = DEL_NAVEGADOR): () => void {
  let suelta = false;
  let creada: string | null = null;
  deps
    .pedir(url, { headers: { "x-clave-maestro": clave }, cache: "no-store" })
    .then(async (r) => (r.ok ? r.blob() : null))
    .then((bytes) => {
      if (suelta || !bytes) return;
      creada = deps.crear(bytes);
      alTener(creada);
    })
    .catch(() => undefined); // sin foto se queda el dibujo
  return () => {
    suelta = true;
    if (creada) deps.liberar(creada);
  };
}
