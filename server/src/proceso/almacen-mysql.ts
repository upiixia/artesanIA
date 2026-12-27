import type { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { Componente } from "../../../shared/contratos/proceso.js";
import type { AlmacenProcesos, Biblioteca, Dibujo, Escena, Estado, PasoDeProceso, Pregunta, Proceso } from "./almacen.js";
import { ErrorProceso } from "./errores.js";

type FilaProceso = RowDataPacket & { id: number; pieza_id: number; version: number; relato: string; estado: Estado };
type FilaPaso = RowDataPacket & {
  slug: string; orden: number; titulo: string; cita: string; duracion_dicha: string | null; reservado: number; escena: unknown;
};
type FilaPregunta = RowDataPacket & {
  id: number; texto: string; fuente_titulo: string | null; fuente_url: string | null; respuesta: string | null;
  estado: Pregunta["estado"];
};

const comoObjeto = (valor: unknown) => (typeof valor === "string" ? JSON.parse(valor) : valor);

/** Procesos, pasos y preguntas en MySQL 8. Guardar reemplaza los pasos en una sola transacción. */
export function almacenProcesosMysql(pool: Pool): AlmacenProcesos {
  return {
    async crear(piezaId, relato) {
      const conexion = await pool.getConnection();
      try {
        await conexion.beginTransaction();
        // Bloquear la pieza evita dos versiones con el mismo número si se generan dos a la vez.
        const [piezas] = await conexion.query<RowDataPacket[]>("SELECT id FROM piezas WHERE id = ? FOR UPDATE", [piezaId]);
        if (!piezas.length) throw new ErrorProceso("pieza-no-existe", 404, "No existe esa pieza. Revisa el enlace.");
        const [version] = await conexion.query<RowDataPacket[]>(
          "SELECT COALESCE(MAX(version), 0) + 1 AS siguiente FROM procesos WHERE pieza_id = ?",
          [piezaId],
        );
        const numero = Number(version[0].siguiente);
        const [r] = await conexion.query<ResultSetHeader>(
          "INSERT INTO procesos (pieza_id, version, relato, estado) VALUES (?, ?, ?, 'generando')",
          [piezaId, numero, relato],
        );
        await conexion.commit();
        return { id: r.insertId, piezaId, version: numero, relato, estado: "generando", pasos: [] };
      } catch (e) {
        await conexion.rollback();
        throw e;
      } finally {
        conexion.release();
      }
    },

    async leer(id) {
      const [procesos] = await pool.query<FilaProceso[]>(
        "SELECT id, pieza_id, version, relato, estado FROM procesos WHERE id = ?",
        [id],
      );
      if (!procesos.length) return null;
      const f = procesos[0];
      const [pasos] = await pool.query<FilaPaso[]>(
        "SELECT slug, orden, titulo, cita, duracion_dicha, reservado, escena FROM pasos WHERE proceso_id = ? ORDER BY orden",
        [id],
      );
      return {
        id: f.id,
        piezaId: f.pieza_id,
        version: f.version,
        relato: f.relato,
        estado: f.estado,
        pasos: pasos.map((p): PasoDeProceso => ({
          id: p.slug,
          orden: p.orden,
          titulo: p.titulo,
          cita: p.cita,
          duracionDicha: p.duracion_dicha,
          reservado: Boolean(p.reservado),
          escena: comoObjeto(p.escena) as Escena,
        })),
      };
    },

    async guardar(proceso, preguntasNuevas = []) {
      const conexion = await pool.getConnection();
      try {
        await conexion.beginTransaction();
        // Bloquear la fila: si otra petición aprobó el proceso mientras esta editaba, no se pisa la aprobación.
        const [actual] = await conexion.query<RowDataPacket[]>("SELECT estado FROM procesos WHERE id = ? FOR UPDATE", [proceso.id]);
        if (!actual.length) throw new ErrorProceso("no-encontrado", 404, "No existe ese proceso. Revisa el enlace.");
        if (actual[0].estado === "aprobado" && proceso.estado !== "aprobado")
          throw new ErrorProceso("proceso-aprobado", 409, "Este proceso ya está aprobado y no se edita.");
        await conexion.query("UPDATE procesos SET estado = ? WHERE id = ?", [proceso.estado, proceso.id]);
        await conexion.query("DELETE FROM pasos WHERE proceso_id = ?", [proceso.id]);
        if (proceso.pasos.length)
          await conexion.query(
            "INSERT INTO pasos (proceso_id, orden, slug, titulo, cita, duracion_dicha, reservado, escena) VALUES ?",
            [proceso.pasos.map((p) => [
              proceso.id, p.orden, p.id, p.titulo, p.cita, p.duracionDicha, p.reservado ? 1 : 0, JSON.stringify(p.escena),
            ])],
          );
        for (const texto of preguntasNuevas)
          await conexion.query("INSERT INTO preguntas (proceso_id, texto, estado) VALUES (?, ?, 'pendiente')", [proceso.id, texto]);
        await conexion.commit();
      } catch (e) {
        await conexion.rollback();
        throw e;
      } finally {
        conexion.release();
      }
    },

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
  };
}

/** La biblioteca común aprobada. Un dibujo que no cumple el contrato no se ofrece a la IA. */
export function bibliotecaMysql(pool: Pool): Biblioteca {
  return {
    async aprobados(piezaId) {
      // Primero los del espacio de la pieza (espacio_id no vacío): si un slug choca con uno común, gana el del espacio.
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
        const r = Componente.safeParse(comoObjeto(f.datos));
        if (r.success) dibujos.push(r.data);
        vistos.add(f.slug);
      }
      return dibujos;
    },
  };
}
