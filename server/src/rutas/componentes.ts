// Aprobar o descartar un dibujo nuevo y los números de "Cómo se dibujó" (IDEA.md §5.3 y §5.4).
// Las escenas no se reescriben: siguen guardando el faltante y su sustituto. El reproductor (web/src/lib/motor)
// cambia el sustituto por el dibujo en cuanto lo recibe, y con el faltante se sabe qué se dibujó.
import { Router, type Request, type Response } from "express";
import type { Pool } from "mysql2/promise";
import { Componente } from "../../../shared/contratos/proceso.js";
import {
  almacenComponentesMysql, type AlmacenComponentes, type Estado, type FilaComponente, type ProcesoDibujado,
} from "../db/consultas-componentes.js";
import { ErrorDeRegla, manejar } from "./lotes.js";

const DECISIONES: Record<string, Estado> = { aprobar: "aprobado", descartar: "descartado" };

/** null: lo guardado no cumple el contrato y no se enseña. */
const dibujoDe = (f: FilaComponente) => Componente.safeParse(f.datos).data ?? null;

/** Un renglón por slug. El del espacio le gana al común. */
function porSlug(filas: FilaComponente[]) {
  const mapa = new Map<string, FilaComponente>();
  for (const f of filas) if (f.espacioId !== null || !mapa.has(f.slug)) mapa.set(f.slug, f);
  return mapa;
}

/** Los slugs que nombran las escenas de un proceso, en orden de aparición. */
const nombrados = ({ escenas }: ProcesoDibujado) => [
  ...new Set(escenas.flatMap((e) => [e.fondo, ...e.capas.map((c) => c.componente), ...e.faltantes.map((f) => f.slug)])),
];

/**
 * Los componentes que de verdad se ven. Misma regla que `resolverCapas` del reproductor: un faltante que ya tiene
 * dibujo toma el lugar de la capa de su sustituto; sin dibujo, se ve el sustituto.
 */
function usados({ escenas }: ProcesoDibujado, hay: (slug: string) => boolean) {
  const slugs = new Set<string>();
  for (const { fondo, capas, faltantes } of escenas) {
    if (hay(fondo)) slugs.add(fondo);
    const pendientes = faltantes.filter((f) => hay(f.slug) && !capas.some((c) => c.componente === f.slug));
    for (const { componente } of capas) {
      const i = pendientes.findIndex((f) => f.sustituto === componente);
      const visto = i >= 0 ? pendientes.splice(i, 1)[0].slug
        : hay(componente) ? componente
        : faltantes.find((f) => f.slug === componente)?.sustituto;
      if (visto && hay(visto)) slugs.add(visto);
    }
  }
  return slugs;
}

/**
 * "De 14 componentes, 12 ya existían y 2 se dibujaron para esta pieza". Todo se cuenta de lo guardado.
 * Sin una columna que diga para qué pieza se hizo un dibujo, se deduce: es de la pieza del primer proceso del
 * espacio que lo pidió como faltante.
 */
export function comoSeDibujo(proceso: ProcesoDibujado, procesos: ProcesoDibujado[], filas: FilaComponente[]) {
  const componentes = porSlug(filas);
  const paraEstaPieza = (slug: string) =>
    procesos.find((p) => p.escenas.some((e) => e.faltantes.some((f) => f.slug === slug)))?.piezaId === proceso.piezaId;
  const nuevo = (f: FilaComponente) => f.origen === "ia" && paraEstaPieza(f.slug);
  const vistos = [...usados(proceso, (slug) => {
    const f = componentes.get(slug);
    return !!f && f.estado !== "descartado" && !!dibujoDe(f);
  })];
  const nuevos = vistos.filter((slug) => nuevo(componentes.get(slug)!)).length;
  const faltantes = proceso.escenas.flatMap((e) => e.faltantes);

  return {
    procesoId: proceso.id,
    total: vistos.length,
    yaExistian: vistos.length - nuevos,
    nuevos,
    // Todos los dibujos de la IA de este proceso, con su estado: la pantalla los necesita para pintar y decidir.
    dibujos: nombrados(proceso).flatMap((slug) => {
      const f = componentes.get(slug);
      const dibujo = f?.origen === "ia" ? dibujoDe(f) : null;
      if (!f || !dibujo) return [];
      const sustituto = faltantes.find((x) => x.slug === slug)?.sustituto ?? null;
      return [{ id: f.id, slug, estado: f.estado, sustituto, nuevo: nuevo(f), dibujo }];
    }),
  };
}

