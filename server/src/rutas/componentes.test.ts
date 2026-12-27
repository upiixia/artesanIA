import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { crearApp } from "../app.js";
import type { AlmacenComponentes, Escena, FilaComponente, ProcesoDibujado } from "../db/consultas-componentes.js";
import { rutaComponentes } from "./componentes.js";

const CLAVE = "v".repeat(32); // la visita, espacio 1
const OTRA = "o".repeat(32); // otra visita, espacio 2

const dibujo = (slug: string) => ({
  slug, tipo: "objeto", descripcion: "Un dibujo de prueba", etiquetas: [slug], ancho: 4, alto: 4, paleta: ["#000000"],
  cuadros: [["0000", "0000", "0000", "0000"]],
});
const fila = (id: number, slug: string, cambios: Partial<FilaComponente> = {}): FilaComponente =>
  ({ id, slug, origen: "base", estado: "aprobado", espacioId: null, datos: dibujo(slug), ...cambios });

type Falta = [slug: string, sustituto: string];
const escena = (capas: string[], faltantes: Falta[] = []): Escena => ({
  version: 1, fondo: "taller", luz: "interior",
  capas: capas.map((componente) => ({ componente, x: 0, y: 0, movimiento: { tipo: "fijo" } })),
  pieza: { aspecto: "oculta", x: 0, y: 0, copias: 1 },
  faltantes: faltantes.map(([slug, sustituto]) => ({ slug, sustituto, tipo: "objeto", descripcion: "Un dibujo de prueba" })),
});

const proceso = (id: number, piezaId: number, ...escenas: Escena[]): ProcesoDibujado => ({ id, piezaId, escenas });
/** La jarra pide una tina que no existe y la sustituye con la cubeta. */
const JARRA = proceso(10, 100, escena(["torno", "cubeta"], [["tina", "cubeta"]]), escena(["torno", "horno"]));
const BASE = [fila(1, "taller"), fila(2, "torno"), fila(3, "cubeta"), fila(4, "horno")];
const borrador = (id: number, slug: string, espacioId: number | null = 1) =>
  fila(id, slug, { origen: "ia", estado: "borrador", espacioId });

/** En memoria, con las mismas reglas de la interfaz: una decisión sobre un renglón común se copia al espacio. */
function almacenFake(filas: FilaComponente[], procesos: Record<number, ProcesoDibujado[]> = { 1: [JARRA] }) {
  const tabla = structuredClone(filas);
  let siguiente = 1000;
  const ve = (f: FilaComponente, espacio: number) => f.espacioId === null || f.espacioId === espacio;
  const almacen: AlmacenComponentes = {
    espacioDeClave: async (clave) => (clave === CLAVE ? 1 : clave === OTRA ? 2 : null),
    procesos: async (espacio) => structuredClone(procesos[espacio] ?? []),
    porSlugs: async (espacio, slugs) => structuredClone(tabla.filter((f) => slugs.includes(f.slug) && ve(f, espacio))),
    async decidir(espacio, id, decidir) {
      const pedida = tabla.find((f) => f.id === id && ve(f, espacio));
      if (!pedida) return null;
      let vigente = tabla.find((f) => f.slug === pedida.slug && f.espacioId === espacio) ?? pedida;
      const estado = decidir(structuredClone(vigente));
      if (estado) {
        if (vigente.espacioId === null) tabla.push((vigente = { ...vigente, id: siguiente++, espacioId: espacio }));
        vigente.estado = estado;
      }
      return structuredClone(vigente);
    },
  };
  return { almacen, tabla };
}

