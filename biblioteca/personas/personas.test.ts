import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { Componente } from "../../shared/contratos/proceso.js";

const SLUGS = ["persona-sentada", "persona-de-pie"];
const leer = (slug: string) => {
  const ruta = new URL(`${slug}.json`, import.meta.url);
  return existsSync(ruta) ? JSON.parse(readFileSync(ruta, "utf8")) : null;
};
const validar = (slug: string, tipo: string) => {
  const r = Componente.safeParse(leer(slug));
  assert.equal(r.success, true, `${slug}: ${JSON.stringify(r.error?.issues)}`);
  assert.deepEqual([r.data!.slug, r.data!.tipo], [slug, tipo]);
  return r.data!;
};
const soloEstos = () => {
  const archivos = readdirSync(new URL(".", import.meta.url)).filter((a) => a.endsWith(".json"));
  assert.deepEqual(archivos.sort(), SLUGS.map((s) => `${s}.json`).sort());
};

test("las_personas_validan_y_tienen_mas_de_un_cuadro", () => {
  for (const slug of SLUGS) {
    const c = validar(slug, "persona");
    assert.ok(c.cuadros.length >= 2);
    assert.equal(new Set(c.cuadros.map((q) => q.join())).size > 1, true, `${slug} no se mueve`);
    for (const q of c.cuadros) assert.match(q.at(-1)!, /[^.]/, `${slug} no toca el piso`);
    // Se mueve de la cintura para arriba: los pies no resbalan.
    const pies = c.cuadros.map((q) => q.slice(-4).join());
    assert.equal(new Set(pies).size, 1, `${slug} mueve los pies`);
  }
  soloEstos();
});
