import { randomBytes } from "node:crypto";
import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { NO_SE_APARTAN } from "./consultas-fila.js";
import { leerDibujos, type Dibujo } from "./consultas-lotes.js";

export type Espacio = { id: number; clave: string; creadoEn: Date };
/** Lo que abre la copia de una visita. Son claves privadas: solo se le dan a quien la creó. */
export type Claves = {
  taller: { id: number; nombre: string; claveMaestro: string };
  piezas: { id: number; nombre: string }[];
  lotes: { id: number; piezaId: number }[];
  clientes: { apodo: string; clave: string }[];
};

export type PasoDePieza = {
  id: string; titulo: string; cita: string; duracionDicha: string | null; reservado: boolean; escena: unknown;
};
/** Todo lo que se sabe de una pieza. Trae datos privados: nunca se envía tal cual. */
export type DatosPieza = {
  id: number; nombre: string; color: string; precio: number; librePorPieza: number; alturaCm: number; existencias: number;
  foto: string | null; glb: string | null; etiquetaModelo: string | null;
  estado: "borrador" | "publicada" | "retirada";
  taller: { nombre: string; oficio: string; localidad: string; ficticio: boolean };
  /** La última versión aprobada que el taller dio permiso de publicar. */
  proceso: { id: number; version: number; pasos: PasoDePieza[] } | null;
  /** Los dibujos de la IA aprobados que usan sus escenas. La biblioteca base la trae la pantalla. */
  dibujos?: Dibujo[];
  /** El lote abierto más reciente. */
  lote: { id: number; lugares: number; guardados: number; ocupados: number; costo: number; pasoLimite: string | null } | null;
};

export interface AlmacenEspacios {
  /** Crea un espacio de visita vacío. */
  crear(): Promise<Espacio>;
  /** Le pone la copia de la demo. */
  sembrar(espacioId: number): Promise<void>;
  claves(espacioId: number): Promise<Claves | null>;
  /** Solo encuentra espacios de visita: el de la presentación no se puede borrar. */
  visitaPorClave(clave: string): Promise<Espacio | null>;
  /** false: ya no estaba. De dos que borran a la vez, solo uno recibe true. */
  borrarVisita(espacioId: number): Promise<boolean>;
  /** Borra las visitas con más de `horas`. Devuelve cuántas. */
  borrarVisitasViejas(horas: number): Promise<number>;
  pieza(id: number): Promise<DatosPieza | null>;
}

export type Sembrar = (pool: Pool, espacioId: number) => Promise<unknown>;

