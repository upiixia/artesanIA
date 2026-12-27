import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { crearMotorGrabado } from "./fakes.js";
import { crearIlustrador, elegirFaltantes, type Encargo, type Galeria } from "./ilustrar.js";
import { ErrorDeIa, type DibujoComponente, type Entradas, type Ilustrador } from "./interfaces.js";
import { crearIa } from "./proveedor.js";

const tina: DibujoComponente = JSON.parse(
  readFileSync(new URL("../../../demo/tina-de-esmalte.json", import.meta.url), "utf8"),
);
const TINA: Encargo = {
  slug: "tina-de-esmalte", tipo: "objeto", descripcion: "Tina baja de madera llena de esmalte blanco", sustituto: "cubeta",
  etiquetas: ["ceramica", "esmaltar"], ancho: 20, alto: 11,
};

/** Galería en memoria con las reglas de la tabla `componentes`. */
function galeria(aprobados: DibujoComponente[] = [], hoy = 0) {
  const borradores: DibujoComponente[] = [];
  const g: Galeria = {
    existentes: async () => [...aprobados, ...borradores],
    aprobadosDe: async (tipo) => aprobados.filter((c) => c.tipo === tipo),
    guardarBorrador: async (c) => void borradores.push(c),
    generacionesDeHoy: async () => hoy,
  };
  return { g, borradores };
}

/** IA de prueba: contesta en orden; un texto es el motivo con el que el esquema rechazó el dibujo. */
function iaCon(...respuestas: (DibujoComponente | string)[]) {
  const recibidas: Entradas["dibujar-componente"][] = [];
  const ia: Ilustrador = {
    async dibujarComponente(entrada) {
      recibidas.push(entrada);
      const r = respuestas[recibidas.length - 1] ?? respuestas.at(-1)!;
      if (typeof r === "string") throw new ErrorDeIa("no-valida", r);
      return { datos: r, grabada: false };
    },
  };
  return { ia, recibidas };
}

test("un_componente_mal_medido_se_rechaza_y_queda_el_sustituto", async () => {
  const { g, borradores } = galeria();
  const angosta = { ...tina, ancho: 19, cuadros: tina.cuadros.map((c) => c.map((r) => r.slice(1))) };
  const { ia, recibidas } = iaCon(angosta);
  const r = await crearIlustrador({ ia, galeria: g, topeDiario: 50 }).ilustrar(TINA);
  assert.equal(r.estado, "fallido");
  assert.ok(r.estado === "fallido" && r.sustituto === "cubeta" && /20x11/.test(r.error) && /19x11/.test(r.error));
  assert.equal(recibidas.length, 2);
  assert.deepEqual(borradores, []);

  // También se rechaza lo que mide bien pero no es lo que se pidió.
  for (const otro of [{ ...tina, slug: "otra-cosa" }, { ...tina, tipo: "persona" as const }]) {
    const f = await crearIlustrador({ ia: iaCon(otro).ia, galeria: g, topeDiario: 50 }).ilustrar(TINA);
    assert.equal(f.estado, "fallido");
  }
  assert.deepEqual(borradores, []);
});

test("se_reintenta_una_vez_con_el_error_exacto", async () => {
  const { g, borradores } = galeria([{ ...tina, slug: "a" }, { ...tina, slug: "b" }, { ...tina, slug: "c" }]);
  const { ia, recibidas } = iaCon("El cuadro 0 no mide 20x11", tina);
  const r = await crearIlustrador({ ia, galeria: g, topeDiario: 50 }).ilustrar({ ...TINA, etiquetas: ["otra"] });
  assert.deepEqual(r, { estado: "borrador", componente: tina, grabada: false }); // nunca aprobado solo
  assert.deepEqual(borradores, [tina]);
  assert.deepEqual(recibidas.map((e) => e.errorAnterior), [undefined, "El cuadro 0 no mide 20x11"]);
  assert.deepEqual(recibidas.map((e) => e.ejemplos.map((c) => c.slug)), [["a", "b"], ["a", "b"]]);
  assert.deepEqual([recibidas[0].ancho, recibidas[0].alto], [20, 11]);

  // La respuesta grabada recorre el mismo camino, y se dice que es grabada.
  const demo = crearIlustrador({ ia: crearIa({ motor: crearMotorGrabado() }), galeria: galeria().g, topeDiario: 50 });
  assert.deepEqual(await demo.ilustrar(TINA), { estado: "borrador", componente: tina, grabada: true });

  // Si la base falla no es culpa del dibujo: no se paga otra generación y el error sube a la cola.
  const caida = iaCon(tina);
  const sinBase: Galeria = { ...galeria().g, guardarBorrador: async () => { throw new Error("sin base"); } };
  await assert.rejects(crearIlustrador({ ia: caida.ia, galeria: sinBase, topeDiario: 50 }).ilustrar(TINA), /sin base/);
  assert.equal(caida.recibidas.length, 1);
});

