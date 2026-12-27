import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { Componente } from "../../../shared/contratos/proceso.js";
import type { AlmacenProcesos, Biblioteca, Cambio, Dibujo, Escena, Estado, PasoDeProceso, Pregunta, Proceso } from "./almacen.js";
import { ErrorProceso } from "./errores.js";
import { VENCE_GENERANDO_SEGUNDOS } from "./almacen.js";

type FilaProceso = RowDataPacket & { id: number; pieza_id: number; version: number; relato: string; estado: Estado; vencido: number };
type FilaPaso = RowDataPacket & {
  slug: string; orden: number; titulo: string; cita: string; duracion_dicha: string | null; reservado: number; escena: unknown;
};
type FilaPregunta = RowDataPacket & {
  id: number; texto: string; fuente_titulo: string | null; fuente_url: string | null; respuesta: string | null;
  estado: Pregunta["estado"];
};

const comoObjeto = (valor: unknown) => (typeof valor === "string" ? JSON.parse(valor) : valor);

/** Los códigos de MySQL que significan "reintenta la transacción": interbloqueo y espera de candado agotada. */
const REINTENTABLES = new Set(["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"]);
const INTENTOS = 5;

/**
 * Corre `usar` en una transacción. Lee confirmado (READ COMMITTED) para no tomar candados de hueco que
 * provocan interbloqueos entre procesos distintos. Ante un interbloqueo repite la transacción entera.
 */
async function conTransaccion<T>(pool: Pool, usar: (c: PoolConnection) => Promise<T>): Promise<T> {
  for (let intento = 1; ; intento++) {
    const conexion = await pool.getConnection();
    try {
      await conexion.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
      await conexion.beginTransaction();
      const resultado = await usar(conexion);
      await conexion.commit();
      return resultado;
    } catch (e) {
      await conexion.rollback().catch(() => undefined);
      const codigo = (e as { code?: string }).code;
      if (codigo && REINTENTABLES.has(codigo) && intento < INTENTOS) {
        await new Promise((ok) => setTimeout(ok, 10 * intento * intento + Math.random() * 20));
        continue;
      }
      throw e;
    } finally {
      conexion.release();
    }
  }
}

async function leerPasos(c: { query: PoolConnection["query"] }, procesoId: number): Promise<PasoDeProceso[]> {
  const [pasos] = await c.query<FilaPaso[]>(
    "SELECT slug, orden, titulo, cita, duracion_dicha, reservado, escena FROM pasos WHERE proceso_id = ? ORDER BY orden",
    [procesoId],
  );
  return pasos.map((p): PasoDeProceso => ({
    id: p.slug,
    orden: p.orden,
    titulo: p.titulo,
    cita: p.cita,
    duracionDicha: p.duracion_dicha,
    reservado: Boolean(p.reservado),
    escena: comoObjeto(p.escena) as Escena,
  }));
}

// La edad se mide en la base con UTC_TIMESTAMP(3) de un lado y de otro: no depende de la zona de ninguna sesión.
const SELECCION_PROCESO = `SELECT id, pieza_id, version, relato, estado,
  (TIMESTAMPDIFF(MICROSECOND, creado_en, UTC_TIMESTAMP(3)) > ${VENCE_GENERANDO_SEGUNDOS * 1_000_000}) AS vencido
  FROM procesos`;

const aProceso = (f: FilaProceso, pasos: PasoDeProceso[]): Proceso => ({
  id: f.id, piezaId: f.pieza_id, version: f.version, relato: f.relato, estado: f.estado, pasos,
  vencido: f.estado === "generando" && Boolean(f.vencido),
});

