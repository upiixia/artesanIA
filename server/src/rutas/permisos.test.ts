import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { crearApp } from "../app.js";
import type { AlmacenPermisos, ProcesoConPermisos } from "../db/consultas-permisos.js";
import { rutaPermisos } from "./permisos.js";

const CLAVE = "a".repeat(32);

/** Fake: una pieza con dos versiones aprobadas (1 y 2) y un borrador (3). */
function fake({ esVisita = false } = {}) {
  const procesos = new Map<number, ProcesoConPermisos>([1, 2, 3].map((id) => [id, {
    id, estado: id === 3 ? "borrador" : "aprobado", permisos: { publicar: id === 1, biblioteca: false }, esVisita, dibujos: ["tina-de-esmalte"],
  }]));
  const comun = new Set<string>();
  const almacen: AlmacenPermisos = {
    claveDe: async (id) => (procesos.has(id) ? CLAVE : null),
    leer: async (id) => structuredClone(procesos.get(id) ?? null),
    async cambiar(id, decidir) {
      const p = procesos.get(id);
      if (!p) return null;
      const c = decidir(structuredClone(p));
      if (c.retirarTodas) for (const otro of procesos.values()) otro.permisos.publicar = false;
      p.permisos = c.permisos;
      c.compartir.forEach((slug) => comun.add(slug));
      return structuredClone(p);
    },
  };
  /** Lo que enseña la pieza: la última versión aprobada que tiene permiso. */
  const publico = () => [...procesos.values()].filter((p) => p.estado === "aprobado" && p.permisos.publicar).at(-1)?.id ?? null;
  return { almacen, comun, publico };
}

async function con(almacen: AlmacenPermisos, usar: (pedir: (id: number | string, cuerpo?: unknown, clave?: string | null) => Promise<{ estado: number; json: any }>) => Promise<void>) {
  const servidor = crearApp({ almacen: null, dirWeb: null, rutas: [rutaPermisos({ almacen })] }).listen(0);
  try {
    await usar(async (id, cuerpo, clave = CLAVE) => {
      const r = await fetch(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/procesos/${id}/permisos`, {
        method: cuerpo === undefined ? "GET" : "PATCH",
        headers: { "content-type": "application/json", ...(clave ? { "x-clave-maestro": clave } : {}) },
        ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
      });
      return { estado: r.status, json: await r.json() };
    });
  } finally {
    servidor.close();
  }
}

test("los_dos_permisos_se_guardan_por_separado", async () => {
  await con(fake().almacen, async (pedir) => {
    assert.deepEqual((await pedir(2)).json.permisos, { publicar: false, biblioteca: false });
    assert.deepEqual((await pedir(2, { publicar: true })).json.permisos, { publicar: true, biblioteca: false });
    assert.deepEqual((await pedir(2, { biblioteca: true })).json.permisos, { publicar: true, biblioteca: true });
    assert.deepEqual((await pedir(2, { publicar: false })).json.permisos, { publicar: false, biblioteca: true });
    assert.deepEqual((await pedir(2)).json.permisos, { publicar: false, biblioteca: true });
  });
});

test("sin_permiso_de_biblioteca_los_dibujos_no_salen_de_su_espacio", async () => {
  const { almacen, comun } = fake();
  await con(almacen, async (pedir) => {
    await pedir(2, { publicar: true });
    await pedir(2, { biblioteca: false });
    assert.deepEqual([...comun], []);
    assert.equal((await pedir(2, { biblioteca: true })).json.soloEnTuCopia, false);
    assert.deepEqual([...comun], ["tina-de-esmalte"]);
  });
  // Una visita de la demo puede dar el permiso, pero no le cambia la biblioteca a nadie.
  const visita = fake({ esVisita: true });
  await con(visita.almacen, async (pedir) => {
    const { json } = await pedir(2, { biblioteca: true });
    assert.deepEqual([json.permisos.biblioteca, json.soloEnTuCopia, [...visita.comun]], [true, true, []]);
  });
});

test("retirar_el_relato_oculta_el_proceso_publico", async () => {
  const { almacen, publico } = fake();
  await con(almacen, async (pedir) => {
    await pedir(2, { publicar: true });
    assert.equal(publico(), 2);
    await pedir(2, { publicar: false });
    assert.equal(publico(), null); // tampoco se asoma la versión 1
  });
});

test("un_proceso_sin_aprobar_no_se_publica", async () => {
  await con(fake().almacen, async (pedir) => {
    const { estado, json } = await pedir(3, { publicar: true });
    assert.deepEqual([estado, json.error.codigo], [409, "falta-aprobar"]);
  });
});

test("solo_el_taller_cambia_sus_permisos", async () => {
  const { almacen, publico } = fake();
  await con(almacen, async (pedir) => {
    assert.equal((await pedir(1, { publicar: false }, null)).estado, 401);
    assert.equal((await pedir(1, { nada: 1 }, "b".repeat(32))).estado, 403);
    assert.equal((await pedir(99, { publicar: false })).estado, 404);
    assert.equal((await pedir("x", { publicar: false })).estado, 400);
    for (const malo of [{}, { publicar: "si" }, { publicar: true, otro: 1 }]) assert.equal((await pedir(1, malo)).estado, 400);
  });
  assert.equal(publico(), 1);
});
