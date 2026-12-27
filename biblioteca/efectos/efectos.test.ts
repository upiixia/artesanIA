import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { Componente } from "../../shared/contratos/proceso.js";

const SLUGS = ["fuego", "humo", "polvo", "gotas", "sol-y-luna"];
const leer = (slug: string) => {
  const ruta = new URL(`${slug}.json`, import.meta.url);
  return existsSync(ruta) ? JSON.parse(readFileSync(ruta, "utf8")) : null;
};

test("los_5_efectos_validan_contra_el_contrato", () => {
  for (const slug of SLUGS) {
    const r = Componente.safeParse(leer(slug));
    assert.equal(r.success, true, `${slug}: ${JSON.stringify(r.error?.issues)}`);
    assert.deepEqual([r.data!.slug, r.data!.tipo], [slug, "efecto"]);
  }
  const archivos = readdirSync(new URL(".", import.meta.url)).filter((a) => a.endsWith(".json"));
  assert.deepEqual(archivos.sort(), SLUGS.map((s) => `${s}.json`).sort());
});

test("cada_efecto_tiene_de_2_a_4_cuadros", () => {
  for (const slug of SLUGS) {
    const cuadros: string[][] = leer(slug)?.cuadros ?? [];
    assert.ok(cuadros.length >= 2 && cuadros.length <= 4, `${slug}: ${cuadros.length}`);
    assert.equal(new Set(cuadros.map((c) => c.join())).size, cuadros.length, `${slug} repite cuadros`);
  }
});

test("solo_el_fuego_brilla_y_el_humo_sube", () => {
  // Brillo de color: qué tan vivo y claro es a la vez.
  const viveza = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return Math.max(r, g, b) - Math.min(r, g, b);
  };
  const masViva = (slug: string) => Math.max(0, ...(leer(slug)?.paleta ?? []).map(viveza));
  assert.ok(masViva("fuego") >= 180);
  for (const slug of SLUGS.slice(1)) assert.ok(masViva(slug) <= 130, `${slug}: ${masViva(slug)}`);

  // La primera bocanada aparece abajo y en cada cuadro va más arriba.
  const alturas = (leer("humo")?.cuadros ?? []).map((c: string[]) => c.findIndex((r) => /[^.]/.test(r)));
  assert.ok(alturas.length >= 2);
  for (let i = 1; i < alturas.length; i++) assert.ok(alturas[i] < alturas[i - 1], alturas.join());
});
