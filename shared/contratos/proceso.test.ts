import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Componente, Escena, Paso, Proceso } from "./proceso.js";

const leer = (nombre: string) => JSON.parse(readFileSync(new URL(`../../demo/${nombre}`, import.meta.url), "utf8"));
const tina = () => leer("tina-de-esmalte.json");
const paso = () => leer("paso-esmaltar.json");

test("el_componente_y_el_paso_de_ejemplo_validan", () => {
  assert.equal(Componente.safeParse(tina()).success, true);
  assert.equal(Paso.safeParse(paso()).success, true);
  assert.equal(Escena.safeParse(paso().escena).success, true);
  const otro = { ...paso(), id: "esmaltar-dos" };
  assert.equal(Proceso.safeParse({ pasos: [paso(), otro] }).success, true);
});

test("un_componente_mal_medido_o_con_campos_de_mas_se_rechaza", () => {
  const malMedido = tina();
  malMedido.cuadros[0][3] = malMedido.cuadros[0][3].slice(1); // un renglón de 19 en lugar de 20
  const r1 = Componente.safeParse(malMedido);
  assert.equal(r1.success, false);
  assert.match(JSON.stringify(r1.error?.issues), /no mide 20x11/);

  const renglonDeMenos = tina();
  renglonDeMenos.cuadros[1].pop();
  assert.equal(Componente.safeParse(renglonDeMenos).success, false);

  const otroColor = tina();
  otroColor.cuadros[0][0] = otroColor.cuadros[0][0].replace("0", "9"); // la paleta solo tiene 6 colores
  const r2 = Componente.safeParse(otroColor);
  assert.equal(r2.success, false);
  assert.match(JSON.stringify(r2.error?.issues), /fuera de la paleta/);

  assert.equal(Componente.safeParse({ ...tina(), svg: "<svg/>" }).success, false);
  assert.equal(Componente.safeParse({ ...tina(), paleta: ["#FFF"] }).success, false);
  assert.equal(Componente.safeParse({ ...tina(), slug: "Tina De Esmalte" }).success, false);

  const escenaConDeMas = { ...paso().escena, html: "<b>hola</b>" };
  assert.equal(Escena.safeParse(escenaConDeMas).success, false);
  const tresFaltantes = paso().escena;
  tresFaltantes.faltantes = [tresFaltantes.faltantes[0], tresFaltantes.faltantes[0], tresFaltantes.faltantes[0]];
  assert.equal(Escena.safeParse(tresFaltantes).success, false);
  assert.equal(Proceso.safeParse({ pasos: [paso()] }).success, false); // mínimo 2 pasos
});
