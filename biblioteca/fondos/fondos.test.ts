import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { Componente } from "../../shared/contratos/proceso.js";

const SLUGS = ["taller-interior", "patio"];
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

test("los_fondos_validan_y_miden_176_por_112", () => {
  for (const slug of SLUGS) {
    const c = validar(slug, "fondo");
    assert.deepEqual([c.ancho, c.alto], [176, 112]);
    assert.ok(c.cuadros.every((q) => q.every((r) => !r.includes("."))), `${slug} deja huecos`);
  }
  soloEstos();
});
