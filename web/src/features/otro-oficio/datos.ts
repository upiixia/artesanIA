import { contarReutilizados, type Cuenta } from "../../../../demo/tapete/contar";
import dirigir from "../../../../demo/tapete/dirigir-escenas.json";
import extraer from "../../../../demo/tapete/extraer-pasos.json";
import ficha from "../../../../demo/tapete/ficha.json";
import jarra from "../../../../demo/proceso-jarra.json";
import type { Escena } from "../../lib/motor/dibujar";

export type PasoDelTapete = { titulo: string; cita: string; duracionDicha: string | null; reservado: false; escena: Escena };

const escenas = dirigir.salida.escenas.map((e) => e.escena as Escena);
/** Las mismas grabaciones que prueban el motor en `demo/tapete/`: aquí no se escribe ningún paso. */
export const PASOS: readonly PasoDelTapete[] = extraer.salida.pasos.map((p, i) => ({ ...p, reservado: false, escena: escenas[i] }));
export const FICHA = ficha;

/** Cuántos dibujos del tapete ya se usaban en la jarra. Se cuentan al abrir la página. */
export const cuentaDelTapete = (biblioteca: readonly string[]): Cuenta =>
  contarReutilizados(escenas, jarra.pasos.map((p) => p.escena as Escena), [...biblioteca]);

/** Lo que el tapete pide y la biblioteca no tiene, con sus palabras. */
export const PENDIENTES = [...new Map(escenas.flatMap((e) => e.faltantes).map((f) => [f.slug, f.descripcion])).values()];

export const fraseDeLaCuenta = ({ total, deLaPiezaAnterior }: Cuenta) =>
  total ? `De ${total} dibujos, ${deLaPiezaAnterior} son los mismos de la jarra.` : "Todavía no hay dibujos que contar.";
