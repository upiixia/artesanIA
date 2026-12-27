import type { Dibujo, Escena, PasoDeProceso } from "./almacen.js";

/** Fondo de respaldo cuando no hay escena válida de la IA: existe en la biblioteca base. */
export const FONDO_POR_DEFECTO = "taller-interior";
/** Tope de componentes que se le pasan a la IA: IDEA.md §5.3 y la entrada de `dirigir-escenas`. */
export const MAXIMO_COMPONENTES = 40;
/** Tope de pasos de un proceso: el contrato de §6.1. */
export const MAXIMO_PASOS = 14;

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

/**
 * Lo que se le pasa a la IA para dirigir: todos los fondos aprobados (una escena siempre necesita uno)
 * y los demás dibujos que comparten alguna etiqueta con el título o la cita de un paso. 40 como máximo.
 */
export function componentesPara(pasos: Pick<PasoDeProceso, "titulo" | "cita">[], biblioteca: readonly Dibujo[]) {
  const texto = ` ${plano(pasos.map((p) => `${p.titulo} ${p.cita}`).join(" "))} `;
  const coincidencias = (d: Dibujo) => d.etiquetas.filter((e) => texto.includes(` ${e.replace(/-/g, " ")} `)).length;
  const fondos = biblioteca.filter((d) => d.tipo === "fondo");
  const otros = biblioteca
    .filter((d) => d.tipo !== "fondo")
    .map((d) => ({ d, n: coincidencias(d) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.d.slug.localeCompare(b.d.slug))
    .map((x) => x.d);
  return [...fondos, ...otros].slice(0, MAXIMO_COMPONENTES).map((d) => ({
    slug: d.slug,
    tipo: d.tipo,
    descripcion: d.descripcion,
    etiquetas: d.etiquetas,
    ancho: d.ancho,
    alto: d.alto,
    numeroDeCuadros: d.cuadros.length,
  }));
}

/**
 * Una escena entra solo si: el fondo es de tipo `fondo`; cada dibujo que usa existe en la biblioteca aprobada;
 * cada faltante tiene un sustituto que existe y que sí aparece en `capas` (A8); y el faltante no es un dibujo que ya existe.
 */
export function escenaValida(escena: Escena, biblioteca: ReadonlyMap<string, Dibujo["tipo"]>): boolean {
  if (biblioteca.get(escena.fondo) !== "fondo") return false;
  if (!escena.capas.every((c) => biblioteca.has(c.componente))) return false;
  const enCapas = new Set(escena.capas.map((c) => c.componente));
  return escena.faltantes.every((f) => biblioteca.has(f.sustituto) && enCapas.has(f.sustituto) && !biblioteca.has(f.slug));
}
