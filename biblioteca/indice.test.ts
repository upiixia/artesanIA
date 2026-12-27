import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { inflateSync } from "node:zlib";
import { componenteAPng } from "../scripts/ver-componente.js";
import { sembrarBiblioteca, type Conexion } from "../server/src/db/sembrar-biblioteca.js";
import { BIBLIOTECA, type Componente } from "./indice.js";

const SLUGS = [
  "taller-interior", "patio", "persona-sentada", "persona-de-pie", "torno", "mesa", "pincel", "repisa", "horno",
  "cubeta", "herramienta-generica", "fuego", "humo", "polvo", "gotas", "sol-y-luna",
];

test("estan_los_16_slugs_de_la_biblioteca_base", () => {
  assert.deepEqual(BIBLIOTECA.map((c) => c.slug).sort(), [...SLUGS].sort());
  const cuantos = (tipo: string) => BIBLIOTECA.filter((c) => c.tipo === tipo).length;
  assert.deepEqual(["fondo", "persona", "herramienta", "efecto"].map(cuantos), [2, 2, 7, 5]);
});

test("cada_slug_del_proceso_de_la_jarra_existe_en_la_biblioteca", () => {
  const { pasos } = JSON.parse(readFileSync(new URL("../demo/proceso-jarra.json", import.meta.url), "utf8"));
  const hay = new Set(BIBLIOTECA.map((c) => c.slug));
  for (const { id, escena } of pasos)
    for (const slug of [escena.fondo, ...escena.capas.map((c: { componente: string }) => c.componente),
      ...escena.faltantes.map((f: { sustituto: string }) => f.sustituto)])
      assert.ok(hay.has(slug), `${id}: ${slug}`);
});

test("ver_componente_escribe_un_png_8_veces_mas_grande", () => {
  const c: Componente = {
    slug: "prueba", tipo: "objeto", descripcion: "Cuadro de prueba", etiquetas: ["prueba"], ancho: 4, alto: 5,
    paleta: ["#ff0000", "#0000ff"], cuadros: [["0...", "....", "....", "....", "...1"], ["1111", "1111", "1111", "1111", "1111"]],
  };
  const abrir = (png: Buffer) => {
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    const ancho = png.readUInt32BE(16), alto = png.readUInt32BE(20);
    const datos = inflateSync(png.subarray(png.indexOf("IDAT") + 4, png.indexOf("IEND") - 8));
    const pixel = (x: number, y: number) => [...datos.subarray(y * (ancho * 4 + 1) + 1 + x * 4).subarray(0, 4)];
    return { ancho, alto, pixel };
  };
  const p = abrir(componenteAPng(c));
  assert.deepEqual([p.ancho, p.alto], [32, 40]);
  assert.deepEqual([p.pixel(0, 0), p.pixel(7, 7), p.pixel(31, 39)], [[255, 0, 0, 255], [255, 0, 0, 255], [0, 0, 255, 255]]);
  assert.equal(p.pixel(8, 0)[3], 0);
  assert.deepEqual(abrir(componenteAPng(c, 1)).pixel(0, 0), [0, 0, 255, 255]);
  assert.throws(() => componenteAPng(c, 2), /cuadro/);
});

test("sembrar_la_biblioteca_dos_veces_no_duplica", async () => {
  // Tabla en memoria: guarda lo que el SQL manda guardar.
  type Fila = { slug: string; origen: string; datos: string; estado: string; espacio_id: null };
  let filas: Fila[] = [];
  let falla = false;
  let copia: Fila[] = [];
  const conexion: Conexion = {
    async beginTransaction() { copia = structuredClone(filas); },
    async commit() {},
    async rollback() { filas = copia; },
    async query(sql, v = []) {
      if (sql.startsWith("SELECT")) {
        assert.match(sql, /espacio_id IS NULL/);
        return [filas.map((f) => ({ slug: f.slug, origen: f.origen })), null];
      }
      if (falla && filas.length > 4) throw new Error("se cayó la base");
      if (sql.startsWith("INSERT")) {
        const [slug, , , datos] = v as string[];
        assert.match(sql, /'base', 'aprobado', NULL/);
        filas.push({ slug, datos, origen: "base", estado: "aprobado", espacio_id: null });
      } else {
        assert.match(sql, /^UPDATE componentes .*origen = 'base'/s);
        filas.find((f) => f.slug === v.at(-1))!.datos = v[2] as string;
      }
      return [{}, null];
    },
  };

  falla = true;
  await assert.rejects(sembrarBiblioteca(conexion), /se cayó la base/);
  assert.equal(filas.length, 0); // todo o nada
  falla = false;

  assert.deepEqual(await sembrarBiblioteca(conexion), { nuevos: 16, actualizados: 0 });
  assert.deepEqual(await sembrarBiblioteca(conexion), { nuevos: 0, actualizados: 16 });
  assert.equal(filas.length, 16);
  assert.equal(JSON.parse(filas.find((f) => f.slug === "horno")!.datos).slug, "horno");
});
