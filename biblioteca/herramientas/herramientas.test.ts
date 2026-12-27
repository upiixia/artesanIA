import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { Componente } from "../../shared/contratos/proceso.js";

const SLUGS = ["torno", "mesa", "pincel", "repisa", "horno", "cubeta", "herramienta-generica"];
const leer = (slug: string) => {
  const ruta = new URL(`${slug}.json`, import.meta.url);
  return existsSync(ruta) ? JSON.parse(readFileSync(ruta, "utf8")) : null;
};

test("las_7_herramientas_validan_contra_el_contrato", () => {
  for (const slug of SLUGS) {
    const r = Componente.safeParse(leer(slug));
    assert.equal(r.success, true, `${slug}: ${JSON.stringify(r.error?.issues)}`);
    assert.deepEqual([r.data!.slug, r.data!.tipo], [slug, "herramienta"]);
    // Llega a las orillas: el tamaño declarado es el del dibujo y se apoya donde dice.
    const cuadro = r.data!.cuadros[0];
    assert.match(cuadro.at(-1)!, /[^.]/, `${slug} no toca el piso`);
    assert.match(cuadro[0], /[^.]/, slug);
  }
  const archivos = readdirSync(new URL(".", import.meta.url)).filter((a) => a.endsWith(".json"));
  assert.deepEqual(archivos.sort(), SLUGS.map((s) => `${s}.json`).sort());
});

test("cada_herramienta_tiene_etiquetas_del_oficio", () => {
  const OFICIO = ["ceramica", "barro", "madera", "taller"];
  for (const slug of SLUGS) {
    const { etiquetas = [] } = leer(slug) ?? {};
    assert.ok(etiquetas.length >= 3, `${slug} tiene pocas etiquetas`);
    assert.ok(etiquetas.some((e: string) => OFICIO.includes(e)), slug);
    assert.equal(new Set(etiquetas).size, etiquetas.length, slug);
  }
});
