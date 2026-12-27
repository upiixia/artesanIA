import { z } from "zod";
import { crearMotorGrabado } from "./fakes.js";
import {
  ErrorDeIa, SALIDAS, type Entradas, type Ia, type Motor, type Registrar, type Respuesta, type Salida, type Uso,
} from "./interfaces.js";

export const TIEMPO_MAXIMO_MS = 30_000;

/** Crea el motor real con la llave. null mientras no haya proveedor elegido (ver modelos.ts). */
export type CrearMotorReal = (llave: string) => Motor;
const MOTOR_REAL: CrearMotorReal | null = null;

/** El real solo con llave y sin DEMO_MODE=1; en cualquier otro caso, las respuestas grabadas. */
export function elegirMotor(
  variables: Record<string, string | undefined>,
  crearReal: CrearMotorReal | null = MOTOR_REAL,
): Motor {
  const llave = variables.IA_API_KEY?.trim();
  return llave && crearReal && variables.DEMO_MODE !== "1" ? crearReal(llave) : crearMotorGrabado();
}

export const registrarEnMysql =
  (base: { query(sql: string, valores: unknown[]): Promise<unknown> }): Registrar =>
  async ({ uso, modelo, ms, tokens, valido }) => {
    await base.query("INSERT INTO llamadas_ia (uso, modelo, ms, tokens, valido) VALUES (?, ?, ?, ?, ?)", [
      uso, modelo, ms, tokens, valido,
    ]);
  };

/** Lo que el esquema no cubre: la respuesta solo puede hablar de los pasos que se le dieron. */
function pasosAjenos<U extends Uso>(uso: U, entrada: Entradas[U], datos: Salida<U>): string[] {
  const dados = "pasos" in entrada ? new Set(entrada.pasos.map((p) => p.id)) : null;
  if (uso === "reconocer-paso") {
    const { pasoId } = datos as Salida<"reconocer-paso">;
    return pasoId === null || dados!.has(pasoId) ? [] : [pasoId];
  }
  if (uso === "dirigir-escenas")
    return (datos as Salida<"dirigir-escenas">).escenas.map((e) => e.pasoId).filter((id) => !dados!.has(id));
  return [];
}

export type OpcionesIa = { motor: Motor; registrar?: Registrar; tiempoMaximoMs?: number };

export function crearIa({ motor, registrar, tiempoMaximoMs = TIEMPO_MAXIMO_MS }: OpcionesIa): Ia {
  async function llamar<U extends Uso>(uso: U, entrada: Entradas[U]): Promise<Respuesta<U>> {
    const inicio = performance.now();
    const corte = new AbortController();
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let tokens: number | null = null;
    let valido = false;
    try {
      const vencido = new Promise<never>((_, rechazar) => {
        reloj = setTimeout(() => {
          rechazar(new ErrorDeIa("tardo-demasiado", `La IA tardó más de ${tiempoMaximoMs / 1000} segundos`));
          corte.abort();
        }, tiempoMaximoMs);
      });
      const r = await Promise.race([motor.llamar(uso, entrada, corte.signal), vencido]);
      tokens = r.tokens;
      const v = SALIDAS[uso].safeParse(r.salida);
      if (!v.success) throw new ErrorDeIa("no-valida", z.prettifyError(v.error));
      const datos = v.data as Salida<U>;
      const ajenos = pasosAjenos(uso, entrada, datos);
      if (ajenos.length) throw new ErrorDeIa("no-valida", `Pasos que no están en la lista: ${ajenos.join(", ")}`);
      valido = true;
      return { datos, grabada: motor.grabado };
    } catch (e) {
      if (e instanceof ErrorDeIa) throw e;
      // El detalle del proveedor queda como causa, para el registro del servidor: nunca en el mensaje.
      throw new ErrorDeIa("no-respondio", "La IA no respondió", e);
    } finally {
      clearTimeout(reloj);
      const ms = Math.round(performance.now() - inicio);
      // Medir no puede tirar la respuesta: si la base falla, se avisa y se sigue.
      await registrar?.({ uso, modelo: motor.modelo(uso), ms, tokens, valido }).catch((e: unknown) =>
        console.error(`No se registró la llamada de IA (${uso}):`, e instanceof Error ? e.message : e),
      );
    }
  }

  return {
    transcribir: (e) => llamar("transcribir", e),
    extraerPasos: (e) => llamar("extraer-pasos", e),
    dirigirEscenas: (e) => llamar("dirigir-escenas", e),
    dibujarComponente: (e) => llamar("dibujar-componente", e),
    revisarDibujo: (e) => llamar("revisar-dibujo", e),
    reconocerPaso: (e) => llamar("reconocer-paso", e),
  };
}
