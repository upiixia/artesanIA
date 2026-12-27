import type { Ia } from "../ia/interfaces.js";
import { crearIlustrador, elegirFaltantes, type Galeria } from "../ia/ilustrar.js";
import { conRevision } from "../ia/revisar-dibujo.js";
import type { Cola } from "../trabajos/cola.js";
import { crearTrabajador } from "../trabajos/trabajador.js";
import type { Biblioteca, Escena, Proceso } from "./almacen.js";

type Faltante = Escena["faltantes"][number];

/** Dibujos al día si TOPE_GENERACIONES_DIA no dice otra cosa. */
export const TOPE_POR_DEFECTO = 40;

const SIN_DIBUJO = "No se dibujó";

export interface AlmacenDibujos {
  /** De quién es la pieza y cómo se llama. null: ya no existe. */
  duenoDePieza(piezaId: number): Promise<{ espacioId: number; pieza: string } | null>;
  galeria(espacioId: number): Galeria;
  /** true si el taller ya vio ese dibujo y no lo quiso: no se vuelve a hacer. */
  descartado(espacioId: number, slug: string): Promise<boolean>;
}

export type Dibujante = {
  /** Manda a dibujar lo que le falta al proceso. Repetirlo no encarga nada dos veces. No espera a los dibujos. */
  encargar(proceso: Proceso): Promise<void>;
  /** Cuántos faltantes siguen sin dibujo, ni siquiera en borrador. */
  sinDibujar(proceso: Proceso): Promise<number>;
  /** Hace los encargos pendientes y termina cuando no queda ninguno que pueda tomar. */
  avanzar(): Promise<void>;
};

export type OpcionesDibujante = {
  almacen: AlmacenDibujos;
  biblioteca: Biblioteca;
  cola: Cola;
  ia: Ia;
  /** El motor contesta con grabaciones. */
  grabada: boolean;
  topeDiario: number;
};

/** Vacío: el de siempre. Algo que no es un número: 0, para no gastar por un error de dedo. */
export function leerTope(valor: string | undefined): number {
  const texto = valor?.trim();
  if (!texto) return TOPE_POR_DEFECTO;
  if (/^\d{1,6}$/.test(texto)) return Number(texto);
  console.error("TOPE_GENERACIONES_DIA no es un número entero: hoy no se dibuja nada nuevo.");
  return 0;
}

export function crearDibujante({ almacen, biblioteca, cola, ia, grabada, topeDiario }: OpcionesDibujante): Dibujante {
  // Uno por espacio mientras tenga encargos: así dos procesos que piden lo mismo a la vez lo pagan una sola vez.
  const activos = new Map<number, { ilustrador: ReturnType<typeof crearIlustrador>; usos: number }>();

  async function conIlustrador<T>(espacioId: number, usar: (i: ReturnType<typeof crearIlustrador>) => Promise<T>): Promise<T> {
    const activo = activos.get(espacioId)
      ?? { ilustrador: crearIlustrador({ ia: conRevision(ia), galeria: almacen.galeria(espacioId), topeDiario }), usos: 0 };
    activos.set(espacioId, activo);
    activo.usos++;
    try {
      return await usar(activo.ilustrador);
    } finally {
      if (--activo.usos === 0) activos.delete(espacioId);
    }
  }

  /** El dibujo nuevo ocupa el lugar del sustituto, así que mide lo mismo. Una grabación ya tiene su medida. */
  async function medida(piezaId: number, { slug, tipo, descripcion, sustituto }: Faltante) {
    const visible = (await biblioteca.aprobados(piezaId)).find((c) => c.slug === sustituto);
    if (!visible) return null;
    const { ancho, alto } = visible;
    if (!grabada) return { ancho, alto };
    const { datos } = await ia.dibujarComponente({ slug, tipo, descripcion, ancho, alto, ejemplos: [] });
    return datos.slug === slug ? { ancho: datos.ancho, alto: datos.alto } : { ancho, alto };
  }

  async function dibujar({ piezaId, faltante }: { piezaId: number; faltante: Faltante }) {
    const dueno = await almacen.duenoDePieza(piezaId);
    if (!dueno || (await almacen.descartado(dueno.espacioId, faltante.slug))) return;
    const tamano = await medida(piezaId, faltante);
    if (!tamano) return;
    const r = await conIlustrador(dueno.espacioId, (i) =>
      i.ilustrar({ ...faltante, ...tamano, etiquetas: [] }, { pieza: dueno.pieza }));
    if (r.estado === "fallido") throw new Error(`${SIN_DIBUJO}: ${r.error}`);
  }

  // Un dibujo que no salió queda fallido de una vez: el ilustrador ya gastó sus intentos y el sustituto sigue en la
  // escena. Cualquier otro tropiezo (la base, un reinicio) sí se reintenta.
  const sinRepetirPagos: Cola = {
    ...cola,
    fallar: (trabajo, error, reintentar) => cola.fallar(trabajo, error, reintentar && !error.startsWith(SIN_DIBUJO)),
  };
  const { avanzar } = crearTrabajador({ cola: sinRepetirPagos, manejadores: { dibujar } });

  return {
    avanzar,
    async encargar({ id, piezaId, pasos }) {
      for (const faltante of elegirFaltantes(pasos.map((p) => p.escena.faltantes)))
        await cola.encolar({ tipo: "dibujar", entrada: { piezaId, faltante }, llaveUnica: `dibujar:${id}:${faltante.slug}` });
    },
    async sinDibujar({ piezaId, pasos }) {
      const faltantes = pasos.flatMap((p) => p.escena.faltantes);
      if (!faltantes.length) return 0;
      const dueno = await almacen.duenoDePieza(piezaId);
      const hechos = new Set(dueno ? (await almacen.galeria(dueno.espacioId).existentes()).map((c) => c.slug) : []);
      return faltantes.filter((f) => !hechos.has(f.slug)).length;
    },
  };
}
