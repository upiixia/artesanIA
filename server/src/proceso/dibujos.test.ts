import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { BIBLIOTECA } from "../../../biblioteca/indice.js";
import { crearApp } from "../app.js";
import { crearMotorGrabado } from "../ia/fakes.js";
import type { DibujoComponente, Motor, Uso } from "../ia/interfaces.js";
import { crearIa } from "../ia/proveedor.js";
import { rutaProcesos } from "../rutas/procesos.js";
import type { Cola, Encargo, Trabajo } from "../trabajos/cola.js";
import { CLAVE_PRUEBA, crearAlmacenMemoria } from "./almacen-memoria.js";
import { crearDibujante, leerTope, TOPE_POR_DEFECTO, type AlmacenDibujos } from "./dibujos.js";

const demo = (nombre: string) => readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8");
const relato = demo("relato-jarra.txt").trim();
const TINA = JSON.parse(demo("tina-de-esmalte.json")) as DibujoComponente;

function colaMemoria() {
  const encargos: Encargo[] = [];
  const pendientes: Trabajo[] = [];
  const fallidos: string[] = [];
  const cola: Cola = {
    async encolar(e) {
      if (encargos.some((x) => x.llaveUnica === e.llaveUnica)) return false;
      pendientes.push({ id: encargos.push(e), tipo: e.tipo, entrada: structuredClone(e.entrada), intentos: 1 });
      return true;
    },
    tomar: async () => pendientes.shift() ?? null,
    terminar: async () => undefined,
    async fallar(t, error, reintentar) {
      fallidos.push(error);
      if (reintentar) pendientes.push({ ...t, intentos: t.intentos + 1 });
    },
  };
  return { cola, encargos, fallidos };
}

/** Un taller en memoria, con el motor grabado salvo que la prueba dé otro. */
function taller(motor: Motor = crearMotorGrabado()) {
  const llamadas: Uso[] = [];
  const guardados: { estado: string; dibujo: DibujoComponente }[] = [];
  const preguntados: number[] = [];
  const almacen: AlmacenDibujos = {
    duenoDePieza: async (id) => (id === 1 ? { espacioId: 7, pieza: "Jarra azul" } : null),
    descartado: async (_e, slug) => guardados.some((g) => g.dibujo.slug === slug && g.estado === "descartado"),
    galeria: () => ({
      existentes: async () => [...BIBLIOTECA, ...guardados.filter((g) => g.estado !== "descartado").map((g) => g.dibujo)],
      aprobadosDe: async (tipo) => BIBLIOTECA.filter((c) => c.tipo === tipo),
      guardarBorrador: async (dibujo) => void guardados.push({ estado: "borrador", dibujo }),
      generacionesDeHoy: async () => 0,
    }),
  };
  const biblioteca = { aprobados: async () => BIBLIOTECA };
  const ia = crearIa({ motor, registrar: async (l) => void llamadas.push(l.uso) });
  const { cola, encargos, fallidos } = colaMemoria();
  const dibujante = crearDibujante({ almacen, biblioteca, cola, ia, grabada: motor.grabado, topeDiario: 10 });
  const deps = {
    almacen: crearAlmacenMemoria(), biblioteca, ia, grabada: motor.grabado, dibujante,
    preguntar: async (id: number) => void preguntados.push(id),
  };
  return { deps, guardados, encargos, fallidos, llamadas, preguntados };
}

