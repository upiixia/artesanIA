import assert from "node:assert/strict";
import { test } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FotoDelPaso } from "./FotoDelPaso";
import { cargarFotoConClave, MAXIMO_BYTES, mensajeDeError, pedidoDeSubida, revisarArchivo, textoDeQuienLaVe, ultimaDelPaso } from "./logica";
import { VistaSubirFoto } from "./VistaSubirFoto";

// `tsx` compila el JSX a React.createElement; Vite no lo necesita.
Object.assign(globalThis, { React });

const dibujo = React.createElement("canvas", { "aria-label": "Secando a la sombra" });
const foto = { eventoId: 4, pasoId: "secar", url: "/api/lotes/1/eventos/4/foto", fecha: "2026-12-13T02:00:00.000Z", subidaEn: "2026-12-13T03:00:00.000Z" };
const ver = (props: Partial<React.ComponentProps<typeof FotoDelPaso>>) =>
  renderToStaticMarkup(React.createElement(FotoDelPaso, { dibujo, foto: null, paso: "Secar a la sombra", ...props }));

test("sin_foto_solo_se_ve_el_dibujo_del_paso", () => {
  const html = ver({});
  assert.match(html, /<canvas/);
  assert.match(html, /Dibujo del paso/);
  assert.doesNotMatch(html, /<img|Foto del taller|alert/);
  // Con clave la foto llega por fetch: mientras tanto tampoco queda un hueco.
  assert.doesNotMatch(ver({ foto, clave: "c" }), /<img|Foto del taller/);
});

test("la_foto_se_distingue_del_dibujo_y_dice_su_fecha", () => {
  const html = ver({ foto });
  // 02:00 UTC del 13 todavía es 12 de diciembre en México.
  assert.match(html, /Foto del taller, 12 de diciembre/);
  assert.match(html, /Dibujo del paso/);
  assert.match(html, /<img[^>]*src="\/api\/lotes\/1\/eventos\/4\/foto\?v=2026-12-13T03%3A00%3A00\.000Z"/);
  assert.match(html, /alt="Foto del taller del paso Secar a la sombra, 12 de diciembre"/);
  assert.ok(html.indexOf("<img") < html.indexOf("<canvas"), "la foto va primero: es lo principal");
});

test("cada_error_al_subir_se_explica_en_palabras", () => {
  assert.equal(revisarArchivo({ type: "image/jpeg", size: MAXIMO_BYTES }), null);
  assert.match(revisarArchivo({ type: "image/png", size: MAXIMO_BYTES + 1 }) ?? "", /10 MB/);
  assert.match(revisarArchivo({ type: "application/pdf", size: 10 }) ?? "", /no es una foto/);
  const esperado: [number, RegExp][] = [[401, /clave del taller/], [403, /no es la de este taller/], [404, /ya no está/], [409, /se anuló/], [413, /10 MB/], [415, /no es una foto/], [429, /Espera un minuto/], [500, /Vuelve a intentarlo/]];
  for (const [estado, texto] of esperado) assert.match(mensajeDeError(estado), texto, String(estado));
});

test("la_foto_se_manda_tal_cual_con_la_clave", () => {
  const archivo = new File([new Uint8Array([1, 2, 3])], "jarra.png", { type: "image/png" });
  const { url, init } = pedidoDeSubida(1, 4, "clave-taller", archivo);
  assert.equal(url, "/api/lotes/1/eventos/4/foto");
  assert.equal(init.method, "POST");
  assert.equal(init.body, archivo);
  assert.deepEqual(init.headers, { "x-clave-maestro": "clave-taller", "content-type": "image/png" });
});

test("de_cada_paso_se_ve_la_foto_mas_reciente", () => {
  const nueva = { ...foto, eventoId: 9, fecha: "2026-12-20T18:00:00.000Z" };
  assert.equal(ultimaDelPaso([nueva, foto, { ...nueva, eventoId: 12, pasoId: "hornear" }], "secar")?.eventoId, 9);
  assert.equal(ultimaDelPaso([foto], "hornear"), null);
  assert.equal(ultimaDelPaso([foto], null), null);
});

test("la_foto_con_clave_se_pide_por_fetch_y_se_libera", async () => {
  const pedidos: unknown[] = [];
  const liberadas: string[] = [];
  const vistas: (string | null)[] = [];
  const deps = {
    pedir: async (url: string, init?: RequestInit) => { pedidos.push([url, init?.headers]); return new Response("bytes"); },
    crear: () => "blob:1",
    liberar: (u: string) => void liberadas.push(u),
  };
  const soltar = cargarFotoConClave("/f", "c", (u) => vistas.push(u), deps);
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(pedidos, [["/f", { "x-clave-maestro": "c" }]]);
  assert.deepEqual([...vistas], ["blob:1"]);
  soltar();
  assert.deepEqual(liberadas, ["blob:1"]);

  // Si se suelta antes de que llegue, no se crea nada que quede sin liberar.
  cargarFotoConClave("/f", "c", (u) => vistas.push(u), deps)();
  await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(vistas, ["blob:1"]);
});

test("subir_foto_ofrece_un_solo_boton_principal_en_cada_momento", () => {
  const base = { actualSrc: null, previaSrc: null, enviando: false, error: null, guardada: false, onElegir: () => undefined, onGuardar: () => undefined };
  const ver = (cambios: object) => renderToStaticMarkup(React.createElement(VistaSubirFoto, { ...base, ...cambios }));
  const principales = (html: string) => [...html.matchAll(/<button[^>]*bg-accent[^>]*>([^<]*)</g)].map((m) => m[1]);
  assert.deepEqual(principales(ver({})), ["Elegir o tomar foto"]);
  assert.match(ver({}), /accept="image\/jpeg,image\/png,image\/webp"/);
  const conPrevia = ver({ previaSrc: "blob:2" });
  assert.deepEqual(principales(conPrevia), ["Guardar foto"]);
  assert.match(conPrevia, /todavía no se guarda/);
  assert.match(conPrevia, /Elegir otra/);
  const guardada = ver({ actualSrc: "blob:3", guardada: true });
  assert.match(guardada, /Foto guardada/);
  assert.match(guardada, /Cambiar la foto/);
  assert.match(ver({ error: "Algo pasó" }), /role="alert"[^>]*>Algo pasó/);
});

test("la_foto_de_un_paso_reservado_no_dice_que_la_ve_quien_aparto", () => {
  assert.equal(textoDeQuienLaVe(false), "La foto que ve quien apartó.");
  assert.equal(textoDeQuienLaVe(true), "Todavía no la ve el público: se verá cuando el paso se abra.");
  const base = { actualSrc: "blob:3", previaSrc: null, enviando: false, error: null, guardada: false, onElegir: () => undefined, onGuardar: () => undefined };
  const reservado = renderToStaticMarkup(React.createElement(VistaSubirFoto, { ...base, reservado: true }));
  assert.match(reservado, /se verá cuando el paso se abra/);
  assert.doesNotMatch(reservado, /quien apartó/);
  assert.match(renderToStaticMarkup(React.createElement(VistaSubirFoto, base)), /La foto que ve quien apartó\./);
});