/** Qué estado hay que guardar. null: ya estaba así (el segundo toque). */
function decidir(vigente: FilaComponente, quiero: Estado): Estado | null {
  if (vigente.origen !== "ia")
    throw new ErrorDeRegla("no-es-nuevo", "Ese dibujo es de la biblioteca base: no hay nada que decidir.");
  if (vigente.estado === quiero) return null;
  if (vigente.estado !== "borrador")
    throw new ErrorDeRegla(`ya-${vigente.estado}`, `Ese dibujo ya estaba ${vigente.estado}. Vuelve a abrir la pantalla.`);
  if (quiero === "aprobado" && !dibujoDe(vigente))
    throw new ErrorDeRegla("dibujo-danado", "Ese dibujo salió mal y no se puede aprobar. Descártalo.");
  return quiero;
}

export function rutaComponentes({ almacen }: { almacen: AlmacenComponentes }): Router {
  const ruta = Router();

  /** Primero quién es: sin la clave del taller no se dice nada del id ni del cuerpo. */
  async function entrar(req: Request, res: Response) {
    res.set("Cache-Control", "private, no-store");
    const clave = req.get("x-clave-maestro");
    if (!clave) throw new ErrorDeRegla("falta-la-clave", "Entra a Mi taller con la clave del taller.", 401);
    const espacioId = await almacen.espacioDeClave(clave);
    if (espacioId === null) throw new ErrorDeRegla("clave-incorrecta", "Esa clave no es la de un taller.", 403);
    const id = /^\d{1,15}$/.test(String(req.params.id)) ? Number(req.params.id) : 0;
    if (!id) throw new ErrorDeRegla("id-invalido", "Ese número no es válido.", 400);
    return { espacioId, id };
  }

  /** `{ decision: "aprobar" | "descartar" }`. Solo cambia la copia del espacio, nunca la biblioteca común. */
  ruta.post("/componentes/:id/decision", manejar(async (req, res) => {
    const { espacioId, id } = await entrar(req, res);
    const pedida: unknown = req.body?.decision;
    if (pedida !== "aprobar" && pedida !== "descartar")
      throw new ErrorDeRegla("decision-invalida", "Di si quieres aprobar o descartar el dibujo.", 400);
    const f = await almacen.decidir(espacioId, id, (vigente) => decidir(vigente, DECISIONES[pedida]));
    if (!f) throw new ErrorDeRegla("componente-no-encontrado", "Ese dibujo no existe.", 404);
    res.json({ componente: { id: f.id, slug: f.slug, estado: f.estado, dibujo: dibujoDe(f) } });
  }));

  ruta.get("/procesos/:id/como-se-dibujo", manejar(async (req, res) => {
    const { espacioId, id } = await entrar(req, res);
    const procesos = await almacen.procesos(espacioId);
    const proceso = procesos.find((p) => p.id === id);
    if (!proceso) throw new ErrorDeRegla("proceso-no-encontrado", "Ese proceso no existe.", 404);
    res.json(comoSeDibujo(proceso, procesos, await almacen.porSlugs(espacioId, nombrados(proceso))));
  }));
  return ruta;
}

export default ({ pool }: { pool: Pool | null }): Router =>
  pool ? rutaComponentes({ almacen: almacenComponentesMysql(pool) }) : Router();
