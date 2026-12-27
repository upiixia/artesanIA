import type { GeneradorDePreguntas, Salida } from "../ia/interfaces.js";
import { FuenteSchema, type Fuente, type Fuentes } from "../mcp/fuentes.js";
import type { AlmacenPreguntas, Nueva, Pregunta } from "./almacen.js";

export const MAXIMO_PREGUNTAS = 3;
/** Lo que cabe en las columnas de `preguntas` (001-tablas). Un enlace más largo no se corta: se descarta. */
const LARGO_TITULO = 200;
const LARGO_URL = 500;
/** Procesos de los que se recuerdan las fuentes consultadas. */
const MAXIMO_RECORDADOS = 500;

export type Dependencias = {
  almacen: AlmacenPreguntas;
  /** null: el MCP está apagado. */
  fuentes: Fuentes | null;
  /** null: la IA está apagada. */
  ia: GeneradorDePreguntas | null;
};

export type FuenteConsultada = Pick<Fuente, "titulo" | "url">;

export type ServicioPreguntas = {
  almacen: AlmacenPreguntas;
  /** Busca, pregunta y guarda. Nunca lanza: si algo falla no hay preguntas y el flujo sigue. */
  generarParaProceso(procesoId: number): Promise<Pregunta[]>;
  /** Las fuentes sobre el oficio. No vuelve a buscar: preguntar por ellas no gasta nada. */
  fuentesDe(procesoId: number): Promise<FuenteConsultada[]>;
};

const normalizar = (texto: string) =>
  texto.normalize("NFD").toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();

const recortar = (texto: string, largo: number) => Array.from(texto).slice(0, largo).join("");

/** Sin signos de marca en el texto ajeno, ninguna página puede cerrar su etiqueta ni abrir otra. */
const delimitar = (fuentes: Fuente[]) =>
  fuentes
    .map((f) => `<pagina url="${f.url}">\n${`${f.titulo}\n${f.extracto}`.replace(/[<>]/g, " ")}\n</pagina>`)
    .join("\n");

const cuantasConFuente = (preguntas: Pregunta[], procesoId: number) =>
  preguntas.filter((p) => p.procesoId === procesoId && p.fuenteUrl !== null).length;

/**
 * De lo que propuso la IA entra solo: una pregunta (no una afirmación), con un enlace que devolvió la búsqueda,
 * que no esté ya hecha a este proceso ni contestada o saltada en la pieza, hasta completar el máximo.
 */
function elegir(
  propuestas: Salida<"generar-preguntas">["preguntas"],
  fuentes: Fuente[],
  dePieza: Pregunta[],
  procesoId: number,
): Nueva[] {
  const porUrl = new Map(fuentes.map((f) => [f.url, f]));
  const cerradas = dePieza.filter((p) => p.estado !== "pendiente");
  const textos = new Set(
    [...cerradas, ...dePieza.filter((p) => p.procesoId === procesoId)].map((p) => normalizar(p.texto)),
  );
  // Con otras palabras sería la misma pregunta: de una fuente ya contestada no se vuelve a preguntar.
  const urlsCerradas = new Set(cerradas.map((p) => p.fuenteUrl));
  const cupo = Math.max(0, MAXIMO_PREGUNTAS - cuantasConFuente(dePieza, procesoId));

  const nuevas: Nueva[] = [];
  for (const { texto, url } of propuestas) {
    if (nuevas.length >= cupo) break;
    const fuente = porUrl.get(url);
    const clave = normalizar(texto);
    if (!fuente || urlsCerradas.has(url) || !texto.endsWith("?") || textos.has(clave)) continue;
    textos.add(clave);
    nuevas.push({ texto, fuenteTitulo: recortar(fuente.titulo, LARGO_TITULO), fuenteUrl: fuente.url });
  }
  return nuevas;
}

/** Solo lo que valida: enlaces http o https, que quepan y que no rompan la etiqueta. */
const utiles = (fuentes: Fuente[]) =>
  fuentes.filter((f) => FuenteSchema.safeParse(f).success && f.url.length <= LARGO_URL && !/["<>\s]/.test(f.url));

export function crearServicioPreguntas(d: Dependencias): ServicioPreguntas {
  const consultadas = new Map<number, FuenteConsultada[]>();

  async function generar(procesoId: number): Promise<Pregunta[]> {
    if (!d.fuentes || !d.ia) return [];
    const proceso = await d.almacen.contexto(procesoId);
    if (!proceso) return [];
    const antes = await d.almacen.deLaPieza(proceso.piezaId);
    if (cuantasConFuente(antes, procesoId) >= MAXIMO_PREGUNTAS) return [];

    // A la búsqueda solo salen oficio, técnica y localidad. No hay columna de técnica: va el oficio.
    const oficio = recortar(proceso.oficio, 100);
    const respuesta = await d.fuentes.buscar({ oficio, tecnica: oficio, localidad: recortar(proceso.localidad, 100) });
    const fuentes = utiles(respuesta.fuentes);
    if (!fuentes.length) return [];
    if (consultadas.size >= MAXIMO_RECORDADOS) consultadas.delete(consultadas.keys().next().value!);
    consultadas.set(procesoId, fuentes.map(({ titulo, url }) => ({ titulo, url })));

    const { datos } = await d.ia.generarPreguntas({
      relato: proceso.relato,
      dichos: proceso.pasos,
      paginas: delimitar(fuentes),
      yaPreguntadas: antes.map((p) => p.texto),
    });
    return d.almacen.agregar(procesoId, (dePieza) => elegir(datos.preguntas, fuentes, dePieza, procesoId));
  }

  return {
    almacen: d.almacen,

    async generarParaProceso(procesoId) {
      try {
        return await generar(procesoId);
      } catch (e) {
        // Solo qué fue: el mensaje de una base de datos puede traer lo que dijo la persona.
        const { code, name } = (e ?? {}) as { code?: string; name?: string };
        console.error(`Sin preguntas para el proceso ${procesoId}: ${code ?? name ?? "error"}`);
        return [];
      }
    },

    async fuentesDe(procesoId) {
      const dePreguntas = (await d.almacen.deProceso(procesoId)).flatMap((p) =>
        p.fuenteUrl ? [{ titulo: p.fuenteTitulo ?? p.fuenteUrl, url: p.fuenteUrl }] : [],
      );
      const unicas = new Map([...(consultadas.get(procesoId) ?? []), ...dePreguntas].map((f) => [f.url, f]));
      return [...unicas.values()];
    },
  };
}