export function almacenEspaciosMysql(pool: Pool, sembrar: Sembrar): AlmacenEspacios {
  const buscar = async (sql: string, valores: unknown[]) => (await pool.query<RowDataPacket[]>(sql, valores))[0];
  const aEspacio = (f: RowDataPacket): Espacio => ({ id: f.id, clave: f.clave, creadoEn: f.creado_en });
  return {
    async crear() {
      const [r] = await pool.query<ResultSetHeader>("INSERT INTO espacios (clave, tipo) VALUES (?, 'visita')", [
        randomBytes(16).toString("hex"),
      ]);
      return aEspacio((await buscar("SELECT id, clave, creado_en FROM espacios WHERE id = ?", [r.insertId]))[0]);
    },

    async sembrar(espacioId) {
      await sembrar(pool, espacioId);
    },

    async claves(espacioId) {
      const [t] = await buscar("SELECT id, nombre, clave_maestro FROM talleres WHERE espacio_id = ? ORDER BY id LIMIT 1", [espacioId]);
      if (!t) return null;
      const piezas = await buscar("SELECT id, nombre FROM piezas WHERE taller_id = ? ORDER BY id", [t.id]);
      const lotes = await buscar("SELECT id, pieza_id FROM lotes WHERE taller_id = ? AND estado = 'abierto' ORDER BY id", [t.id]);
      const clientes = await buscar("SELECT apodo, clave_privada FROM clientes WHERE espacio_id = ? ORDER BY id", [espacioId]);
      return {
        taller: { id: t.id, nombre: t.nombre, claveMaestro: t.clave_maestro },
        piezas: piezas.map((p) => ({ id: p.id, nombre: p.nombre })),
        lotes: lotes.map((l) => ({ id: l.id, piezaId: l.pieza_id })),
        clientes: clientes.map((c) => ({ apodo: c.apodo, clave: c.clave_privada })),
      };
    },

    async visitaPorClave(clave) {
      const [f] = await buscar("SELECT id, clave, creado_en FROM espacios WHERE clave = ? AND tipo = 'visita'", [clave]);
      return f ? aEspacio(f) : null;
    },

    // Lo demás del espacio se va con él: todas las tablas cuelgan con ON DELETE CASCADE.
    async borrarVisita(espacioId) {
      const [r] = await pool.query<ResultSetHeader>("DELETE FROM espacios WHERE id = ? AND tipo = 'visita'", [espacioId]);
      return r.affectedRows > 0;
    },

    async borrarVisitasViejas(horas) {
      const [r] = await pool.query<ResultSetHeader>(
        "DELETE FROM espacios WHERE tipo = 'visita' AND creado_en < NOW(3) - INTERVAL ? HOUR", [horas]);
      return r.affectedRows;
    },

    async pieza(id) {
      const [p] = await buscar(
        `SELECT p.id, p.nombre, p.color, p.precio, p.libre_por_pieza, p.altura_cm, p.existencias, p.foto, p.glb, p.etiqueta_modelo,
                p.estado, t.espacio_id, t.nombre AS taller, t.oficio, t.localidad, t.ficticio
           FROM piezas p JOIN talleres t ON t.id = p.taller_id WHERE p.id = ?`, [id]);
      if (!p) return null;
      const [proceso] = await buscar(
        "SELECT id, version FROM procesos WHERE pieza_id = ? AND estado = 'aprobado' AND permiso_publicar = 1 ORDER BY version DESC LIMIT 1", [id]);
      const pasos = proceso
        ? await buscar("SELECT slug, titulo, cita, duracion_dicha, reservado, escena FROM pasos WHERE proceso_id = ? ORDER BY orden, id", [proceso.id])
        : [];
      const escenas = pasos.map((f) => (typeof f.escena === "string" ? JSON.parse(f.escena) : f.escena));
      const [l] = await buscar(
        `SELECT l.id, l.lugares, ${NO_SE_APARTAN} AS guardados, l.costo, l.paso_limite,
                (SELECT COUNT(*) FROM apartados a WHERE a.lote_id = l.id AND a.estado IN ('apartado','confirmado','entregado')) AS ocupados
           FROM lotes l WHERE l.pieza_id = ? AND l.estado = 'abierto' ORDER BY l.id DESC LIMIT 1`, [id]);
      return {
        id: p.id, nombre: p.nombre, color: p.color, precio: p.precio, librePorPieza: p.libre_por_pieza, alturaCm: p.altura_cm,
        existencias: p.existencias, foto: p.foto, glb: p.glb, etiquetaModelo: p.etiqueta_modelo, estado: p.estado,
        taller: { nombre: p.taller, oficio: p.oficio, localidad: p.localidad, ficticio: Boolean(p.ficticio) },
        proceso: proceso
          ? {
              id: proceso.id, version: proceso.version,
              pasos: pasos.map((f, i) => ({
                id: f.slug, titulo: f.titulo, cita: f.cita, duracionDicha: f.duracion_dicha, reservado: Boolean(f.reservado),
                escena: escenas[i],
              })),
            }
          : null,
        dibujos: await leerDibujos(pool, p.espacio_id, escenas),
        lote: l
          ? { id: l.id, lugares: l.lugares, guardados: Number(l.guardados), ocupados: Number(l.ocupados), costo: l.costo, pasoLimite: l.paso_limite }
          : null,
      };
    },
  };
}
