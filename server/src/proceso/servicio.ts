import { citaExiste } from "../../../shared/reglas/reglas.js";
import { ErrorDeIa } from "../ia/interfaces.js";
import type { Ia } from "../ia/interfaces.js";
import type { AlmacenProcesos, Biblioteca, Cambio, PasoDeProceso, Proceso } from "./almacen.js";
import type { Dibujante } from "./dibujos.js";
import { ErrorProceso } from "./errores.js";
import { componentesPara, escenaPorDefecto, escenaValida, idDePaso, idsDePasos, MAXIMO_PASOS } from "./escenas.js";

export type Dependencias = {
  almacen: AlmacenProcesos;
  biblioteca: Biblioteca;
  /** null: la IA está apagada y el flujo se completa a mano. */
  ia: Ia | null;
  /** true si el motor activo es el de respuestas grabadas: la pantalla lo dice. */
  grabada: boolean;
  /** Manda a dibujar lo que falta. Sin él, las escenas se quedan con sus sustitutos. */
  dibujante?: Dibujante;
  /** Busca preguntas con fuente para el proceso ya generado. */
  preguntar?: (procesoId: number) => Promise<unknown>;
};

/** Tope del relato: el mismo que el texto de una transcripción. */
export const MAXIMO_RELATO = 5000;
const MINIMO_PASOS_PARA_APROBAR = 2;
const noExiste = () => new ErrorProceso("no-encontrado", 404, "No existe ese proceso. Revisa el enlace.");

/** Un proceso que lleva generando demasiado tiempo (lo dice el almacén) se trata como borrador: se completa a mano. */
export function vigente(p: Proceso): Proceso {
  return p.vencido ? { ...p, estado: "borrador", pasos: [], vencido: false } : p;
}

/** Lee bloqueado, aplica `aplicar` (pura, puede lanzar ErrorProceso) y guarda todo en una transacción. */
async function cambiar(d: Dependencias, id: number, aplicar: (p: Proceso) => Cambio): Promise<Proceso> {
  const guardado = await d.almacen.modificar(id, (actual) => aplicar(vigente(actual)));
  if (!guardado) throw noExiste();
  return guardado;
}

/** Un proceso aprobado se congela; uno que se genera todavía no se toca. */
const soloEditable = (proceso: Proceso) => {
  if (proceso.estado === "aprobado")
    throw new ErrorProceso("proceso-aprobado", 409, "Este proceso ya está aprobado y no se edita.");
  if (proceso.estado === "generando")
    throw new ErrorProceso("todavia-generando", 409, "El proceso se está generando. Espera a que termine.");
};

/** Regla A7: una frase que no está en el relato no entra, ni al generar ni a mano. */
const citaDelRelato = (cita: string, relato: string) => {
  if (!citaExiste(cita, relato))
    throw new ErrorProceso(
      "cita-no-esta-en-el-relato",
      400,
      "Esa frase no está en el relato. Copia una parte que sí se haya dicho.",
    );
};

/** Crea el proceso en `generando` y devuelve enseguida: la IA trabaja después, en `generarProceso`. */
export async function crearProceso(d: Dependencias, { piezaId, relato }: { piezaId: number; relato: string }): Promise<Proceso> {
  const texto = relato.trim();
  if (!texto) throw new ErrorProceso("relato-vacio", 400, "Escribe el relato de cómo se hace la pieza.");
  if (texto.length > MAXIMO_RELATO)
    throw new ErrorProceso("relato-demasiado-largo", 400, `El relato pasa de ${MAXIMO_RELATO} caracteres. Divídelo en dos.`);
  return d.almacen.crear(piezaId, texto);
}

/**
 * Pasa el relato a pasos y escenas. Si la IA está apagada o no responde (error de IA), el proceso queda en
 * borrador sin pasos y la persona los agrega a mano. Cualquier otro fallo NO guarda nada: el proceso sigue en
 * `generando` y, pasado el tiempo de vencimiento, pasa a borrador. Nunca rellena lo que la persona no dijo.
 */
export async function generarProceso(d: Dependencias, id: number): Promise<void> {
  const inicial = await leerProceso(d, id);
  if (!inicial) throw noExiste();
  if (inicial.estado !== "generando") return;

  let propuestos: { titulo: string; cita: string; duracionDicha: string | null }[] = [];
  if (d.ia) {
    try {
      propuestos = (await d.ia.extraerPasos({ relato: inicial.relato })).datos.pasos;
    } catch (e) {
      if (!(e instanceof ErrorDeIa)) throw e;
    }
  }

  const validos = propuestos.filter((p) => citaExiste(p.cita, inicial.relato));
  const descartados = propuestos.filter((p) => !validos.includes(p));
  const preguntas = descartados.map(
    (p) => `No encontramos en el relato la frase para "${p.titulo}". ¿Qué se hace en ese paso? Corrígelo o quítalo.`,
  );
  const ids = idsDePasos(validos.map((p) => p.titulo));
  const pasos: PasoDeProceso[] = validos.slice(0, MAXIMO_PASOS).map((p, i) => ({
    id: ids[i],
    orden: i,
    titulo: p.titulo,
    cita: p.cita,
    duracionDicha: p.duracionDicha,
    reservado: false,
    escena: escenaPorDefecto(),
  }));

  if (d.ia && pasos.length) {
    try {
      const biblioteca = await d.biblioteca.aprobados(inicial.piezaId);
      const tipos = new Map(biblioteca.map((b) => [b.slug, b.tipo] as const));
      const { datos } = await d.ia.dirigirEscenas({
        pasos: pasos.map(({ id: pid, titulo, cita }) => ({ id: pid, titulo, cita })),
        componentes: componentesPara(pasos, biblioteca),
      });
      const porPaso = new Map(datos.escenas.map((e) => [e.pasoId, e.escena]));
      for (const paso of pasos) {
        const escena = porPaso.get(paso.id);
        if (escena && escenaValida(escena, tipos)) paso.escena = escena;
      }
    } catch (e) {
      if (!(e instanceof ErrorDeIa)) throw e;
    }
  }

  await cambiar(d, id, (p) => {
    // Si el proceso ya no está generando (venció o se aprobó), no se pisa.
    if (p.estado !== "generando") return { proceso: p };
    return { proceso: { ...p, estado: "borrador", pasos }, preguntasNuevas: preguntas };
  });
}

