import type { Escena } from "../../server/src/proceso/almacen.js";

export type Cuenta = {
  total: number;
  /** También se ven en la pieza anterior. */
  deLaPiezaAnterior: number;
  /** Ya existían en la biblioteca, pero la pieza anterior no los enseña. */
  soloDeLaBiblioteca: number;
  nuevos: number;
  /** De la pieza anterior, sobre el total. null: no hay nada que contar. Se enseña como "no medido", nunca como 0. */
  porcentaje: number | null;
};

/** Los dibujos que se ven en unas escenas cuando ya se dibujó lo que faltaba: cada faltante toma el lugar de su sustituto. */
function aLaVista(escenas: Escena[]): Set<string> {
  const vistos = new Set<string>();
  for (const { fondo, capas, faltantes } of escenas) {
    vistos.add(fondo);
    const pendientes = [...faltantes];
    for (const { componente } of capas) {
      const i = pendientes.findIndex((f) => f.sustituto === componente);
      vistos.add(i < 0 ? componente : pendientes.splice(i, 1)[0].slug);
    }
  }
  return vistos;
}

/** Cuántos dibujos de una pieza ya se usaban en otra anterior. Se cuentan sobre las escenas; no se estiman. */
export function contarReutilizados(escenas: Escena[], anteriores: Escena[], biblioteca: string[]): Cuenta {
  const vistos = [...aLaVista(escenas)];
  const antes = aLaVista(anteriores);
  const deLaPiezaAnterior = vistos.filter((slug) => antes.has(slug)).length;
  const soloDeLaBiblioteca = vistos.filter((slug) => !antes.has(slug) && biblioteca.includes(slug)).length;
  const total = vistos.length;
  return {
    total, deLaPiezaAnterior, soloDeLaBiblioteca,
    nuevos: total - deLaPiezaAnterior - soloDeLaBiblioteca,
    porcentaje: total ? Math.round((100 * deLaPiezaAnterior) / total) : null,
  };
}
