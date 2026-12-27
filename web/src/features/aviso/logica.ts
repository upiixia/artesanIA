// Avisar con voz o texto: qué se pide al taller y cuándo. Sin React: se prueba con un taller de mentira.
// Regla: entender el aviso nunca registra nada. Solo `confirmar` llama a POST /api/lotes/:id/eventos.

export type Pedir = (url: string, init?: RequestInit) => Promise<Response>;
export type Propuesta = { pasoId: string; titulo: string; tipo: "empezo" | "termino" };
export type Botones = { tipo: "cargando" } | { tipo: "listo"; propuesta: Propuesta | null } | { tipo: "error"; mensaje: string };
export type Estado =
  | { fase: "escribiendo"; error?: string }
  | { fase: "entendiendo" }
  | { fase: "preguntando"; propuesta: Propuesta; pregunta: string; grabada: boolean; llave: string; enviando: boolean; error?: string; sinReintento?: boolean }
  | { fase: "sin-propuesta"; pregunta: string; grabada: boolean; botones: Botones }
  | { fase: "sin-ia"; mensaje: string; botones: Botones }
  | { fase: "avisado"; mensaje: string };
/** Lo que se usa de GET /api/lotes/:id. `numero` es el paso actual contando desde 1; 0 si no ha empezado. */
export type LoteParaBotones = { pasos: { id: string | null; titulo: string | null }[]; punto: { estado: string; numero: number } };

/** El máximo que acepta el servidor. */
export const MAXIMO_LETRAS = 500;

const SIN_CONEXION = "No hay conexión con el taller. Revisa tu internet y vuelve a intentarlo.";
const SIN_RESPUESTA = "El taller no respondió como esperábamos. Vuelve a intentarlo.";

export const preguntaDe = (p: Propuesta) => `¿${p.tipo === "empezo" ? "Empezó" : "Terminó"} el paso «${p.titulo}»?`;

/** Lo mismo que ofrecen los botones de Mi taller: terminar el paso en curso o empezar el que sigue. */
export function botonDeSiempre({ pasos, punto }: LoteParaBotones): Propuesta | null {
  if (punto.estado === "lista") return null;
  const enCurso = punto.estado === "en-curso";
  const paso = pasos[enCurso ? punto.numero - 1 : punto.numero];
  if (!paso?.id || !paso.titulo) return null;
  return { pasoId: paso.id, titulo: paso.titulo, tipo: enCurso ? "termino" : "empezo" };
}