test("un_segundo_relato_reutiliza_el_componente_y_no_llama_a_la_ia", async () => {
  const { g } = galeria();
  const { ia, recibidas } = iaCon(tina);
  const ilustrador = crearIlustrador({ ia, galeria: g, topeDiario: 50 });

  // Dos relatos lo piden a la vez: el segundo espera al primero.
  const [uno, dos] = await Promise.all([ilustrador.ilustrar(TINA), ilustrador.ilustrar(TINA)]);
  assert.deepEqual([uno.estado, dos.estado], ["borrador", "reutilizado"]);
  // Otro más, después, con el mismo slug.
  assert.deepEqual(await ilustrador.ilustrar(TINA), { estado: "reutilizado", componente: tina });
  // Y otro con otro nombre pero las mismas etiquetas, en cualquier orden.
  const otro = { ...TINA, slug: "tina-blanca", etiquetas: ["tina", "liquido", "esmaltar", "ceramica"] };
  assert.deepEqual(await ilustrador.ilustrar(otro), { estado: "reutilizado", componente: tina });
  assert.equal(recibidas.length, 1);

  // Compartir solo algunas etiquetas, o tenerlas con otro tipo, no es lo mismo.
  const vapor = { ...tina, slug: "vapor", tipo: "efecto" as const };
  const { ia: ia2, recibidas: r2 } = iaCon(vapor);
  await crearIlustrador({ ia: ia2, galeria: g, topeDiario: 50 }).ilustrar({ ...otro, slug: "vapor", tipo: "efecto" });
  assert.equal(r2.length, 1);
});

test("no_se_pasan_los_limites_de_faltantes", async () => {
  const f = (slug: string) => ({ slug, tipo: "objeto" as const, descripcion: "Un objeto cualquiera", sustituto: "mesa" });
  const pasos = ["a", "b", "c", "d", "e"].map((p) => [f(`${p}1`), f(`${p}2`), f(`${p}3`)]);
  assert.deepEqual(elegirFaltantes(pasos).map((x) => x.slug), ["a1", "a2", "b1", "b2", "c1", "c2"]);
  // El mismo faltante en varios pasos se dibuja una vez y cuenta una vez.
  assert.deepEqual(elegirFaltantes([[f("x")], [f("x"), f("y")]]).map((x) => x.slug), ["x", "y"]);

  // 2 a la vez como máximo.
  let ahora = 0, maximo = 0;
  const lenta: Ilustrador = {
    async dibujarComponente(e) {
      maximo = Math.max(maximo, ++ahora);
      await new Promise((r) => setTimeout(r, 5));
      ahora--;
      return { datos: { ...tina, slug: e.slug, etiquetas: [e.slug] }, grabada: false };
    },
  };
  const varios = crearIlustrador({ ia: lenta, galeria: galeria().g, topeDiario: 50 });
  const rs = await Promise.all(["m", "n", "o", "p", "q"].map((slug) => varios.ilustrar({ ...TINA, slug, etiquetas: [slug] })));
  assert.deepEqual(rs.map((r) => r.estado), Array(5).fill("borrador"));
  assert.equal(maximo, 2);

  // Tope diario: cuenta también las que están en curso y los reintentos.
  const llena = iaCon(tina);
  const r = await crearIlustrador({ ia: llena.ia, galeria: galeria([], 10).g, topeDiario: 10 }).ilustrar(TINA);
  assert.ok(r.estado === "fallido" && r.sustituto === "cubeta" && /hoy/.test(r.error));
  assert.equal(llena.recibidas.length, 0);
  const ultima = iaCon("mal");
  const cuentaReal: Galeria = { ...galeria().g, generacionesDeHoy: async () => 9 + ultima.recibidas.length };
  await crearIlustrador({ ia: ultima.ia, galeria: cuentaReal, topeDiario: 10 }).ilustrar(TINA);
  assert.equal(ultima.recibidas.length, 1);
});

test("la_ia_no_dibuja_la_pieza_ni_simbolos_ni_rostros", async () => {
  const { ia, recibidas } = iaCon(tina);
  const ilustrador = crearIlustrador({ ia, galeria: galeria().g, topeDiario: 50 });
  for (const cambio of [
    { slug: "jarra-azul", descripcion: "Jarra azul terminada" },
    { slug: "retrato", descripcion: "El rostro de la maestra" },
    { slug: "greca", descripcion: "Un símbolo de la comunidad" },
    { slug: "mascara", descripcion: "Cara pintada de perfil" },
  ]) {
    const r = await ilustrador.ilustrar({ ...TINA, ...cambio }, { pieza: "Jarra azul" });
    assert.ok(r.estado === "fallido" && r.sustituto === "cubeta" && /no dibuja/.test(r.error), cambio.slug);
  }
  assert.equal(recibidas.length, 0);
  // Mencionar la pieza no es dibujarla.
  const base = { ...TINA, descripcion: "Tina donde se baña la jarra" };
  assert.equal((await ilustrador.ilustrar(base, { pieza: "Jarra azul" })).estado, "borrador");
});
