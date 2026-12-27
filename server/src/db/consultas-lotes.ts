import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import type { z } from "zod";
import { Componente } from "../../../shared/contratos/proceso.js";
import type { EventoPaso } from "../../../shared/reglas/reglas.js";
import { avisarEvento } from "./consultas-avisos.js";

export type PasoDeLote = {
  id: string; titulo: string; cita: string; duracionDicha: string | null; reservado: boolean; escena: unknown;
};
export type EventoDeLote = EventoPaso & { registradoEn: Date };
export type ApartadoDeLote = {
  id: number; turno: number; apodo: string;
  estado: "en-fila" | "apartado" | "confirmado" | "cancelado" | "entregado";
};

/** Todo lo que el servidor sabe de un lote. Incluye datos privados: nunca se envía tal cual. */
export type DatosLote = {
  id: number;
  estado: "abierto" | "cerrado" | "entregado";
  taller: { nombre: string; oficio: string; localidad: string; ficticio: boolean; claveMaestro: string };
  pieza: { id: number; nombre: string; color: string; precio: number; alturaCm: number; librePorPieza: number };
  lugares: number; guardadosPuesto: number; guardadosRotura: number;
  /** Cuántas van rotas en todo el lote. Sin decirlo, ninguna. */
  rotas?: number;
  costo: number;
  pasoLimite: string | null;
  pasos: PasoDeLote[];
  eventos: EventoDeLote[];
  apartados: ApartadoDeLote[];
  /** Los dibujos de la IA aprobados que usan sus escenas. La biblioteca base la trae la pantalla. */
  dibujos?: Dibujo[];
};

export type Dibujo = z.infer<typeof Componente>;
export type FilaDibujo = { slug: string; espacioId: number | null; estado: string; origen: string; datos: unknown };

/**
 * De los renglones comunes y del espacio, los dibujos de la IA que se pueden enseñar. Primero se escoge el renglón
 * que manda (el del espacio sobre el común) y después se mira su estado: un dibujo que el taller descartó o que
 * todavía revisa no regresa por la copia común.
 */
export function dibujosVigentes(filas: readonly FilaDibujo[]): Dibujo[] {
  const mandan = new Map<string, FilaDibujo>();
  for (const f of filas) if (f.espacioId !== null || !mandan.has(f.slug)) mandan.set(f.slug, f);
  return [...mandan.values()].flatMap((f) => {
    if (f.estado !== "aprobado" || f.origen !== "ia") return [];
    const r = Componente.safeParse(json(f.datos));
    return r.success ? [r.data] : [];
  });
}

/** Todos los dibujos que nombra una escena guardada: el fondo, las capas y lo que le faltaba. */
export function dibujosDeEscena(escena: unknown): string[] {
  const e = escena as { fondo?: string; capas?: { componente: string }[]; faltantes?: { slug: string }[] } | null;
  if (!e) return [];
  return [e.fondo, ...(e.capas ?? []).map((c) => c.componente), ...(e.faltantes ?? []).map((f) => f.slug)]
    .filter((slug): slug is string => typeof slug === "string");
}

/** Los dibujos de la IA que se pueden enseñar de esas escenas, para el espacio del taller. */
export async function leerDibujos(db: Lector, espacioId: number, escenas: unknown[]): Promise<Dibujo[]> {
  const slugs = [...new Set(escenas.flatMap(dibujosDeEscena))];
  if (!slugs.length) return [];
  const [filas] = await db.query<RowDataPacket[]>(
    "SELECT slug, espacio_id, estado, origen, datos FROM componentes WHERE slug IN (?) AND (espacio_id IS NULL OR espacio_id = ?)",
    [slugs, espacioId]);
  return dibujosVigentes(filas.map((f) => ({ slug: f.slug, espacioId: f.espacio_id, estado: f.estado, origen: f.origen, datos: f.datos })));
}

