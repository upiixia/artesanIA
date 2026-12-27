import { once } from "node:events";
import type { ChildProcess } from "node:child_process";

/** Un proceso que terminó solo tiene `exitCode`; uno que mató el sistema, `signalCode`. */
export const sigueVivo = (p: ChildProcess) => p.exitCode === null && p.signalCode === null;

/** Detiene el proceso y espera a que termine. Si ya había muerto, no espera nada. */
export async function apagar(proceso: ChildProcess | undefined): Promise<void> {
  if (!proceso || !sigueVivo(proceso)) return;
  const termino = once(proceso, "exit");
  proceso.kill();
  await termino;
}
