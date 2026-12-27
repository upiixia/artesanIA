import type { Biblioteca } from "./logica";
import type { Componente } from "../../lib/motor/dibujar";

// Los dibujos base son datos del repo, los mismos que siembra el servidor: no se piden en vivo.
const BASE = import.meta.glob<Componente>("../../../../biblioteca/{fondos,personas,herramientas,efectos}/*.json", { eager: true, import: "default" });
export const BIBLIOTECA: Biblioteca = new Map(Object.values(BASE).map((c) => [c.slug, c]));
