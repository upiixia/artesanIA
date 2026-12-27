import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// El acento de la marca (web/src/index.css, bloque @theme) debe pasar AA: 4.5:1 con el texto blanco del botón
// y 4.5:1 cuando es enlace o texto sobre el fondo crema.

const css = readFileSync(join(import.meta.dirname, "..", "..", "index.css"), "utf8");

function token(nombre: string): string {
  const m = css.match(new RegExp(`--color-${nombre}:\\s*(#[0-9a-fA-F]{6})`));
  assert.ok(m, `falta --color-${nombre} en index.css`);
  return m[1];
}

function luminancia(hex: string): number {
  const canales = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = canales.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

test("el texto blanco sobre el acento pasa AA (4.5:1)", () => {
  assert.ok(contraste(token("accent-ink"), token("accent")) >= 4.5);
});

test("el acento como enlace o texto sobre el fondo crema pasa AA (4.5:1)", () => {
  assert.ok(contraste(token("accent"), token("bg")) >= 4.5);
  assert.ok(contraste(token("accent"), token("surface")) >= 4.5);
});
