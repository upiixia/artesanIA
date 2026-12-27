import type { Pool, RowDataPacket } from "mysql2/promise";
import { Componente } from "../../../shared/contratos/proceso.js";
import { MODELO_GRABADO } from "../ia/fakes.js";
import type { DibujoComponente } from "../ia/interfaces.js";
import type { AlmacenDibujos } from "./dibujos.js";

const comoObjeto = (valor: unknown) => (typeof valor === "string" ? JSON.parse(valor) : valor);

export function almacenDibujosMysql(pool: Pool): AlmacenDibujos {
  /** Lo que ve el espacio. Si tiene su propio renglón de un dibujo, ese manda sobre el común. */
  async function vigentes(espacioId: number) {
    const [filas] = await pool.query<RowDataPacket[]>(
      `SELECT slug, tipo, estado, datos FROM componentes
        WHERE espacio_id IS NULL OR espacio_id = ? ORDER BY slug, (espacio_id IS NULL)`, [espacioId]);
    const porSlug = new Map<string, RowDataPacket>();
    for (const f of filas) if (!porSlug.has(f.slug)) porSlug.set(f.slug, f);
    return [...porSlug.values()].flatMap((f): { estado: string; dibujo: DibujoComponente }[] => {
      const r = Componente.safeParse(comoObjeto(f.datos));
      return r.success ? [{ estado: f.estado, dibujo: r.data }] : [];
    });
  }

  return {
    async duenoDePieza(piezaId) {
      const [[f]] = await pool.query<RowDataPacket[]>(
        "SELECT t.espacio_id, p.nombre FROM piezas p JOIN talleres t ON t.id = p.taller_id WHERE p.id = ?", [piezaId]);
      return f ? { espacioId: f.espacio_id, pieza: f.nombre } : null;
    },

    async descartado(espacioId, slug) {
      const [filas] = await pool.query<RowDataPacket[]>(
        "SELECT 1 FROM componentes WHERE espacio_id = ? AND slug = ? AND estado = 'descartado'", [espacioId, slug]);
      return filas.length > 0;
    },

    galeria: (espacioId) => ({
      existentes: async () => (await vigentes(espacioId)).filter((v) => v.estado !== "descartado").map((v) => v.dibujo),
      aprobadosDe: async (tipo) =>
        (await vigentes(espacioId)).filter((v) => v.estado === "aprobado" && v.dibujo.tipo === tipo).map((v) => v.dibujo),
      async guardarBorrador(c) {
        // Si alguien guardó antes ese dibujo, el suyo se queda: nunca se pisa lo que una persona ya decidió.
        await pool.query(
          `INSERT INTO componentes (slug, tipo, etiquetas, datos, origen, estado, espacio_id)
           VALUES (?, ?, ?, ?, 'ia', 'borrador', ?) ON DUPLICATE KEY UPDATE slug = slug`,
          [c.slug, c.tipo, JSON.stringify(c.etiquetas), JSON.stringify(c), espacioId]);
      },
      async generacionesDeHoy() {
        // Las grabaciones no cuestan: no cuentan para el tope. Las que salieron mal sí se pagaron.
        const [[f]] = await pool.query<RowDataPacket[]>(
          "SELECT COUNT(*) AS n FROM llamadas_ia WHERE uso = 'dibujar-componente' AND modelo <> ? AND creado_en >= CURRENT_DATE()",
          [MODELO_GRABADO]);
        return Number(f.n);
      },
    }),
  };
}
