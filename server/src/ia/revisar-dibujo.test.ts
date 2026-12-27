import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { inflateSync } from "node:zlib";
import { crearMotorGrabado } from "./fakes.js";
import { crearIlustrador, type Encargo, type Galeria } from "./ilustrar.js";
import { ErrorDeIa, type DibujoComponente, type Entradas, type Ilustrador, type RevisorDeDibujos } from "./interfaces.js";
import { componenteAPng } from "./png.js";
import { crearIa } from "./proveedor.js";
import { conRevision } from "./revisar-dibujo.js";

const tina: DibujoComponente = JSON.parse(
  readFileSync(new URL("../../../demo/tina-de-esmalte.json", import.meta.url), "utf8"),
);
const TINA: Encargo = {
  slug: "tina-de-esmalte", tipo: "objeto", descripcion: "Tina baja de madera llena de esmalte blanco", sustituto: "cubeta",
  etiquetas: ["ceramica", "esmaltar", "liquido", "tina"], ancho: 20, alto: 11,
};
const confusa: DibujoComponente = { ...tina, paleta: ["#000000", ...tina.paleta.slice(1)] };

type Opinion = { objeto: string; coincide: boolean };

/** Dibuja y revisa en orden, y guarda lo que le pidieron. Un Error como opinión es una revisión que falló. */
function iaDePrueba(dibujos: DibujoComponente[], opiniones: (Opinion | Error)[], grabada = false) {
  const pedidos: Entradas["dibujar-componente"][] = [];
  const revisados: Entradas["revisar-dibujo"][] = [];
  const ia: Ilustrador & RevisorDeDibujos = {
    async dibujarComponente(e) {
      pedidos.push(e);
      return { datos: dibujos[pedidos.length - 1], grabada: false };
    },
    async revisarDibujo(e) {
      revisados.push(e);
      const o = opiniones[revisados.length - 1];
      if (o instanceof Error) throw o;
      return { datos: o, grabada };
    },
  };
  return { ia, pedidos, revisados };
}

/** El recorrido real: el ilustrador de la app con la revisión puesta. */
async function ilustrar(ia: Ilustrador & RevisorDeDibujos) {
  const borradores: DibujoComponente[] = [];
  const galeria: Galeria = {
    existentes: async () => [],
    aprobadosDe: async () => [],
    guardarBorrador: async (c) => void borradores.push(c),
    generacionesDeHoy: async () => 0,
  };
  const resultado = await crearIlustrador({ ia: conRevision(ia), galeria, topeDiario: 50 }).ilustrar(TINA);
  return { resultado, borradores };
}

test("el_png_mide_8_veces_el_componente", () => {
  const png = componenteAPng(tina);
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [160, 88]);

  // Los pixeles son los del dibujo: transparente donde hay "." y el color de la paleta en lo demás.
  const crudo = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)));
  const pixel = (x: number, y: number) => crudo.subarray(y * (160 * 4 + 1) + 1 + x * 4).subarray(0, 4).toString("hex");
  assert.equal(pixel(0, 0), "00000000");
  assert.deepEqual([pixel(24, 0), pixel(31, 7)], ["5b3a24ff", "5b3a24ff"]);
  assert.equal(pixel(24, 8), "f4f1e8ff");
});

test("si_la_respuesta_no_coincide_se_reintenta_una_vez", async () => {
  const mala = { objeto: "una caja negra", coincide: false };
  const segunda = iaDePrueba([confusa, tina], [mala, { objeto: "una tina con líquido blanco", coincide: true }]);
  const bien = await ilustrar(segunda.ia);
  assert.deepEqual(bien.resultado, { estado: "borrador", componente: tina, grabada: false }); // nunca aprobado solo
  assert.deepEqual(bien.borradores, [tina]);
  assert.equal(segunda.pedidos.length, 2);
  // El segundo intento sabe con qué se confundió el primero.
  assert.equal(segunda.pedidos[0].errorAnterior, undefined);
  assert.match(segunda.pedidos[1].errorAnterior ?? "", /una caja negra.*Tina baja de madera/);
  // Se revisó cada dibujo, ampliado, contra lo que se pidió.
  assert.deepEqual(segunda.revisados, [confusa, tina].map((c) => ({ png: componenteAPng(c), descripcion: TINA.descripcion })));

  // Dos fallas: no hay tercer intento y se queda el sustituto.
  const nunca = iaDePrueba([confusa, confusa, tina], [mala, mala]);
  const mal = await ilustrar(nunca.ia);
  assert.equal(mal.resultado.estado, "fallido");
  assert.ok(mal.resultado.estado === "fallido" && mal.resultado.sustituto === "cubeta");
  assert.equal(nunca.pedidos.length, 2);
  assert.deepEqual(mal.borradores, []);
});

test("sin_modelo_de_vision_pasa_a_revision_humana", async () => {
  // Sin llave la opinión es grabada: no vio este dibujo, así que no puede rechazarlo.
  const sinLlave = iaDePrueba([confusa], [{ objeto: "otra cosa", coincide: false }], true);
  assert.deepEqual(await ilustrar(sinLlave.ia), {
    resultado: { estado: "borrador", componente: confusa, grabada: false }, borradores: [confusa],
  });
  assert.equal(sinLlave.pedidos.length, 1);

  // Si la revisión falla o tarda, tampoco se paga otro dibujo.
  for (const codigo of ["no-respondio", "tardo-demasiado", "no-valida"] as const) {
    const caida = iaDePrueba([tina], [new ErrorDeIa(codigo, "La IA no respondió")]);
    assert.deepEqual((await ilustrar(caida.ia)).borradores, [tina]);
    assert.equal(caida.pedidos.length, 1);
  }

  // Todo grabado, como en DEMO_MODE: el dibujo llega a la persona y se dice que es grabado.
  const demo = await ilustrar(crearIa({ motor: crearMotorGrabado() }));
  assert.deepEqual(demo.resultado, { estado: "borrador", componente: tina, grabada: true });
});

test("un_dibujo_mal_medido_no_gasta_una_revision", async () => {
  const angosta = { ...tina, ancho: 19, cuadros: tina.cuadros.map((c) => c.map((r) => r.slice(1))) };
  const p = iaDePrueba([angosta, tina], [{ objeto: "una tina", coincide: true }]);
  assert.deepEqual((await ilustrar(p.ia)).borradores, [tina]);
  assert.equal(p.pedidos.length, 2);
  assert.equal(p.revisados.length, 1);
});