const abiertos: { close(): void }[] = [];
after(() => abiertos.forEach((s) => s.close()));
function servidor(almacen: AlmacenComponentes) {
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [rutaComponentes({ almacen })] }).listen(0);
  abiertos.push(s);
  const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/`;
  const pedir = async (ruta: string, cuerpo?: unknown, clave: string | null = CLAVE) => {
    const r = await fetch(base + ruta, {
      method: cuerpo === undefined ? "GET" : "POST",
      headers: { "content-type": "application/json", ...(clave && { "x-clave-maestro": clave }) },
      ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
    });
    return { estado: r.status, cuerpo: await r.json() };
  };
  return {
    pedir,
    decidir: (id: number | string, decision: unknown, clave: string | null = CLAVE) =>
      pedir(`componentes/${id}/decision`, { decision }, clave),
    cuenta: async (id = 10, clave = CLAVE) => (await pedir(`procesos/${id}/como-se-dibujo`, undefined, clave)).cuerpo,
  };
}
const fallo = (r: { estado: number; cuerpo: { error?: { codigo: string } } }) => [r.estado, r.cuerpo.error?.codigo];

test("al_aprobar_el_dibujo_reemplaza_al_sustituto", async () => {
  const api = servidor(almacenFake([...BASE, borrador(50, "tina")]).almacen);
  const antes = (await api.cuenta()).dibujos;
  assert.deepEqual(antes, [{ id: 50, slug: "tina", estado: "borrador", sustituto: "cubeta", nuevo: true, dibujo: dibujo("tina") }]);

  const r = await api.decidir(50, "aprobar");
  assert.equal(r.estado, 200);
  assert.deepEqual(r.cuerpo, { componente: { id: 50, slug: "tina", estado: "aprobado", dibujo: dibujo("tina") } });
  assert.equal((await api.cuenta()).dibujos[0].estado, "aprobado");

  // El segundo toque responde igual; lo contrario se dice claro y no cambia nada.
  assert.deepEqual(await api.decidir(50, "aprobar"), r);
  assert.deepEqual(fallo(await api.decidir(50, "descartar")), [409, "ya-aprobado"]);
  assert.equal((await api.cuenta()).dibujos[0].estado, "aprobado");
});

test("aprobar_en_una_visita_no_cambia_la_biblioteca_comun", async () => {
  const f = almacenFake([...BASE, borrador(50, "tina", null)], { 1: [JARRA], 2: [{ ...JARRA, id: 20 }] });
  const api = servidor(f.almacen);
  const r = await api.decidir(50, "aprobar");
  assert.equal(r.estado, 200);
  assert.notEqual(r.cuerpo.componente.id, 50);
  assert.equal(f.tabla.find((x) => x.id === 50)!.estado, "borrador");
  assert.deepEqual([(await api.cuenta()).dibujos[0].estado, (await api.cuenta(20, OTRA)).dibujos[0].estado], ["aprobado", "borrador"]);

  // Con el id común o con el de la copia, el segundo toque no crea otra.
  assert.deepEqual(await api.decidir(50, "aprobar"), r);
  assert.deepEqual(await api.decidir(r.cuerpo.componente.id, "aprobar"), r);
  assert.equal(f.tabla.filter((x) => x.slug === "tina").length, 2);
});

test("cuenta_reutilizados_y_nuevos", async () => {
  // Sin dibujo todavía se cuenta el sustituto: taller, torno, cubeta y horno.
  const sin = await servidor(almacenFake(BASE).almacen).cuenta();
  assert.deepEqual([sin.total, sin.yaExistian, sin.nuevos, sin.dibujos], [4, 4, 0, []]);

  // Ya dibujada, la tina toma el lugar de la cubeta. Otro proceso de otra pieza que la pide después no la dibujó.
  const salsera = proceso(11, 200, escena(["torno"]), escena(["cubeta"], [["tina", "cubeta"]]));
  const f = almacenFake([...BASE, borrador(50, "tina")], { 1: [JARRA, salsera] });
  const api = servidor(f.almacen);
  const jarra = await api.cuenta();
  assert.deepEqual([jarra.total, jarra.yaExistian, jarra.nuevos], [4, 3, 1]);
  const otra = await api.cuenta(11);
  assert.deepEqual([otra.total, otra.yaExistian, otra.nuevos, otra.dibujos[0].nuevo], [3, 3, 0, false]);

  // Descartada, vuelve la cubeta.
  await api.decidir(50, "descartar");
  const sinTina = await api.cuenta();
  assert.deepEqual([sinTina.total, sinTina.yaExistian, sinTina.nuevos, sinTina.dibujos[0].estado], [4, 4, 0, "descartado"]);
  assert.deepEqual(fallo(await api.decidir(50, "aprobar")), [409, "ya-descartado"]);
});

test("sin_la_clave_del_taller_no_se_ve_ni_se_decide", async () => {
  const api = servidor(almacenFake([...BASE, borrador(50, "tina")]).almacen);
  // La clave va antes que el cuerpo y que el id.
  assert.deepEqual(fallo(await api.decidir("x", "quizas", null)), [401, "falta-la-clave"]);
  assert.deepEqual(fallo(await api.decidir(50, "quizas", "z".repeat(32))), [403, "clave-incorrecta"]);
  assert.deepEqual(fallo(await api.pedir("procesos/10/como-se-dibujo", undefined, null)), [401, "falta-la-clave"]);
  // Lo de otro espacio se contesta igual que lo que no existe.
  assert.deepEqual(await api.decidir(50, "aprobar", OTRA), await api.decidir(999, "aprobar", OTRA));
  assert.deepEqual(fallo(await api.decidir(50, "aprobar", OTRA)), [404, "componente-no-encontrado"]);
  assert.deepEqual(fallo(await api.pedir("procesos/10/como-se-dibujo", undefined, OTRA)), [404, "proceso-no-encontrado"]);
  assert.deepEqual(fallo(await api.decidir("x", "aprobar")), [400, "id-invalido"]);
  assert.deepEqual(fallo(await api.decidir(50, "quizas")), [400, "decision-invalida"]);
});

test("la_biblioteca_base_no_se_decide_y_un_dibujo_danado_no_se_aprueba", async () => {
  const danado = { ...borrador(50, "tina"), datos: { slug: "tina" } };
  const f = almacenFake([...BASE, danado]);
  const api = servidor(f.almacen);
  assert.deepEqual(fallo(await api.decidir(3, "descartar")), [409, "no-es-nuevo"]);
  assert.deepEqual(fallo(await api.decidir(50, "aprobar")), [409, "dibujo-danado"]);
  const cuenta = await api.cuenta();
  assert.deepEqual([cuenta.total, cuenta.nuevos, cuenta.dibujos], [4, 0, []]);
  assert.equal((await api.decidir(50, "descartar")).estado, 200);
  assert.equal(f.tabla.length, 5);
});
