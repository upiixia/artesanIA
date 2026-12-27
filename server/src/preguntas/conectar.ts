import type { Pool } from "mysql2/promise";
import { crearIa, elegirMotor, registrarEnMysql } from "../ia/proveedor.js";
import { crearFuentes } from "../mcp/fuentes.js";
import { almacenPreguntasMysql } from "./almacen-mysql.js";
import { crearServicioPreguntas, type ServicioPreguntas } from "./servicio.js";

const servicios = new WeakMap<Pool, ServicioPreguntas>();

/**
 * El servicio real, uno por conexión: quien genera un proceso y la ruta comparten las fuentes consultadas.
 * Después de generar un proceso: `await servicioDePreguntas(pool).generarParaProceso(id)`.
 */
export function servicioDePreguntas(pool: Pool): ServicioPreguntas {
  let servicio = servicios.get(pool);
  if (!servicio) {
    servicio = crearServicioPreguntas({
      almacen: almacenPreguntasMysql(pool),
      fuentes: crearFuentes(process.env),
      ia: crearIa({ motor: elegirMotor(process.env), registrar: registrarEnMysql(pool) }),
    });
    servicios.set(pool, servicio);
  }
  return servicio;
}
