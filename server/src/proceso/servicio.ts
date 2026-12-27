import { citaExiste } from "../../../shared/reglas/reglas.js";
import { ErrorDeIa } from "../ia/interfaces.js";
import type { Ia } from "../ia/interfaces.js";
import type { AlmacenProcesos, Biblioteca, PasoDeProceso, Proceso } from "./almacen.js";
import { ErrorProceso } from "./errores.js";
import { componentesPara, escenaPorDefecto, escenaValida, idDePaso, idsDePasos, MAXIMO_PASOS } from "./escenas.js";

export type Dependencias = {
  almacen: AlmacenProcesos;
  biblioteca: Biblioteca;
  /** null: la IA está apagada y el flujo se completa a mano. */
  ia: Ia | null;
};

/** Tope del relato: el mismo que el texto de una transcripción. */
export const MAXIMO_RELATO = 5000;
const MINIMO_PASOS_PARA_APROBAR = 2;

const cargar = async (d: Dependencias, id: number): Promise<Proceso> => {
  const proceso = await d.almacen.leer(id);
  if (!proceso) throw new ErrorProceso("no-encontrado", 404, "No existe ese proceso. Revisa el enlace.");
  return proceso;
};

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
 * Pasa el relato a pasos y escenas. Si la IA está apagada o no responde, el proceso queda en borrador sin pasos:
 * la persona los agrega a mano. Nunca rellena lo que la persona no dijo. Cada frase descartada deja una pregunta.
 */
export async function generarProceso(d: Dependencias, id: number): Promise<void> {
  const proceso = await cargar(d, id);
  if (proceso.estado !== "generando") return;
  try {
    let propuestos: { titulo: string; cita: string; duracionDicha: string | null }[] = [];
    if (d.ia) {
      try {
        propuestos = (await d.ia.extraerPasos({ relato: proceso.relato })).datos.pasos;
      } catch (e) {
        if (!(e instanceof ErrorDeIa)) throw e;
      }
    }

    const validos = propuestos.filter((p) => citaExiste(p.cita, proceso.relato));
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
        const biblioteca = await d.biblioteca.aprobados(proceso.piezaId);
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

    await d.almacen.guardar({ ...proceso, estado: "borrador", pasos }, preguntas);
  } catch (e) {
    // Un fallo que no es de la IA no puede dejar el proceso generando para siempre.
    await d.almacen.guardar({ ...proceso, estado: "borrador", pasos: [] });
    throw e;
  }
}

export async function leerProceso(d: Dependencias, id: number): Promise<Proceso | null> {
  return d.almacen.leer(id);
}

/** Con la IA apagada, la persona agrega cada paso con su frase del relato. Va al final. */
export async function agregarPaso(d: Dependencias, id: number, { titulo, cita }: { titulo: string; cita: string }): Promise<void> {
  const proceso = await cargar(d, id);
  soloEditable(proceso);
  citaDelRelato(cita, proceso.relato);
  if (proceso.pasos.length >= MAXIMO_PASOS)
    throw new ErrorProceso("demasiados-pasos", 409, `Un proceso admite ${MAXIMO_PASOS} pasos como máximo.`);
  const ocupados = new Set(proceso.pasos.map((p) => p.id));
  proceso.pasos.push({
    id: idDePaso(titulo, ocupados),
    orden: proceso.pasos.length,
    titulo,
    cita,
    duracionDicha: null,
    reservado: false,
    escena: escenaPorDefecto(),
  });
  await d.almacen.guardar(proceso);
}

export type CambiosPaso = Partial<Pick<PasoDeProceso, "titulo" | "cita" | "duracionDicha" | "reservado">> & {
  /** Posición nueva, desde 0. */
  orden?: number;
  quitar?: boolean;
};

/** Corrige, reordena, reserva o quita un paso. Solo mientras el proceso no esté aprobado. */
export async function editarPaso(d: Dependencias, id: number, pasoId: string, cambios: CambiosPaso): Promise<void> {
  const proceso = await cargar(d, id);
  soloEditable(proceso);
  const actual = proceso.pasos.find((p) => p.id === pasoId);
  if (!actual) throw new ErrorProceso("paso-no-existe", 404, "Ese paso no está en el proceso.");

  if (cambios.cita !== undefined) citaDelRelato(cambios.cita, proceso.relato);
  if (cambios.titulo !== undefined) actual.titulo = cambios.titulo;
  if (cambios.cita !== undefined) actual.cita = cambios.cita;
  if (cambios.duracionDicha !== undefined) actual.duracionDicha = cambios.duracionDicha;
  if (cambios.reservado !== undefined) actual.reservado = cambios.reservado;

  let pasos = proceso.pasos;
  if (cambios.orden !== undefined || cambios.quitar) {
    pasos = pasos.filter((p) => p.id !== pasoId);
    if (!cambios.quitar) {
      const destino = Math.min(Math.max(cambios.orden ?? 0, 0), pasos.length);
      pasos.splice(destino, 0, actual);
    }
    pasos = pasos.map((p, i) => ({ ...p, orden: i }));
  }
  await d.almacen.guardar({ ...proceso, pasos });
}

export async function aprobarProceso(d: Dependencias, id: number): Promise<void> {
  const proceso = await cargar(d, id);
  if (proceso.estado === "aprobado") return;
  soloEditable(proceso);
  if (proceso.pasos.length < MINIMO_PASOS_PARA_APROBAR)
    throw new ErrorProceso("pocos-pasos", 409, `Un proceso necesita al menos ${MINIMO_PASOS_PARA_APROBAR} pasos para aprobarse.`);
  await d.almacen.guardar({ ...proceso, estado: "aprobado" });
}
