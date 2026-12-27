import type { Componente } from "../../lib/motor/dibujar";
import { VistaOtroOficio } from "./Vista";

export const titulo = "Otro oficio";
export const orden = 40;
export const enBarra = false;

// Los dibujos base son datos del repo: la página no necesita clave ni servidor.
const BASE = import.meta.glob<Componente>("../../../../biblioteca/{fondos,personas,herramientas,efectos}/*.json", { eager: true, import: "default" });
const COMPONENTES: ReadonlyMap<string, Componente> = new Map(Object.values(BASE).map((c) => [c.slug, c]));

/** /otro-oficio: el mismo motor con un tapete. Se enseña aparte del taller. */
export default function RutaOtroOficio() {
  return <VistaOtroOficio componentes={COMPONENTES} />;
}
