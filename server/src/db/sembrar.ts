import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Pool, ResultSetHeader } from "mysql2/promise";
import { Proceso } from "../../../shared/contratos/proceso.js";

export type Sembrado = {
  tallerId: number;
  piezaId: number;
  procesoId: number;
  loteId: number;
  /** Abre "Mi taller". */
  claveMaestro: string;
  /** Cada clave abre "Mi pieza" de esa persona. */
  clientes: { id: number; apodo: string; clavePrivada: string }[];
};

type Semilla = {
  taller: { nombre: string; oficio: string; localidad: string; ficticio: boolean };
  pieza: {
    nombre: string; color: string; precio: number; libre_por_pieza: number; altura_cm: number; existencias: number;
    foto: string | null; glb: string | null; etiqueta_modelo: string | null; estado: string;
  };
  proceso: { version: number; relato: string; pasos: string; estado: string };
  lote: { lugares: number; guardados_puesto: number; guardados_rotura: number; costo: number; paso_limite: string; estado: string };
  eventos: { paso: string; tipo: string; ocurrio_en: string }[];
  clientes: { apodo: string }[];
  apartados: { cliente: string; turno: number; estado: string }[];
};

const nuevaClave = () => randomBytes(16).toString("hex");

// Se busca hacia arriba: compilado corre desde server/dist/server/src/db, y demo/ no se copia a dist.
function carpetaDemo(): string {
  for (let dir = path.dirname(fileURLToPath(import.meta.url)); ; dir = path.dirname(dir)) {
    const demo = path.join(dir, "demo");
    if (existsSync(path.join(demo, "semilla.json"))) return demo;
    if (dir === path.dirname(dir)) throw new Error("No se encontró demo/semilla.json");
  }
}

async function leerSemilla() {
  const leer = (nombre: string) => readFile(path.join(carpetaDemo(), nombre), "utf8");
  const semilla: Semilla = JSON.parse(await leer("semilla.json"));
  const relato = (await leer(semilla.proceso.relato)).trim();
  const { pasos } = Proceso.parse(JSON.parse(await leer(semilla.proceso.pasos)));
  return { semilla, relato, pasos };
}

/**
 * Crea en un espacio su propia copia de la demo ("Ejemplo ficticio"), con claves nuevas.
 * Va en una transacción: queda completa o no queda nada. Borrar el espacio la borra (ON DELETE CASCADE).
 */
export async function sembrar(pool: Pool, espacioId: number): Promise<Sembrado> {
  const { semilla, relato, pasos } = await leerSemilla();
  const { taller, pieza, proceso, lote } = semilla;
  const conexion = await pool.getConnection();
  const insertar = async (tabla: string, fila: Record<string, unknown>) =>
    (await conexion.query<ResultSetHeader>("INSERT INTO ?? SET ?", [tabla, fila]))[0].insertId;

  try {
    await conexion.beginTransaction();

    const claveMaestro = nuevaClave();
    const tallerId = await insertar("talleres", { ...taller, espacio_id: espacioId, clave_maestro: claveMaestro });
    const piezaId = await insertar("piezas", { ...pieza, taller_id: tallerId });
    const procesoId = await insertar("procesos", { pieza_id: piezaId, version: proceso.version, relato, estado: proceso.estado, permiso_publicar: 1 });
    for (const [i, p] of pasos.entries()) {
      await insertar("pasos", {
        proceso_id: procesoId, orden: i + 1, slug: p.id, titulo: p.titulo, cita: p.cita,
        duracion_dicha: p.duracionDicha, reservado: p.reservado, escena: JSON.stringify(p.escena),
      });
    }

    const loteId = await insertar("lotes", { ...lote, taller_id: tallerId, pieza_id: piezaId, proceso_id: procesoId });
    // En orden: el punto actual de la pieza sale del último aviso por id.
    for (const e of semilla.eventos) {
      await insertar("eventos_paso", { lote_id: loteId, paso_id: e.paso, tipo: e.tipo, ocurrio_en: new Date(e.ocurrio_en) });
    }

    const clientes: Sembrado["clientes"] = [];
    for (const { apodo } of semilla.clientes) {
      const clavePrivada = nuevaClave();
      const id = await insertar("clientes", { espacio_id: espacioId, apodo, clave_privada: clavePrivada });
      clientes.push({ id, apodo, clavePrivada });
    }
    for (const a of semilla.apartados) {
      const cliente = clientes.find((c) => c.apodo === a.cliente);
      if (!cliente) throw new Error(`demo/semilla.json: el apartado de "${a.cliente}" no tiene cliente`);
      await insertar("apartados", { lote_id: loteId, cliente_id: cliente.id, turno: a.turno, estado: a.estado });
    }

    await conexion.commit();
    return { tallerId, piezaId, procesoId, loteId, claveMaestro, clientes };
  } catch (e) {
    await conexion.rollback();
    throw e;
  } finally {
    conexion.release();
  }
}
