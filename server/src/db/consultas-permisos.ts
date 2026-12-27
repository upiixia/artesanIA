import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import type { z } from "zod";
import type { Escena as EsquemaEscena } from "../../../shared/contratos/proceso.js";

export type Permisos = { publicar: boolean; biblioteca: boolean };

export type ProcesoConPermisos = {
  id: number;
  estado: "generando" | "borrador" | "aprobado";
  permisos: Permisos;
  /** La copia de una visita: lo que haga no puede cambiar la biblioteca que ven los demás. */
  esVisita: boolean;
  /** Los dibujos de la IA que este taller aprobó en su espacio y que usa este proceso. */
  dibujos: string[];
};

export type CambioDePermisos = {
  permisos: Permisos;
  /** Quita el permiso de publicar a todas las versiones de la pieza: si no, se vería la anterior. */
  retirarTodas: boolean;
  /** Los dibujos que pasan a la biblioteca común. Si ya hay uno con ese nombre, se queda el que estaba. */
  compartir: string[];
};

export interface AlmacenPermisos {
  /** La clave del taller dueño del proceso; null si el proceso no existe. */
  claveDe(procesoId: number): Promise<string | null>;
  leer(procesoId: number): Promise<ProcesoConPermisos | null>;
  /** Con la pieza bloqueada, `decidir` recibe cómo está y dice qué se guarda. Si lanza, no se guarda nada. */
  cambiar(procesoId: number, decidir: (p: ProcesoConPermisos) => CambioDePermisos): Promise<ProcesoConPermisos | null>;
}

const comoObjeto = (valor: unknown) => (typeof valor === "string" ? JSON.parse(valor) : valor);
type Lector = Pick<Pool | PoolConnection, "query">;

async function leer(db: Lector, id: number): Promise<(ProcesoConPermisos & { piezaId: number; espacioId: number }) | null> {
  const [[f]] = await db.query<RowDataPacket[]>(
    `SELECT pr.id, pr.estado, pr.permiso_publicar, pr.permiso_biblioteca, pr.pieza_id, e.id AS espacio_id, e.tipo
       FROM procesos pr JOIN piezas p ON p.id = pr.pieza_id JOIN talleres t ON t.id = p.taller_id
       JOIN espacios e ON e.id = t.espacio_id WHERE pr.id = ?`, [id]);
  if (!f) return null;
  const [pasos] = await db.query<RowDataPacket[]>("SELECT escena FROM pasos WHERE proceso_id = ? ORDER BY orden, id", [id]);
  const escenas = pasos.map((p) => comoObjeto(p.escena) as z.infer<typeof EsquemaEscena>);
  const slugs = [...new Set(escenas.flatMap((e) => [e.fondo, ...e.capas.map((c) => c.componente), ...e.faltantes.map((x) => x.slug)]))];
  const [dibujos] = slugs.length
    ? await db.query<RowDataPacket[]>(
        "SELECT slug FROM componentes WHERE espacio_id = ? AND origen = 'ia' AND estado = 'aprobado' AND slug IN (?) ORDER BY slug",
        [f.espacio_id, slugs])
    : [[]];
  return {
    id: f.id, estado: f.estado, piezaId: f.pieza_id, espacioId: f.espacio_id, esVisita: f.tipo === "visita",
    permisos: { publicar: Boolean(f.permiso_publicar), biblioteca: Boolean(f.permiso_biblioteca) },
    dibujos: dibujos.map((d) => d.slug as string),
  };
}

const sinInternos = ({ piezaId: _p, espacioId: _e, ...p }: NonNullable<Awaited<ReturnType<typeof leer>>>): ProcesoConPermisos => p;

export function almacenPermisosMysql(pool: Pool): AlmacenPermisos {
  return {
    async claveDe(procesoId) {
      const [[f]] = await pool.query<RowDataPacket[]>(
        `SELECT t.clave_maestro FROM procesos pr JOIN piezas p ON p.id = pr.pieza_id
           JOIN talleres t ON t.id = p.taller_id WHERE pr.id = ?`, [procesoId]);
      return f ? (f.clave_maestro as string) : null;
    },

    async leer(procesoId) {
      const p = await leer(pool, procesoId);
      return p && sinInternos(p);
    },

    async cambiar(procesoId, decidir) {
      const c = await pool.getConnection();
      try {
        // Lee lo confirmado: quien esperó el candado ve lo que guardó el anterior.
        await c.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
        await c.beginTransaction();
        // Primero la pieza, como al crear una versión: dos cambios van uno después del otro.
        await c.query("SELECT p.id FROM piezas p WHERE p.id = (SELECT pieza_id FROM procesos WHERE id = ?) FOR UPDATE", [procesoId]);
        const actual = await leer(c, procesoId);
        if (!actual) {
          await c.rollback();
          return null;
        }
        const { permisos, retirarTodas, compartir } = decidir(sinInternos(actual));
        if (retirarTodas) await c.query("UPDATE procesos SET permiso_publicar = 0 WHERE pieza_id = ?", [actual.piezaId]);
        await c.query("UPDATE procesos SET permiso_publicar = ?, permiso_biblioteca = ? WHERE id = ?",
          [permisos.publicar, permisos.biblioteca, procesoId]);
        if (compartir.length)
          await c.query(
            `INSERT INTO componentes (slug, tipo, etiquetas, datos, origen, estado, espacio_id)
             SELECT slug, tipo, etiquetas, datos, origen, 'aprobado', NULL FROM componentes propio
              WHERE espacio_id = ? AND origen = 'ia' AND estado = 'aprobado' AND slug IN (?)
             ON DUPLICATE KEY UPDATE slug = VALUES(slug)`, [actual.espacioId, compartir]);
        await c.commit();
        return { ...sinInternos(actual), permisos };
      } catch (e) {
        await c.rollback().catch(() => undefined);
        throw e;
      } finally {
        c.release();
      }
    },
  };
}
