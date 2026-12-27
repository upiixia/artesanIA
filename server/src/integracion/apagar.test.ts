import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { after, test } from "node:test";
import { apagar } from "./apagar.js";

// Aunque una aserción falle, ningún proceso se queda encendido: dejaría colgada la corrida.
const abiertos: ChildProcess[] = [];
after(() => abiertos.forEach((p) => p.kill("SIGKILL")));

const vivo = async () => {
  const p = spawn(process.execPath, ["-e", "console.log('listo'); setInterval(() => {}, 1000)"], { stdio: ["ignore", "pipe", "ignore"] });
  abiertos.push(p);
  await once(p.stdout!, "data");
  return p;
};
/** Una espera sin fin se vuelve una falla que se entiende. */
const aTiempo = (tarea: Promise<void>) =>
  Promise.race([tarea.then(() => "terminó"), new Promise<string>((r) => setTimeout(() => r("se colgó"), 2000))]);

test("apagar_espera_a_que_el_proceso_termine", async () => {
  const p = await vivo();
  assert.equal(await aTiempo(apagar(p)), "terminó");
  assert.equal(p.signalCode, "SIGTERM");
});

test("apagar_no_se_cuelga_si_el_proceso_ya_habia_muerto", async () => {
  // Matado por el sistema: exitCode se queda en null y solo signalCode lo dice.
  const matado = await vivo();
  matado.kill("SIGKILL");
  await once(matado, "exit");
  assert.equal(matado.exitCode, null);
  assert.equal(await aTiempo(apagar(matado)), "terminó");

  const salio = spawn(process.execPath, ["-e", "process.exit(3)"]);
  await once(salio, "exit");
  assert.equal(await aTiempo(apagar(salio)), "terminó");
  assert.equal(await aTiempo(apagar(undefined)), "terminó");
});
