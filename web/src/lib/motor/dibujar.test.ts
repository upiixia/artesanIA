import assert from "node:assert/strict";
import { test } from "node:test";
import { Componente as EsquemaComponente, Escena as EsquemaEscena } from "../../../../shared/contratos/proceso.js";
import { dibujar, type Componente, type Escena, type Pieza } from "./dibujar.js";
import { ALTO, ANCHO, crearLienzo, crearPixeles } from "./lienzo.js";

const NEGRO = "#000000";
const FONDO = "#102030";
const ROJO = "#ff0000";
const VERDE = "#00ff00";
const AZUL = "#0000ff";

// Los componentes y escenas de prueba pasan por el contrato real.
const componente = (slug: string, color: string, cuadros: string[][], tipo: Componente["tipo"] = "objeto"): Componente =>
  EsquemaComponente.parse({
    slug, tipo, descripcion: "Componente de prueba", etiquetas: ["prueba"],
    ancho: cuadros[0][0].length, alto: cuadros[0].length, paleta: [color, NEGRO], cuadros,
  });
const bloque = (ancho = 4, alto = 4) => Array.from({ length: alto }, () => "0".repeat(ancho));

const biblioteca = (...extra: Componente[]) =>
  new Map([componente("fondo-liso", FONDO, [bloque(ANCHO, ALTO)], "fondo"), ...extra].map((c) => [c.slug, c]));

const escena = (cambios: Partial<Escena> = {}): Escena =>
  EsquemaEscena.parse({
    version: 1, fondo: "fondo-liso", capas: [], luz: "dia", faltantes: [],
    pieza: { aspecto: "oculta", x: 0, y: 0, copias: 1 }, ...cambios,
  });

const sinPieza: Pieza = () => null;
const pintar = (e: Escena, c: ReadonlyMap<string, Componente>, t = 0, pieza = sinPieza) => {
  const lienzo = crearLienzo();
  dibujar(lienzo, e, c, pieza, t);
  return lienzo;
};
type Lienzo = ReturnType<typeof pintar>;

/** Recorta el cuadro como texto: "." es el fondo y cada letra, un color. */
const recorte = (l: Lienzo, x: number, y: number, ancho: number, alto: number) => {
  const letras: Record<string, string> = { [FONDO]: ".", [ROJO]: "R", [VERDE]: "V", [AZUL]: "A", [NEGRO]: "N" };
  return Array.from({ length: alto }, (_, j) =>
    Array.from({ length: ancho }, (_, i) => letras[l.color(x + i, y + j) ?? ""] ?? "?").join(""));
};
/** Primer renglón y primera columna donde aparece un color. */
const donde = (l: Lienzo, color: string) => {
  for (let y = 0; y < ALTO; y++) for (let x = 0; x < ANCHO; x++) if (l.color(x, y) === color) return { x, y };
  return null;
};

test("el_mismo_tiempo_da_el_mismo_dibujo", () => {
  const c = biblioteca(
    componente("bandera", ROJO, [["0...", "00..", "000.", "0000"], ["...0", "..00", ".000", "0000"]]),
    componente("caja", VERDE, [bloque()]),
  );
  const e = escena({
    capas: [
      { componente: "bandera", x: 10, y: 10, movimiento: { tipo: "cuadros", fps: 5 } },
      { componente: "caja", x: 16, y: 12, movimiento: { tipo: "sube-baja", amplitud: 2, periodoMs: 1000 } },
    ],
  });
  // Cuadros de referencia en tiempos fijos.
  assert.deepEqual(recorte(pintar(e, c, 0), 10, 10, 11, 6),
    ["R..........", "RR.........", "RRR...VVVV.", "RRRR..VVVV.", "......VVVV.", "......VVVV."]);
  assert.deepEqual(recorte(pintar(e, c, 500), 10, 10, 11, 6),
    ["R.....VVVV.", "RR....VVVV.", "RRR...VVVV.", "RRRR..VVVV.", "...........", "..........."]);
  assert.deepEqual(recorte(pintar(e, c, 200), 10, 10, 4, 4), ["...R", "..RR", ".RRR", "RRRR"]);

  // Dibujar otros tiempos en medio no cambia el resultado: no hay estado escondido.
  const lienzo = crearLienzo();
  dibujar(lienzo, e, c, sinPieza, 730);
  const primera = lienzo.pixeles.data;
  for (const t of [0, 99_999, 12]) dibujar(lienzo, e, c, sinPieza, t);
  dibujar(lienzo, e, c, sinPieza, 730);
  assert.deepEqual(lienzo.pixeles.data, primera);
});

test("un_componente_de_cuadros_cambia_segun_sus_fps", () => {
  const c = biblioteca(componente("rueda", ROJO, [
    ["0...", "....", "....", "...."], [".0..", "....", "....", "...."], ["..0.", "....", "....", "...."],
  ]));
  const capa = (fps: number) =>
    escena({ capas: [{ componente: "rueda", x: 50, y: 50, movimiento: { tipo: "cuadros", fps } }] });
  const columna = (fps: number, t: number) => donde(pintar(capa(fps), c, t), ROJO)!.x - 50;

  assert.deepEqual([0, 249, 250, 500, 749, 750].map((t) => columna(4, t)), [0, 0, 1, 2, 2, 0]);
  assert.deepEqual([0, 100, 200, 300].map((t) => columna(10, t)), [0, 1, 2, 0]);

  const fija = escena({ capas: [{ componente: "rueda", x: 50, y: 50, movimiento: { tipo: "fijo" } }] });
  assert.equal(donde(pintar(fija, c, 5_250), ROJO)!.x, 50);
});

