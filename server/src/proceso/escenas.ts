import type { Dibujo, Escena, PasoDeProceso } from "./almacen.js";

/** Fondo de respaldo cuando no hay escena dicha por la IA: existe en la biblioteca base. */
export const FONDO_POR_DEFECTO = "taller-interior";
/** Tope de componentes que se le pasan a la IA: IDEA.md §6.4 y la entrada de `dirigir-escenas`. */
export const MAXIMO_COMPONENTES = 40;

/** Escena sin movimiento y sin faltantes: la pieza aún no aparece. Es lo único que el código pone por su cuenta. */
export const escenaPorDefecto = (): Escena => ({
  version: 1,
  fondo: FONDO_POR_DEFECTO,
  capas: [],
  pieza: { aspecto: "oculta", x: 88, y: 56, copias: 1 },
  luz: "interior",
  faltantes: [],
});

const plano = (texto: string) =>
  texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Id estable de un paso a partir de su título: "Amasar el barro" → "amasar-el-barro". */
export function idDePaso(titulo: string, ocupados: ReadonlySet<string>): string {
  const base = plano(titulo).replace(/ /g, "-").slice(0, 40).replace(/-+$/, "") || "paso";
  if (!ocupados.has(base)) return base;
  for (let n = 2; ; n++) {
    const sufijo = `-${n}`;
    const candidato = `${base.slice(0, 40 - sufijo.length).replace(/-+$/, "")}${sufijo}`;
    if (!ocupados.has(candidato)) return candidato;
  }
}

/** Ids para varios títulos a la vez, sin repetir ninguno. */
export function idsDePasos(titulos: string[]): string[] {
  const usados = new Set<string>();
  return titulos.map((t) => {
    const id = idDePaso(t, usados);
    usados.add(id);
    return id;
  });
}

/** Los dibujos aprobados con alguna etiqueta que aparece en el título o la cita de algún paso, los más parecidos primero. */
export function componentesPara(pasos: Pick<PasoDeProceso, "titulo" | "cita">[], biblioteca: readonly Dibujo[]) {
  const texto = ` ${plano(pasos.map((p) => `${p.titulo} ${p.cita}`).join(" "))} `;
  const puntaje = (d: Dibujo) => d.etiquetas.filter((e) => texto.includes(` ${e.replace(/-/g, " ")} `)).length;
  return biblioteca
    .map((d) => ({ d, n: puntaje(d) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.d.slug.localeCompare(b.d.slug))
    .slice(0, MAXIMO_COMPONENTES)
    .map(({ d }) => ({
      slug: d.slug,
      tipo: d.tipo,
      descripcion: d.descripcion,
      etiquetas: d.etiquetas,
      ancho: d.ancho,
      alto: d.alto,
      numeroDeCuadros: d.cuadros.length,
    }));
}

/** Solo entra si cada dibujo que usa (fondo, capas y sustitutos) existe en la biblioteca aprobada. */
export function escenaValida(escena: Escena, existentes: ReadonlySet<string>): boolean {
  const usados = [escena.fondo, ...escena.capas.map((c) => c.componente), ...escena.faltantes.map((f) => f.sustituto)];
  return usados.every((slug) => existentes.has(slug));
}

