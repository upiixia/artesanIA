import type { Componente, Escena } from "../../lib/motor/dibujar";

export type Estado = "borrador" | "aprobado" | "descartado";
export type Decision = "aprobar" | "descartar";
/** Lo que devuelve GET /api/procesos/:id/como-se-dibujo. */
export type DibujoNuevo = { id: number; slug: string; estado: Estado; sustituto: string | null; nuevo: boolean; dibujo: Componente };
export type ComoSeDibujo = { total: number; yaExistian: number; nuevos: number; dibujos: DibujoNuevo[] };
export type Decidido = { id: number; slug: string; estado: Estado };
export type PasoVista = { id: string; titulo: string; escena: Escena };
export type ProcesoVista = { estado: string; pasos: PasoVista[]; grabada: boolean };
export type Biblioteca = ReadonlyMap<string, Componente>;

/** Error que se muestra tal cual: el servidor ya dice qué hacer. */
export class ErrorDelTaller extends Error {
  constructor(mensaje: string, readonly codigo?: string) {
    super(mensaje);
  }
}
export const esDeClave = (e: unknown) =>
  e instanceof ErrorDelTaller && (e.codigo === "clave-incorrecta" || e.codigo === "falta-la-clave");

/** El dibujo con su decisión. Al aprobar un dibujo de otro, el servidor guarda una copia con otro número: cuenta el nombre. */
export const conDecision = (dibujos: DibujoNuevo[], { id, slug, estado }: Decidido): DibujoNuevo[] =>
  dibujos.map((d) => (d.slug === slug ? { ...d, id, estado } : d));

/** Con qué se pinta la escena: la biblioteca y solo lo aprobado. El reproductor cambia al sustituto en cuanto está. */
export const paraLaEscena = (biblioteca: Biblioteca, dibujos: DibujoNuevo[]): Biblioteca =>
  new Map([...biblioteca, ...dibujos.filter((d) => d.estado === "aprobado").map((d) => [d.slug, d.dibujo] as const)]);

export const pasoDe = (pasos: PasoVista[], slug: string) => pasos.find((p) => p.escena.faltantes.some((f) => f.slug === slug)) ?? null;

/** Lo que las escenas piden y todavía no tiene dibujo, con sus palabras y sin repetir. */
export function sinDibujo(pasos: PasoVista[], dibujos: DibujoNuevo[]): string[] {
  const hechos = new Set(dibujos.map((d) => d.slug));
  const faltan = new Map(pasos.flatMap((p) => p.escena.faltantes).filter((f) => !hechos.has(f.slug)).map((f) => [f.slug, f.descripcion]));
  return [...faltan.values()];
}

/** "De 14 dibujos, 12 ya existían y 2 se hicieron para esta pieza." Los números los cuenta el servidor. */
export function fraseComoSeDibujo({ total, yaExistian, nuevos }: Pick<ComoSeDibujo, "total" | "yaExistian" | "nuevos">): string {
  if (!total) return "Todavía no hay dibujos en esta pieza.";
  const de = total === 1 ? "De 1 dibujo" : `De ${total} dibujos`;
  if (!nuevos) return `${de}, ${yaExistian === 1 ? "ya existía" : "todos ya existían"}.`;
  return `${de}, ${yaExistian} ya ${yaExistian === 1 ? "existía" : "existían"} y ${nuevos} se ${nuevos === 1 ? "hizo" : "hicieron"} para esta pieza.`;
}

/** Cuántas veces se agranda un dibujo para que quepa, siempre entero: un pixel sigue siendo un cuadro. */
export const aumento = (ancho: number, alto: number, lado: number) => Math.max(1, Math.floor(lado / Math.max(ancho, alto)));

/** El número del proceso en /dibujos/<número>. */
export const procesoDeLaDireccion = (ruta: string) => {
  const n = ruta.split("/")[2] ?? "";
  return /^[1-9]\d{0,14}$/.test(n) ? Number(n) : null;
};