/** Procesos, pasos y preguntas en MySQL 8. Cada cambio se lee bloqueado y se guarda en la misma transacción. */
export function almacenProcesosMysql(pool: Pool): AlmacenProcesos {
  return {
    crear: (piezaId, relato) =>
      conTransaccion(pool, async (c) => {
        // Bloquear la pieza: las altas de una misma pieza se numeran una tras otra, sin versiones repetidas.
        const [piezas] = await c.query<RowDataPacket[]>("SELECT id FROM piezas WHERE id = ? FOR UPDATE", [piezaId]);
        if (!piezas.length) throw new ErrorProceso("pieza-no-existe", 404, "No existe esa pieza. Revisa el enlace.");
        const [version] = await c.query<RowDataPacket[]>(
          "SELECT COALESCE(MAX(version), 0) + 1 AS siguiente FROM procesos WHERE pieza_id = ?",
          [piezaId],
        );
        const numero = Number(version[0].siguiente);
        const [r] = await c.query<ResultSetHeader>(
          "INSERT INTO procesos (pieza_id, version, relato, estado, creado_en) VALUES (?, ?, ?, 'generando', UTC_TIMESTAMP(3))",
          [piezaId, numero, relato],
        );
        const [filas] = await c.query<FilaProceso[]>(`${SELECCION_PROCESO} WHERE id = ?`, [r.insertId]);
        return aProceso(filas[0], []);
      }),

    async leer(id) {
      const [procesos] = await pool.query<FilaProceso[]>(
        `${SELECCION_PROCESO} WHERE id = ?`,
        [id],
      );
      if (!procesos.length) return null;
      return aProceso(procesos[0], await leerPasos(pool, id));
    },

    modificar: (id, cambiar) =>
      conTransaccion(pool, async (c) => {
        const [filas] = await c.query<FilaProceso[]>(
          `${SELECCION_PROCESO} WHERE id = ? FOR UPDATE`,
          [id],
        );
        if (!filas.length) return null;
        const actual = aProceso(filas[0], await leerPasos(c, id));
        const { proceso, preguntasNuevas = [] }: Cambio = cambiar(actual);

        await c.query("UPDATE procesos SET estado = ? WHERE id = ?", [proceso.estado, id]);
        // Si los pasos no cambiaron, no se reescriben: un renglón nuevo perdería la voz publicada de la maestra.
        const cambiaron = proceso.pasos !== actual.pasos;
        if (cambiaron) await c.query("DELETE FROM pasos WHERE proceso_id = ?", [id]);
        if (cambiaron && proceso.pasos.length)
          await c.query(
            "INSERT INTO pasos (proceso_id, orden, slug, titulo, cita, duracion_dicha, reservado, escena) VALUES ?",
            [proceso.pasos.map((p) => [
              id, p.orden, p.id, p.titulo, p.cita, p.duracionDicha, p.reservado ? 1 : 0, JSON.stringify(p.escena),
            ])],
          );
        for (const texto of preguntasNuevas)
          await c.query("INSERT INTO preguntas (proceso_id, texto, estado) VALUES (?, ?, 'pendiente')", [id, texto]);
        return proceso;
      }),

    async preguntas(id) {
      const [filas] = await pool.query<FilaPregunta[]>(
        "SELECT id, texto, fuente_titulo, fuente_url, respuesta, estado FROM preguntas WHERE proceso_id = ? ORDER BY id",
        [id],
      );
      return filas.map((f) => ({
        id: f.id,
        texto: f.texto,
        fuenteTitulo: f.fuente_titulo,
        fuenteUrl: f.fuente_url,
        respuesta: f.respuesta,
        estado: f.estado,
      }));
    },

    async clavePorPieza(piezaId) {
      const [filas] = await pool.query<RowDataPacket[]>(
        "SELECT t.clave_maestro FROM piezas p JOIN talleres t ON t.id = p.taller_id WHERE p.id = ?", [piezaId]);
      return filas.length ? String(filas[0].clave_maestro) : null;
    },

    async clavePorProceso(id) {
      const [filas] = await pool.query<RowDataPacket[]>(
        "SELECT t.clave_maestro FROM procesos pr JOIN piezas p ON p.id = pr.pieza_id JOIN talleres t ON t.id = p.taller_id WHERE pr.id = ?",
        [id],
      );
      return filas.length ? String(filas[0].clave_maestro) : null;
    },
  };
}

/** La biblioteca aprobada de la pieza: la común y la de su espacio. Un dibujo que no cumple el contrato no se ofrece a la IA. */
export function bibliotecaMysql(pool: Pool): Biblioteca {
  return {
    async aprobados(piezaId) {
      // Si un slug choca entre la común y la del espacio, gana la del espacio.
      const [filas] = await pool.query<RowDataPacket[]>(
        `SELECT c.datos, c.slug FROM componentes c
         WHERE c.estado = 'aprobado' AND (c.espacio_id IS NULL OR c.espacio_id = (
           SELECT t.espacio_id FROM piezas p JOIN talleres t ON t.id = p.taller_id WHERE p.id = ?))
         ORDER BY c.slug, (c.espacio_id IS NULL)`,
        [piezaId],
      );
      const vistos = new Set<string>();
      const dibujos: Dibujo[] = [];
      for (const f of filas) {
        if (vistos.has(f.slug)) continue;
        vistos.add(f.slug);
        const r = Componente.safeParse(comoObjeto(f.datos));
        if (r.success) dibujos.push(r.data);
      }
      return dibujos;
    },
  };
}