/** La pantalla real: manda el relato y consulta hasta que ya no falta nada o se acaba el tiempo. */
async function pantalla(t: TestContext, deps: Parameters<typeof rutaProcesos>[0]) {
  const servidor = crearApp({ almacen: null, dirWeb: null, rutas: [rutaProcesos(deps)] }).listen(0, "127.0.0.1");
  await new Promise((listo) => servidor.once("listening", listo));
  t.after(() => new Promise((listo) => servidor.close(listo)));
  const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/procesos`;
  const headers = { "content-type": "application/json", "x-clave-maestro": CLAVE_PRUEBA };
  const ver = async (id: number) => (await fetch(`${base}/${id}`, { headers })).json() as Promise<any>;
  return {
    ver,
    contar: async () => (await (await fetch(base, { method: "POST", headers, body: JSON.stringify({ piezaId: 1, relato }) })).json() as any).id as number,
    async hasta(id: number, listo: (vista: any) => boolean) {
      for (let i = 0; i < 100; i++) {
        const vista = await ver(id);
        if (listo(vista)) return vista;
        await new Promise((ok) => setTimeout(ok, 10));
      }
      return ver(id);
    },
  };
}
const sinFaltantes = (v: any) => v.estado === "borrador" && v.avance.faltantesSinDibujar === 0;

test("lo_que_falta_se_dibuja_solo_y_queda_como_borrador", async (t) => {
  const { deps, guardados, preguntados } = taller();
  const p = await pantalla(t, deps);
  const id = await p.contar();
  const vista = await p.hasta(id, sinFaltantes);
  assert.equal(vista.avance.faltantesSinDibujar, 0);
  assert.deepEqual(guardados.map((g) => [g.estado, g.dibujo]), [["borrador", TINA]]);
  // La escena no cambia sola: sigue con su sustituto hasta que la maestra apruebe.
  const esmaltar = vista.pasos.find((x: any) => x.escena.faltantes.length);
  assert.deepEqual(esmaltar.escena.faltantes.map((f: any) => f.slug), ["tina-de-esmalte"]);
  assert.ok(esmaltar.escena.capas.some((c: any) => c.componente === "cubeta"));
  // Y se buscaron preguntas para ese proceso, una sola vez.
  assert.deepEqual(preguntados, [id]);
});

test("el_segundo_relato_reutiliza_el_dibujo_y_no_llama_a_la_IA", async (t) => {
  const { deps, guardados, llamadas, encargos } = taller();
  const p = await pantalla(t, deps);
  await p.hasta(await p.contar(), sinFaltantes);
  await deps.dibujante.avanzar();
  const revisados = llamadas.filter((u) => u === "revisar-dibujo").length;
  assert.equal(revisados, 1);
  await p.hasta(await p.contar(), sinFaltantes);
  await deps.dibujante.avanzar();
  assert.equal(encargos.length, 2);
  assert.equal(guardados.length, 1);
  assert.equal(llamadas.filter((u) => u === "revisar-dibujo").length, revisados);
});

test("un_dibujo_que_el_taller_descarto_no_se_vuelve_a_hacer", async (t) => {
  const { deps, guardados, llamadas } = taller();
  guardados.push({ estado: "descartado", dibujo: TINA });
  const p = await pantalla(t, deps);
  const vista = await p.hasta(await p.contar(), (v) => v.estado === "borrador");
  await deps.dibujante.encargar({ ...vista, vencido: false });
  await deps.dibujante.avanzar();
  assert.deepEqual([vista.pasos.length, guardados.length, llamadas.includes("dibujar-componente")], [7, 1, false]);
});

test("con_un_modelo_real_mide_lo_mismo_que_su_sustituto_y_si_falla_el_proceso_sigue", async (t) => {
  const grabado = crearMotorGrabado();
  const pedidos: { ancho: number; alto: number }[] = [];
  const { deps, guardados, fallidos } = taller({
    grabado: false,
    modelo: () => "modelo-de-prueba",
    async llamar(uso, entrada, senal) {
      if (uso !== "dibujar-componente") return grabado.llamar(uso, entrada, senal);
      pedidos.push(entrada as { ancho: number; alto: number });
      return { salida: { nada: true }, tokens: 1 };
    },
  });
  const p = await pantalla(t, deps);
  const id = await p.contar();
  await p.hasta(id, (v) => v.estado === "borrador" && pedidos.length === 2);
  await deps.dibujante.avanzar();
  const cubeta = BIBLIOTECA.find((c) => c.slug === "cubeta")!;
  // Dos intentos y no más, aunque la pantalla siga consultando.
  for (let i = 0; i < 5; i++) await p.ver(id);
  await deps.dibujante.avanzar();
  assert.deepEqual(pedidos.map(({ ancho, alto }) => [ancho, alto]), [[cubeta.ancho, cubeta.alto], [cubeta.ancho, cubeta.alto]]);
  assert.equal(fallidos.length, 1);
  assert.match(fallidos[0], /^No se dibujó/);
  const vista = await p.ver(id);
  assert.deepEqual([vista.estado, vista.pasos.length, vista.avance.faltantesSinDibujar, guardados.length], ["borrador", 7, 1, 0]);
});

test("si_las_preguntas_fallan_los_dibujos_siguen", async (t) => {
  const { deps, guardados } = taller();
  const p = await pantalla(t, { ...deps, preguntar: async () => { throw new Error("sin red"); } });
  await p.hasta(await p.contar(), sinFaltantes);
  assert.equal(guardados.length, 1);
});

test("el_tope_diario_se_lee_sin_gastar_de_mas", () => {
  assert.deepEqual([undefined, "", " 5 ", "0", "muchos", "-1"].map(leerTope), [TOPE_POR_DEFECTO, TOPE_POR_DEFECTO, 5, 0, 0, 0]);
});
