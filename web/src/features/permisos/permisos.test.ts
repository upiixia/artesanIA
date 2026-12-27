import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { alTocar, type Respuesta } from "./logica";

// Sin tsconfig en la raíz, tsx compila el JSX a la antigua y busca React como global.
Object.assign(globalThis, { React });
const { VistaPermisos } = await import("./Vista");

const nada = () => {};
const pintar = (datos: Partial<Respuesta> = {}, confirmando = false) =>
  renderToStaticMarkup(React.createElement(VistaPermisos, {
    datos: { procesoId: 1, permisos: { publicar: false, biblioteca: false }, soloEnTuCopia: false, ...datos },
    confirmando, guardando: null, errores: {}, onAccion: nada, onCancelar: nada,
  }));

test("los_dos_permisos_se_preguntan_por_separado", () => {
  const html = pintar();
  const preguntas = html.split("<fieldset").slice(1);
  assert.equal(preguntas.length, 2);
  assert.match(preguntas[0], /publicamos/i);
  assert.match(preguntas[1], /dibujos/i);
  // Ninguna viene marcada de antemano.
  assert.doesNotMatch(html, /checked|aria-pressed="true"|aria-checked="true"/);
  // Cada respuesta guarda solo su permiso.
  assert.deepEqual(alTocar("publicar"), { cambio: { publicar: true } });
  assert.deepEqual(alTocar("compartir"), { cambio: { biblioteca: true } });
  assert.deepEqual(alTocar("dejar-de-compartir"), { cambio: { biblioteca: false } });
});

test("retirar_el_relato_pide_confirmacion", () => {
  assert.deepEqual(alTocar("retirar-relato"), { confirmar: true });
  assert.deepEqual(alTocar("confirmar-retiro"), { cambio: { publicar: false } });
  const dado = { permisos: { publicar: true, biblioteca: false } };
  assert.doesNotMatch(pintar(dado), /Sí, retirar/);
  const html = pintar(dado, true);
  assert.match(html, /Sí, retirar/);
  assert.match(html, /No, dejarlo/);
  assert.match(html, /lotes en curso/i);
  assert.match(html, /siguen/i);
  // La página del lote es pública: no solo quien apartó sigue viendo los pasos.
  assert.match(html, /página del lote/);
  assert.match(html, /quien la visite/);
  // Una versión nueva sin permiso puede tener publicada la anterior: también se puede retirar.
  assert.match(pintar(), /Retirar mi relato/);
});
