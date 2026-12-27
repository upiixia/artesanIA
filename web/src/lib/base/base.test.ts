import assert from "node:assert/strict";
import { test } from "node:test";
import { conBase, normalizar, sinBase } from "./base";

const P = "/project-08ba/8473b/";

test("deja_igual_la_ruta_sin_prefijo", () => {
  assert.equal(normalizar(null), "/");
  assert.equal(normalizar(""), "/");
  assert.equal(conBase("/", "/api/lotes/1"), "/api/lotes/1");
  assert.equal(sinBase("/", "/mi-pieza/abc"), "/mi-pieza/abc");
});

test("pone_el_prefijo_a_una_ruta_desde_la_raiz", () => {
  assert.equal(normalizar("project-08ba/8473b"), P);
  assert.equal(normalizar("/project-08ba/8473b"), P);
  assert.equal(conBase(P, "/api/lotes/1"), "/project-08ba/8473b/api/lotes/1");
  assert.equal(conBase(P, "/pieza?vista=la-pieza"), "/project-08ba/8473b/pieza?vista=la-pieza");
  assert.equal(conBase(P, "/"), P);
});

test("no_pone_el_prefijo_dos_veces", () => {
  assert.equal(conBase(P, "/project-08ba/8473b/taller"), "/project-08ba/8473b/taller");
  assert.equal(conBase(P, "/project-08ba/8473b"), "/project-08ba/8473b");
  assert.equal(conBase(P, conBase(P, "/lote/3")), "/project-08ba/8473b/lote/3");
});

test("quita_el_prefijo_de_la_direccion", () => {
  assert.equal(sinBase(P, "/project-08ba/8473b/mi-pieza/abc"), "/mi-pieza/abc");
  assert.equal(sinBase(P, "/project-08ba/8473b/"), "/");
  assert.equal(sinBase(P, "/project-08ba/8473b"), "/");
  assert.equal(sinBase(P, "/otra/cosa"), "/otra/cosa");
});

test("no_toca_direcciones_de_otro_sitio", () => {
  assert.equal(conBase(P, "https://www.inegi.org.mx/x"), "https://www.inegi.org.mx/x");
  assert.equal(conBase(P, "//cdn.ejemplo/x.js"), "//cdn.ejemplo/x.js");
  assert.equal(conBase(P, "assets/x.js"), "assets/x.js");
  assert.equal(conBase(P, "?lotes=3"), "?lotes=3");
  assert.equal(conBase(P, "#panel"), "#panel");
});
