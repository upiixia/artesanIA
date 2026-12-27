import assert from "node:assert/strict";
import { test } from "node:test";
import { rolDeLaDireccion, rolDeVista, vistasDelRol } from "./roles";

test("cada_rol_ve_solo_sus_vistas", () => {
  assert.deepEqual(vistasDelRol("clienta"), ["pieza", "mi-pieza", "lote"]);
  assert.deepEqual(vistasDelRol("maestra"), ["taller", "proceso", "permisos"]);
});

test("una_vista_pertenece_a_un_solo_rol", () => {
  assert.equal(rolDeVista("pieza"), "clienta");
  assert.equal(rolDeVista("mi-pieza"), "clienta");
  assert.equal(rolDeVista("taller"), "maestra");
  assert.equal(rolDeVista("proceso"), "maestra");
  assert.equal(rolDeVista("inicio"), undefined);
});

test("la_direccion_dice_el_rol_y_la_raiz_no_elige", () => {
  assert.equal(rolDeLaDireccion("/mi-pieza/abc123"), "clienta");
  assert.equal(rolDeLaDireccion("/taller"), "maestra");
  assert.equal(rolDeLaDireccion("/"), undefined);
  assert.equal(rolDeLaDireccion("/inicio"), undefined);
});