export type EventoNuevo = { pasoId: string; tipo: EventoPaso["tipo"]; anulaId?: number; ocurrioEn: Date };

export type DatosMiPieza = {
  apodo: string;
  apartados: { id: number; loteId: number; turno: number; estado: ApartadoDeLote["estado"] }[];
  avisos: { id: number; texto: string; creadoEn: Date; leidoEn: Date | null }[];
};

export interface AlmacenLotes {
  lote(id: number): Promise<DatosLote | null>;
  /**
   * Registra un avance. Con el lote bloqueado, lee su estado y llama a `decidir`, que devuelve el evento
   * a guardar o lanza si la regla no lo permite. Con la misma `llave` devuelve el evento ya guardado
   * (`repetido: true`) sin crear otro. Devuelve null si el lote no existe.
   */
  registrarEvento(
    loteId: number, llave: string | null, decidir: (lote: DatosLote) => EventoNuevo,
  ): Promise<{ evento: EventoDeLote; repetido: boolean } | null>;
  miPieza(clavePrivada: string): Promise<DatosMiPieza | null>;
}

// ---------------------------------------------------------------------------------------------
// MySQL


type Lector = Pick<Pool | PoolConnection, "query">;
const esDuplicado = (e: unknown) => (e as { code?: string })?.code === "ER_DUP_ENTRY";
const json = (valor: unknown) => (typeof valor === "string" ? JSON.parse(valor) : valor);

async function leerLote(db: Lector, id: number, bloquear: boolean): Promise<DatosLote | null> {
  const [lotes] = await db.query<RowDataPacket[]>(
    `SELECT l.id, l.estado, l.lugares, l.guardados_puesto, l.guardados_rotura, l.rotas, l.costo, l.paso_limite, l.proceso_id,
            t.nombre AS taller, t.oficio, t.localidad, t.ficticio, t.clave_maestro, t.espacio_id,
            p.id AS pieza_id, p.nombre AS pieza, p.color, p.precio, p.altura_cm, p.libre_por_pieza
       FROM lotes l JOIN talleres t ON t.id = l.taller_id JOIN piezas p ON p.id = l.pieza_id
      WHERE l.id = ?${bloquear ? " FOR UPDATE" : ""}`, [id]);
  const l = lotes[0];
  if (!l) return null;
  const [pasos] = await db.query<RowDataPacket[]>(
    "SELECT slug, titulo, cita, duracion_dicha, reservado, escena FROM pasos WHERE proceso_id = ? ORDER BY orden, id", [l.proceso_id]);
  const [eventos] = await db.query<RowDataPacket[]>(
    "SELECT id, paso_id, tipo, anula_id, ocurrio_en, registrado_en FROM eventos_paso WHERE lote_id = ? ORDER BY id", [id]);
  const [apartados] = await db.query<RowDataPacket[]>(
    `SELECT a.id, a.turno, a.estado, c.apodo FROM apartados a JOIN clientes c ON c.id = a.cliente_id
      WHERE a.lote_id = ? ORDER BY a.turno`, [id]);
  const listaDePasos = pasos.map((p) => ({ id: p.slug, titulo: p.titulo, cita: p.cita, duracionDicha: p.duracion_dicha, reservado: Boolean(p.reservado), escena: json(p.escena) }));
  return {
    id: l.id, estado: l.estado,
    taller: { nombre: l.taller, oficio: l.oficio, localidad: l.localidad, ficticio: Boolean(l.ficticio), claveMaestro: l.clave_maestro },
    pieza: { id: l.pieza_id, nombre: l.pieza, color: l.color, precio: l.precio, alturaCm: l.altura_cm, librePorPieza: l.libre_por_pieza },
    lugares: l.lugares, guardadosPuesto: l.guardados_puesto, guardadosRotura: l.guardados_rotura, rotas: l.rotas,
    costo: l.costo, pasoLimite: l.paso_limite,
    pasos: listaDePasos,
    eventos: eventos.map(aEvento),
    apartados: apartados.map((a) => ({ id: a.id, turno: a.turno, estado: a.estado, apodo: a.apodo })),
    // Al registrar un avance no hacen falta: no se alarga el candado del lote.
    dibujos: bloquear ? [] : await leerDibujos(db, l.espacio_id, listaDePasos.map((p) => p.escena)),
  };
}

