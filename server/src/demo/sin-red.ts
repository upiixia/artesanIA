import { Socket } from "node:net";

/** A dónde quiso salir una conexión, o null si es a esta misma máquina. */
export function destinoAjeno(args: unknown[]): string | null {
  // `net.connect` manda sus argumentos ya normalizados, dentro de un arreglo.
  const [primero, segundo] = Array.isArray(args[0]) ? (args[0] as unknown[]) : args;
  const opciones = typeof primero === "object" && primero !== null ? (primero as { path?: string; host?: string; port?: unknown }) : null;
  if (opciones?.path || (typeof primero === "string" && !/^\d+$/.test(primero))) return null;
  const host = opciones ? opciones.host : typeof segundo === "string" ? segundo : undefined;
  if (!host || /^(localhost|127\.\d+\.\d+\.\d+|\[?::1\]?)$/.test(host)) return null;
  return `${host}:${String(opciones ? opciones.port : primero)}`;
}

/**
 * Corta y apunta toda conexión fuera de esta máquina: fetch, el SDK de la IA y el MCP pasan por aquí.
 * Solo para pruebas. Devuelve lo que se intentó y cómo quitar la vigilancia.
 */
export function vigilarLaRed(): { intentos: string[]; quitar: () => void } {
  const intentos: string[] = [];
  const conectar = Socket.prototype.connect;
  Socket.prototype.connect = function (this: Socket, ...args: unknown[]) {
    const destino = destinoAjeno(args);
    if (destino === null) return Reflect.apply(conectar, this, args) as Socket;
    intentos.push(destino);
    return this.destroy(new Error(`Sin red en esta prueba: ${destino}`));
  } as typeof conectar;
  return { intentos, quitar: () => void (Socket.prototype.connect = conectar) };
}