/** Llave nueva por intento. getRandomValues también existe en http dentro de la red del salón. */
export function llaveNueva(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Para confirmar sabiendo de qué lote se habla: "Lote de jarra azul · paso 3 de 7". */
export function resumenDelLote({ pieza, punto }: { pieza: { nombre: string }; punto: { estado: string; numero: number; total: number } }): string {
  const { estado, numero, total } = punto;
  const donde =
    estado === "lista" ? "ya está lista"
    : estado === "en-curso" ? `paso ${numero} de ${total}`
    : numero === 0 ? "todavía no empieza"
    : `terminó el paso ${numero} de ${total}`;
  return `Lote de ${pieza.nombre.toLowerCase()} · ${donde}`;
}

type Cuerpo = { error?: { codigo?: string; mensaje?: string } } & Record<string, unknown>;

export type Opciones = {
  loteId: number;
  claveMaestro: string;
  pedir: Pedir;
  nuevaLlave: () => string;
  alCambiar: (estado: Estado) => void;
  alConfirmar?: () => void;
};

export function crearAviso({ loteId, claveMaestro, pedir, nuevaLlave, alCambiar, alConfirmar }: Opciones) {
  let estado: Estado = { fase: "escribiendo" };
  // Cada aviso nuevo sube la vuelta: lo que conteste después de una vuelta vieja ya no cuenta.
  let vuelta = 0;
  const pasar = (nuevo: Estado) => {
    estado = nuevo;
    alCambiar(nuevo);
  };

  /** null: no hubo conexión. */
  async function llamar(url: string, init: RequestInit) {
    try {
      const r = await pedir(url, init);
      const cuerpo = (await r.json().catch(() => null)) as Cuerpo | null;
      return { ok: r.ok && cuerpo !== null, estado: r.status, cuerpo };
    } catch {
      return null;
    }
  }
  const publicar = (ruta: string, cuerpo: unknown, extra: Record<string, string> = {}) =>
    llamar(`/api/lotes/${loteId}/${ruta}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-clave-maestro": claveMaestro, ...extra },
      body: JSON.stringify(cuerpo),
    });

  const preguntar = (propuesta: Propuesta, pregunta: string, grabada: boolean) =>
    pasar({ fase: "preguntando", propuesta, pregunta, grabada, llave: nuevaLlave(), enviando: false });

  async function cargarBotones() {
    if (estado.fase !== "sin-ia" && estado.fase !== "sin-propuesta") return;
    const mia = vuelta;
    const base = estado;
    pasar({ ...base, botones: { tipo: "cargando" } });
    const r = await llamar(`/api/lotes/${loteId}`, { headers: { "x-clave-maestro": claveMaestro }, cache: "no-store" });
    if (mia !== vuelta) return;
    pasar({
      ...base,
      botones: r?.ok
        ? { tipo: "listo", propuesta: botonDeSiempre(r.cuerpo as unknown as LoteParaBotones) }
        : { tipo: "error", mensaje: r?.cuerpo?.error?.mensaje ?? (r ? SIN_RESPUESTA : SIN_CONEXION) },
    });
  }

  return {
    cargarBotones,
    async enviarTexto(texto: string) {
      if (estado.fase === "entendiendo" || (estado.fase === "preguntando" && estado.enviando)) return;
      const limpio = texto.trim();
      if (!limpio) return pasar({ fase: "escribiendo", error: "Primero escribe o graba qué hiciste." });
      if (limpio.length > MAXIMO_LETRAS)
        return pasar({ fase: "escribiendo", error: `Dilo más corto: ${MAXIMO_LETRAS} letras como máximo.` });
      const mia = ++vuelta;
      pasar({ fase: "entendiendo" });
      const r = await publicar("interpretar", { texto: limpio });
      if (mia !== vuelta) return;
      if (r?.cuerpo?.error?.codigo === "sin-interpretacion") {
        pasar({ fase: "sin-ia", mensaje: r.cuerpo.error.mensaje ?? "Ahora no se puede entender el aviso.", botones: { tipo: "cargando" } });
        return cargarBotones();
      }
      if (!r?.ok) return pasar({ fase: "escribiendo", error: r?.cuerpo?.error?.mensaje ?? (r ? SIN_RESPUESTA : SIN_CONEXION) });
      const { propuesta, pregunta, grabada } = r.cuerpo as unknown as { propuesta: Propuesta | null; pregunta: string; grabada: boolean };
      if (propuesta) return preguntar(propuesta, pregunta, grabada);
      pasar({ fase: "sin-propuesta", pregunta, grabada, botones: { tipo: "cargando" } });
      return cargarBotones();
    },
    elegirBoton() {
      if ((estado.fase !== "sin-ia" && estado.fase !== "sin-propuesta") || estado.botones.tipo !== "listo") return;
      const { propuesta } = estado.botones;
      if (propuesta) preguntar(propuesta, preguntaDe(propuesta), false);
    },
    async confirmar() {
      // El estado cambia antes de la primera espera: un segundo toque ya encuentra "enviando".
      if (estado.fase !== "preguntando" || estado.enviando || estado.sinReintento) return;
      const intento = { ...estado, enviando: true, error: undefined };
      pasar(intento);
      const { tipo, pasoId, titulo } = intento.propuesta;
      const r = await publicar("eventos", { tipo, pasoId }, { "idempotency-key": intento.llave });
      if (r?.ok) {
        pasar({ fase: "avisado", mensaje: `${tipo === "empezo" ? "Empezó" : "Terminó"} el paso «${titulo}».` });
        alConfirmar?.();
        return;
      }
      pasar({
        ...intento,
        enviando: false,
        error: r?.cuerpo?.error?.mensaje ?? (r ? SIN_RESPUESTA : SIN_CONEXION),
        // Una regla del taller que no deja: repetirlo daría lo mismo.
        sinReintento: r !== null && r.estado >= 400 && r.estado < 500 && r.estado !== 429,
      });
    },
    corregir() {
      if (estado.fase === "preguntando" && estado.enviando) return;
      vuelta++;
      pasar({ fase: "escribiendo" });
    },
  };
}