const aEvento = (e: RowDataPacket): EventoDeLote => ({
  id: e.id, pasoId: e.paso_id, tipo: e.tipo, ...(e.anula_id === null ? {} : { anulaId: e.anula_id as number }),
  ocurrioEn: e.ocurrio_en, registradoEn: e.registrado_en,
});

export function almacenLotesMysql(pool: Pool): AlmacenLotes {
  const porLlave = async (db: Lector, loteId: number, llave: string) => {
    const [filas] = await db.query<RowDataPacket[]>(
      "SELECT id, paso_id, tipo, anula_id, ocurrio_en, registrado_en FROM eventos_paso WHERE lote_id = ? AND llave_idempotencia = ?", [loteId, llave]);
    return filas[0] ? aEvento(filas[0]) : null;
  };

  return {
    lote: (id) => leerLote(pool, id, false),

    async registrarEvento(loteId, llave, decidir) {
      const conexion = await pool.getConnection();
      try {
        await conexion.beginTransaction();
        // El lote queda bloqueado: dos avisos a la vez se deciden uno después del otro.
        const lote = await leerLote(conexion, loteId, true);
        if (!lote) {
          await conexion.rollback();
          return null;
        }
        const previo = llave ? await porLlave(conexion, loteId, llave) : null;
        if (previo) {
          await conexion.rollback();
          return { evento: previo, repetido: true };
        }
        const nuevo = decidir(lote);
        const [alta] = await conexion.query<ResultSetHeader>(
          "INSERT INTO eventos_paso (lote_id, paso_id, tipo, anula_id, ocurrio_en, llave_idempotencia) VALUES (?, ?, ?, ?, ?, ?)",
          [loteId, nuevo.pasoId, nuevo.tipo, nuevo.anulaId ?? null, nuevo.ocurrioEn, llave]);
        const [filas] = await conexion.query<RowDataPacket[]>(
          "SELECT id, paso_id, tipo, anula_id, ocurrio_en, registrado_en FROM eventos_paso WHERE id = ?", [alta.insertId]);
        const evento = aEvento(filas[0]);
        await avisarEvento(conexion, lote, evento);
        await conexion.commit();
        return { evento, repetido: false };
      } catch (e) {
        await conexion.rollback().catch(() => undefined);
        if (llave && esDuplicado(e)) {
          const previo = await porLlave(pool, loteId, llave);
          if (previo) return { evento: previo, repetido: true };
        }
        throw e;
      } finally {
        conexion.release();
      }
    },

    async miPieza(clavePrivada) {
      const [clientes] = await pool.query<RowDataPacket[]>("SELECT id, apodo FROM clientes WHERE clave_privada = ?", [clavePrivada]);
      const cliente = clientes[0];
      if (!cliente) return null;
      const [apartados] = await pool.query<RowDataPacket[]>(
        "SELECT id, lote_id, turno, estado FROM apartados WHERE cliente_id = ? AND estado <> 'cancelado' ORDER BY id", [cliente.id]);
      const [avisos] = await pool.query<RowDataPacket[]>(
        "SELECT id, texto, creado_en, leido_en FROM avisos WHERE cliente_id = ? ORDER BY id DESC LIMIT 20", [cliente.id]);
      return {
        apodo: cliente.apodo,
        apartados: apartados.map((a) => ({ id: a.id, loteId: a.lote_id, turno: a.turno, estado: a.estado })),
        avisos: avisos.map((a) => ({ id: a.id, texto: a.texto, creadoEn: a.creado_en, leidoEn: a.leido_en })),
      };
    },
  };
}
