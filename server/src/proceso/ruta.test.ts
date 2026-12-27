import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { BIBLIOTECA } from "../../../biblioteca/indice.js";
import { crearApp } from "../app.js";
import { crearMotorGrabado } from "../ia/fakes.js";
import { crearIa } from "../ia/proveedor.js";
import { rutaProcesos } from "../rutas/procesos.js";
import { crearAlmacenMemoria } from "./almacen-memoria.js";
import type { Dependencias } from "./servicio.js";

const relato = readFileSync(new URL("../../../demo/relato-jarra.txt", import.meta.url), "utf8").trim();

async function conServidor(deps: Dependencias | null, usar: (base: string) => Promise<void>) {
  const servidor = crearApp({ almacen: null, dirWeb: null, rutas: [rutaProcesos(deps)] }).listen(0);
  try {
    await usar(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}`);
  } finally {
    await new Promise<void>((ok) => servidor.close(() => ok()));
  }
}

const pedir = (base: string, ruta: string, init?: RequestInit) =>
  fetch(`${base}/api${ruta}`, { ...init, headers: { "content-type": "application/json" } });

test("sin_base_de_datos_las_rutas_de_procesos_contestan_503", async () => {
  await conServidor(null, async (base) => {
    const r = await pedir(base, "/procesos", { method: "POST", body: JSON.stringify({ piezaId: 1, relato }) });
    assert.equal(r.status, 503);
    assert.equal((await r.json() as { error: { codigo: string } }).error.codigo, "sin-base-de-datos");
  });
});

test("crear_un_proceso_responde_202_y_se_puede_leer_despues", async () => {
  const deps: Dependencias = {
    almacen: crearAlmacenMemoria(),
    biblioteca: { aprobados: async () => BIBLIOTECA },
    ia: crearIa({ motor: crearMotorGrabado() }),
  };
  await conServidor(deps, async (base) => {
    const alta = await pedir(base, "/procesos", { method: "POST", body: JSON.stringify({ piezaId: 1, relato }) });
    assert.equal(alta.status, 202);
    const { id } = await alta.json() as { id: number };

    let vista: { estado: string; pasos: unknown[] } = { estado: "generando", pasos: [] };
    for (let i = 0; i < 50 && vista.estado === "generando"; i++) {
      await new Promise((ok) => setTimeout(ok, 20));
      vista = await (await pedir(base, `/procesos/${id}`)).json() as typeof vista;
    }
    assert.equal(vista.estado, "borrador");
    assert.equal(vista.pasos.length, 7);
  });
});

test("un_id_que_no_es_numero_responde_400_y_un_relato_vacio_tambien", async () => {
  const deps: Dependencias = { almacen: crearAlmacenMemoria(), biblioteca: { aprobados: async () => BIBLIOTECA }, ia: null };
  await conServidor(deps, async (base) => {
    assert.equal((await pedir(base, "/procesos/abc")).status, 400);
    const vacio = await pedir(base, "/procesos", { method: "POST", body: JSON.stringify({ piezaId: 1, relato: "   " }) });
    assert.equal(vacio.status, 400);
  });
});