/**
 * El camino completo tras recibir un relato: pasos y escenas, y después, sin que nadie espere, las preguntas con
 * fuente y los dibujos que faltan. Si uno de los dos falla, el otro sigue y el proceso queda como está.
 */
export async function generarYCompletar(d: Dependencias, id: number): Promise<void> {
  await generarProceso(d, id);
  const proceso = await leerProceso(d, id);
  if (proceso?.estado !== "borrador" || !proceso.pasos.length) return;
  const partes = await Promise.allSettled([d.preguntar?.(id), dibujarFaltantes(d, proceso)]);
  for (const r of partes)
    if (r.status === "rejected") console.error(`El proceso ${id} quedó sin completar:`, r.reason instanceof Error ? r.reason.message : r.reason);
}

/** Encarga y hace los dibujos que faltan. Llamarla de más no encarga ni paga dos veces. */
export async function dibujarFaltantes(d: Dependencias, proceso: Proceso): Promise<void> {
  await d.dibujante?.encargar(proceso);
  await d.dibujante?.avanzar();
}

export async function leerProceso(d: Dependencias, id: number): Promise<Proceso | null> {
  const p = await d.almacen.leer(id);
  return p ? vigente(p) : null;
}

/** Con la IA apagada, la persona agrega cada paso con su frase del relato. Va al final. */
export async function agregarPaso(d: Dependencias, id: number, { titulo, cita }: { titulo: string; cita: string }): Promise<void> {
  await cambiar(d, id, (p) => {
    soloEditable(p);
    citaDelRelato(cita, p.relato);
    if (p.pasos.length >= MAXIMO_PASOS)
      throw new ErrorProceso("demasiados-pasos", 409, `Un proceso admite ${MAXIMO_PASOS} pasos como máximo.`);
    const ocupados = new Set(p.pasos.map((x) => x.id));
    const nuevo: PasoDeProceso = {
      id: idDePaso(titulo, ocupados),
      orden: p.pasos.length,
      titulo,
      cita,
      duracionDicha: null,
      reservado: false,
      escena: escenaPorDefecto(),
    };
    return { proceso: { ...p, pasos: [...p.pasos, nuevo] } };
  });
}

export type CambiosPaso = Partial<Pick<PasoDeProceso, "titulo" | "cita" | "duracionDicha" | "reservado">> & {
  /** Posición nueva, desde 0. */
  orden?: number;
  quitar?: boolean;
};

/** Corrige, reordena, reserva o quita un paso. Solo mientras el proceso no esté aprobado. */
export async function editarPaso(d: Dependencias, id: number, pasoId: string, cambios: CambiosPaso): Promise<void> {
  await cambiar(d, id, (p) => {
    soloEditable(p);
    const existente = p.pasos.find((x) => x.id === pasoId);
    if (!existente) throw new ErrorProceso("paso-no-existe", 404, "Ese paso no está en el proceso.");
    if (cambios.cita !== undefined) citaDelRelato(cambios.cita, p.relato);

    const actual: PasoDeProceso = {
      ...existente,
      ...(cambios.titulo !== undefined ? { titulo: cambios.titulo } : {}),
      ...(cambios.cita !== undefined ? { cita: cambios.cita } : {}),
      ...(cambios.duracionDicha !== undefined ? { duracionDicha: cambios.duracionDicha } : {}),
      ...(cambios.reservado !== undefined ? { reservado: cambios.reservado } : {}),
    };
    let pasos = p.pasos.map((x) => (x.id === pasoId ? actual : x));
    if (cambios.orden !== undefined || cambios.quitar) {
      pasos = pasos.filter((x) => x.id !== pasoId);
      if (!cambios.quitar) {
        const destino = Math.min(Math.max(cambios.orden ?? 0, 0), pasos.length);
        pasos.splice(destino, 0, actual);
      }
      pasos = pasos.map((x, i) => ({ ...x, orden: i }));
    }
    return { proceso: { ...p, pasos } };
  });
}

export async function aprobarProceso(d: Dependencias, id: number): Promise<void> {
  await cambiar(d, id, (p) => {
    if (p.estado === "aprobado") return { proceso: p };
    soloEditable(p);
    if (p.pasos.length < MINIMO_PASOS_PARA_APROBAR)
      throw new ErrorProceso("pocos-pasos", 409, `Un proceso necesita al menos ${MINIMO_PASOS_PARA_APROBAR} pasos para aprobarse.`);
    return { proceso: { ...p, estado: "aprobado" } };
  });
}