test("sube_baja_mueve_la_capa_dentro_de_su_amplitud", () => {
  const c = biblioteca(componente("caja", ROJO, [bloque()]));
  const con = (tipo: "sube-baja" | "lado-a-lado") =>
    escena({ capas: [{ componente: "caja", x: 60, y: 60, movimiento: { tipo, amplitud: 8, periodoMs: 2000 } }] });
  const tiempos = Array.from({ length: 41 }, (_, i) => i * 100);

  const subidas = tiempos.map((t) => donde(pintar(con("sube-baja"), c, t), ROJO)!);
  assert.ok(subidas.every((p) => p.x === 60 && p.y >= 52 && p.y <= 60));
  assert.equal(subidas[0].y, 60); // empieza en su lugar
  assert.equal(subidas[10].y, 52); // a medio periodo llega arriba
  assert.equal(subidas[20].y, 60); // y regresa

  const lados = tiempos.map((t) => donde(pintar(con("lado-a-lado"), c, t), ROJO)!);
  assert.ok(lados.every((p) => p.y === 60 && p.x >= 60 && p.x <= 68));
  assert.equal(lados[10].x, 68);
});

test("un_faltante_se_dibuja_con_su_sustituto", () => {
  const cubeta = componente("cubeta", ROJO, [bloque(6, 8)]);
  const tina = componente("tina", AZUL, [bloque(10, 4)]);
  const faltantes = [{ slug: "tina", tipo: "objeto" as const, descripcion: "Tina de esmalte", sustituto: "cubeta" }];
  const capa = (nombre: string) =>
    escena({ faltantes, capas: [{ componente: nombre, x: 30, y: 40, movimiento: { tipo: "fijo" } }] });

  // La escena nombra al faltante, o ya trae al sustituto en su lugar: las dos se ven completas.
  for (const nombre of ["tina", "cubeta"])
    assert.deepEqual(donde(pintar(capa(nombre), biblioteca(cubeta)), ROJO), { x: 30, y: 40 }, nombre);

  // Cuando llega el dibujo nuevo, reemplaza al sustituto y se apoya en el mismo piso, centrado.
  const conTina = pintar(capa("cubeta"), biblioteca(cubeta, tina));
  assert.equal(donde(conTina, ROJO), null);
  assert.deepEqual(donde(conTina, AZUL), { x: 28, y: 44 });
  assert.deepEqual(donde(pintar(capa("tina"), biblioteca(cubeta, tina)), AZUL), { x: 30, y: 40 });

  // El dibujo nuevo ocupa un solo lugar: otra cubeta de la escena sigue siendo cubeta.
  const dos = escena({ faltantes, capas: [30, 80].map((x) =>
    ({ componente: "cubeta", x, y: 40, movimiento: { tipo: "fijo" as const } })) });
  assert.deepEqual(donde(pintar(dos, biblioteca(cubeta, tina)), ROJO), { x: 80, y: 40 });

  // Sin dibujo ni sustituto, la escena sigue en pie.
  assert.equal(pintar(capa("tina"), biblioteca()).color(30, 40), FONDO);
});

test("la_luz_tine_la_escena_y_el_fuego_conserva_su_brillo", () => {
  const c = biblioteca(componente("fuego", ROJO, [bloque()], "efecto"), componente("caja", ROJO, [bloque()]));
  const con = (luz: Escena["luz"]) => pintar(escena({ luz, capas: [
    { componente: "fuego", x: 10, y: 10, movimiento: { tipo: "fijo" } },
    { componente: "caja", x: 30, y: 10, movimiento: { tipo: "fijo" } },
  ] }), c);
  const luces = (["interior", "dia", "noche", "fuego"] as const).map(con);
  assert.equal(new Set(luces.map((l) => l.color(100, 100))).size, 4);
  for (const l of luces) assert.equal(l.color(10, 10), ROJO);
  assert.equal(luces[1].color(30, 10), ROJO);
  assert.notEqual(luces[2].color(30, 10), ROJO);
});

test("la_pieza_va_al_frente_con_su_aspecto_y_sus_copias", () => {
  const pedidos: [string, number][] = [];
  const pieza: Pieza = (aspecto, t) => {
    pedidos.push([aspecto, t]);
    const p = crearPixeles(3, 2);
    p.data.set([0, 0, 255, 255, 0, 0, 255, 255], 0); // el tercer pixel queda transparente
    p.data.set([0, 0, 255, 255, 0, 0, 255, 255], 12);
    return p;
  };
  const c = biblioteca(componente("caja", ROJO, [bloque(8, 4)]));
  const e = (aspecto: Escena["pieza"]["aspecto"], x = 20) => escena({
    capas: [{ componente: "caja", x: 20, y: 20, movimiento: { tipo: "fijo" } }],
    pieza: { aspecto, x, y: 20, copias: 2 },
  });
  assert.deepEqual(recorte(pintar(e("silueta"), c, 300, pieza), 20, 20, 9, 2), ["AARRRAAR.", "AARRRAAR."]);
  assert.deepEqual(pedidos, [["silueta", 300]]);
  assert.equal(donde(pintar(e("oculta"), c, 0, pieza), AZUL), null);

  // Lo que sale del borde se recorta: no aparece del otro lado.
  const orilla = pintar(e("silueta", 175), c, 0, pieza);
  assert.equal(orilla.color(175, 20), AZUL);
  assert.equal(orilla.color(0, 21), FONDO);
});
