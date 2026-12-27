import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { crearApp } from "../app.js";
import type { AlmacenFila, LoteDeFila } from "../db/consultas-fila.js";
import type { DatosLote } from "../db/consultas-lotes.js";
import { rutaFila } from "./fila.js";
import { vistaPublica } from "./lotes.js";

const leer = (nombre: string) => JSON.parse(readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8"));
const CLAVE = "m".repeat(32);
type Estado = LoteDeFila["apartados"][number]["estado"];

/** En memoria: 40 lugares, 8 guardados. Va en "pintar", el paso límite, salvo que se diga otra cosa. */
function almacenFake(estados: Estado[], cambios: Partial<LoteDeFila> = {}) {
  let lote: LoteDeFila = {
    id: 1, estado: "abierto", claveMaestro: CLAVE, lugares: 40, guardadosPuesto: 5, guardadosRotura: 3, rotas: 0,
    pasoLimite: "pintar", pasos: leer("proceso-jarra.json").pasos.map((p: { id: string }) => p.id),
    eventos: [{ id: 1, pasoId: "pintar", tipo: "empezo", ocurrioEn: new Date("2026-12-20T15:00:00Z") }],
    apartados: estados.map((estado, i) => ({ id: i + 1, clienteId: i + 1, turno: i + 1, estado, apodo: `Persona ${i + 1}` })),
    ...cambios,
  };
  const almacen: AlmacenFila = {
    lote: async (id) => (id === 1 ? structuredClone(lote) : null),
    async mover(id, decidir) {
      if (id !== 1) return null;
      const { rotas = lote.rotas, cambios } = decidir(structuredClone(lote));
      lote = { ...lote, rotas, apartados: lote.apartados.map((a) => ({ ...a, estado: cambios.find((c) => c.id === a.id)?.estado ?? a.estado })) };
      return { lote: structuredClone(lote), cambios };
    },
  };
  return { almacen, lote: () => lote, estado: (id: number) => lote.apartados.find((a) => a.id === id)!.estado };
}

const abiertos: { close(): void }[] = [];
after(() => abiertos.forEach((s) => s.close()));
function servidor(almacen: AlmacenFila) {
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [rutaFila({ almacen })] }).listen(0);
  abiertos.push(s);
  const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/lotes/`;
  return async (ruta: string, cuerpo?: unknown, clave: string | null = CLAVE) => {
    const r = await fetch(base + ruta, {
      method: cuerpo === undefined ? "GET" : "POST",
      headers: { "content-type": "application/json", ...(clave && { "x-clave-maestro": clave }) },
      ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
    });
    return { estado: r.status, cuerpo: r.headers.get("content-type")?.includes("json") ? await r.json() : null };
  };
}
const lleno = (enFila = 0): Estado[] => [...Array<Estado>(32).fill("confirmado"), ...Array<Estado>(enFila).fill("en-fila")];

test("registrar_rotas_deja_sin_pieza_al_ultimo_en_apartar", async () => {
  const f = almacenFake(lleno(1));
  const pedir = servidor(f.almacen);

  // Tres las cubren las guardadas por si algo se rompe: nadie pierde la suya.
  const tres = await pedir("1/rotas", { rotas: 3 });
  assert.equal(tres.estado, 200);
  assert.deepEqual([tres.cuerpo.rotas, tres.cuerpo.sinPieza], [3, []]);

  // La cuarta ya no alcanza. Es el total del lote, no "una más", y las del puesto no se tocan.
  const cuatro = await pedir("1/rotas", { rotas: 4 });
  assert.deepEqual(cuatro.cuerpo.sinPieza, [{ id: 32, turno: 32, apodo: "Persona 32" }]);
  assert.equal(f.estado(32), "cancelado");
  assert.equal(f.estado(33), "en-fila"); // su lugar se rompió: no pasa a la fila

  // El mismo total otra vez no le quita la pieza a nadie más.
  assert.deepEqual((await pedir("1/rotas", { rotas: 4 })).cuerpo.sinPieza, []);
  assert.equal(f.lote().apartados.filter((a) => a.estado === "confirmado").length, 31);

  // Lo que no puede ser no cambia nada.
  for (const rotas of [-1, 41, 1.5, "4", null]) {
    const r = await pedir("1/rotas", { rotas });
    assert.deepEqual([r.estado, r.cuerpo.error.codigo], [400, "rotas-invalidas"], String(rotas));
  }
  const menos = await pedir("1/rotas", { rotas: 2 });
  assert.deepEqual([menos.estado, menos.cuerpo.error.codigo], [409, "ya-habia-mas-rotas"]);
  assert.equal(f.lote().rotas, 4);
});

test("el_lugar_de_una_pieza_rota_no_se_puede_apartar", () => {
  const semilla = leer("semilla.json");
  const datos = (rotas?: number): DatosLote => ({
    id: 1, estado: "abierto", taller: { ...semilla.taller, claveMaestro: CLAVE },
    pieza: { id: 1, nombre: "Jarra azul", color: "azul", precio: 350, alturaCm: 24, librePorPieza: 200 },
    lugares: 40, guardadosPuesto: 5, guardadosRotura: 3, rotas, costo: 1200, pasoLimite: "pintar",
    pasos: leer("proceso-jarra.json").pasos, eventos: [], apartados: [{ id: 1, turno: 1, apodo: "Lupita", estado: "apartado" }],
  });
  const lugares = (rotas?: number) => vistaPublica(datos(rotas)).lugares;
  const intacto = { total: 40, guardados: 8, paraApartar: 32, apartados: 1, disponibles: 31 };
  assert.deepEqual(lugares(), intacto);
  assert.deepEqual(lugares(3), intacto); // las cubren las guardadas
  assert.deepEqual(lugares(10), { total: 40, guardados: 15, paraApartar: 25, apartados: 1, disponibles: 24 });
  assert.deepEqual(lugares(40), { total: 40, guardados: 40, paraApartar: 0, apartados: 1, disponibles: 0 });
});

test("cerrar_la_lista_pasa_los_lugares_a_la_fila", async () => {
  const f = almacenFake([...Array<Estado>(30).fill("confirmado"), "apartado", "apartado", "en-fila", "en-fila", "en-fila"]);
  const pedir = servidor(f.almacen);
  const antes = (await pedir("1/fila")).cuerpo;
  assert.equal(antes.hayQueConfirmar, true);
  assert.deepEqual(antes.sinConfirmar.map((a: { id: number }) => a.id), [31, 32]);
  assert.deepEqual(antes.enFila.map((a: { id: number }) => a.id), [33, 34, 35]);

  // Uno confirmó mientras la maestra veía la lista: conserva su lugar.
  f.lote().apartados[30].estado = "confirmado";
  const r = await pedir("1/cerrar-lista", { sinConfirmar: [31, 32] });
  assert.equal(r.estado, 200);
  assert.deepEqual(r.cuerpo.cedieron, [{ id: 32, turno: 32, apodo: "Persona 32" }]);
  assert.deepEqual(r.cuerpo.subieron, [{ id: 33, turno: 33, apodo: "Persona 33" }]);
  assert.deepEqual([31, 32, 33, 34].map(f.estado), ["confirmado", "cancelado", "apartado", "en-fila"]);

  // Un segundo toque con la misma lista no mueve a nadie.
  const otra = (await pedir("1/cerrar-lista", { sinConfirmar: [31, 32] })).cuerpo;
  assert.deepEqual([otra.cedieron, otra.subieron], [[], []]);

  for (const sinConfirmar of [undefined, "32", [1.5], [0], ["32"]])
    assert.equal((await pedir("1/cerrar-lista", { sinConfirmar })).estado, 400);

  // Antes del paso que eligió la maestra todavía no se le pide a nadie que confirme.
  const pronto = almacenFake(["apartado"], { eventos: [] });
  const temprano = await servidor(pronto.almacen)("1/cerrar-lista", { sinConfirmar: [1] });
  assert.deepEqual([temprano.estado, temprano.cuerpo.error.codigo], [409, "todavia-no-se-confirma"]);
  assert.equal(pronto.estado(1), "apartado");
});

test("sin_la_clave_del_taller_no_se_registra_nada", async () => {
  const f = almacenFake(lleno());
  const antes = structuredClone(f.lote());
  const pedir = servidor(f.almacen);
  // La clave va antes que el cuerpo: con uno inválido se contesta lo mismo.
  const casos: [string, unknown][] = [["1/rotas", { rotas: 9 }], ["1/rotas", {}], ["1/cerrar-lista", { sinConfirmar: [1] }], ["1/fila", undefined]];
  for (const [ruta, cuerpo] of casos) {
    const sin = await pedir(ruta, cuerpo, null);
    assert.deepEqual([sin.estado, sin.cuerpo.error.codigo], [401, "falta-la-clave"], ruta);
    const mala = await pedir(ruta, cuerpo, "x".repeat(32));
    assert.deepEqual([mala.estado, mala.cuerpo.error.codigo], [403, "clave-incorrecta"], ruta);
  }
  assert.deepEqual(f.lote(), antes);
  assert.equal((await pedir("2/rotas", { rotas: 1 })).estado, 404);
  assert.equal((await pedir("nada/rotas", { rotas: 1 })).estado, 400);
  // La respuesta a la maestra no repite su clave ni las de nadie.
  assert.equal(JSON.stringify((await pedir("1/fila")).cuerpo).includes(CLAVE), false);

  // Con el lote entregado ya no se mueve nada.
  const fin = servidor(almacenFake(lleno(), { estado: "entregado" }).almacen);
  assert.equal((await fin("1/rotas", { rotas: 9 })).estado, 409);
  assert.equal((await fin("1/cerrar-lista", { sinConfirmar: [1] })).estado, 409);
});
