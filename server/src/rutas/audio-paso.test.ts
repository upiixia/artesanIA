import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { crearApp } from "../app.js";
import type { DatosLote } from "../db/consultas-lotes.js";
import { rutaAudioPaso, type AlmacenAudios, type Audio } from "./audio-paso.js";

const CLAVE = "c".repeat(32);
const paso = (id: string, reservado = false) => ({ id, titulo: id, cita: id, duracionDicha: null, reservado, escena: {} });
const lote = {
  id: 1, taller: { claveMaestro: CLAVE }, pasos: [paso("amasar"), paso("secreto", true), paso("quema")], eventos: [],
} as unknown as DatosLote;

/** Una nota mínima con la marca de WebM, como graba Chrome. Sin la voz de nadie. */
const nota = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from("0123456789")]);
const SUBIDO = new Date(Date.UTC(2026, 11, 27, 8));

const servidores: { close(): void }[] = [];
after(() => servidores.forEach((s) => s.close()));

/** Cada prueba tiene su servidor y su almacén: ni los audios ni el límite de peticiones se comparten. */
function montar() {
  const guardados = new Map<string, Audio>();
  const almacen: AlmacenAudios = {
    lote: async (id) => (id === 1 ? lote : null),
    guardar: async (_lote, pasoId, audio) => (guardados.set(pasoId, audio), SUBIDO),
    subidos: async () => [...guardados.keys()].map((pasoId) => ({ pasoId, subidoEn: SUBIDO })),
    leer: async (_lote, pasoId) => guardados.get(pasoId) ?? null,
    quitar: async (_lote, pasoId) => guardados.delete(pasoId),
  };
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [rutaAudioPaso({ almacen })] }).listen(0);
  servidores.push(s);
  const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/lotes/1`;
  const pedir = async (metodo: string, ruta: string, cabeceras: Record<string, string> = {}, cuerpo?: Uint8Array) => {
    const r = await fetch(base + ruta, { method: metodo, headers: cabeceras, body: cuerpo && new Uint8Array(cuerpo) });
    const bytes = Buffer.from(await r.arrayBuffer());
    const json = r.headers.get("content-type")?.includes("json") ? JSON.parse(bytes.toString()) : null;
    return { estado: r.status, cabeceras: r.headers, bytes, json };
  };
  const subir = (pasoId: string, cuerpo: Uint8Array = nota, cabeceras: Record<string, string> = { "x-permiso-voz": "si" }) =>
    pedir("POST", `/pasos/${pasoId}/audio`, { "x-clave-maestro": CLAVE, ...cabeceras }, cuerpo);
  return { guardados, pedir, subir };
}

test("sin_permiso_el_audio_no_se_guarda", async () => {
  const { guardados, subir } = montar();
  const sinSi: Record<string, string>[] = [{}, { "x-permiso-voz": "no" }, { "x-permiso-voz": "" }];
  for (const cabeceras of sinSi) {
    const r = await subir("amasar", nota, cabeceras);
    assert.deepEqual([r.estado, r.json?.error?.codigo], [403, "falta-permiso"]);
  }
  assert.equal(guardados.size, 0);
  // Con su sí, y solo en ese paso.
  assert.equal((await subir("amasar")).estado, 201);
  assert.deepEqual([...guardados.keys()], ["amasar"]);
});

test("retirar_el_audio_lo_borra", async () => {
  const { guardados, pedir, subir } = montar();
  await subir("amasar");
  await subir("quema");
  const quitar = () => pedir("DELETE", "/pasos/amasar/audio", { "x-clave-maestro": CLAVE });
  const primera = await quitar();
  assert.deepEqual([primera.estado, primera.json], [200, { quitado: true }]);
  assert.deepEqual([...guardados.keys()], ["quema"]);
  assert.equal((await pedir("GET", "/pasos/amasar/audio")).estado, 404);
  assert.deepEqual((await pedir("GET", "/audios")).json.audios.map((a: { pasoId: string }) => a.pasoId), ["quema"]);
  assert.deepEqual((await quitar()).json, { quitado: false }); // tocar dos veces no es un error
});

test("cualquiera_oye_el_audio_publicado_completo_o_por_partes", async () => {
  const { pedir, subir } = montar();
  const alta = await subir("amasar", nota, { "x-permiso-voz": "si", "content-type": "text/html" }); // el tipo declarado no cuenta
  const esperado = { pasoId: "amasar", url: "/api/lotes/1/pasos/amasar/audio", subidoEn: SUBIDO.toISOString() };
  assert.deepEqual(alta.json, { audio: esperado });
  assert.deepEqual((await pedir("GET", "/audios")).json, { audios: [esperado] });

  const todo = await pedir("GET", "/pasos/amasar/audio");
  assert.equal(todo.estado, 200);
  assert.equal(todo.cabeceras.get("content-type"), "audio/webm");
  assert.equal(todo.cabeceras.get("x-content-type-options"), "nosniff");
  assert.equal(todo.cabeceras.get("accept-ranges"), "bytes");
  assert.deepEqual(todo.bytes, nota);

  // Safari pide el audio por partes: primero dos bytes y luego el resto.
  const parte = await pedir("GET", "/pasos/amasar/audio", { range: "bytes=0-1" });
  assert.equal(parte.estado, 206);
  assert.equal(parte.cabeceras.get("content-range"), `bytes 0-1/${nota.length}`);
  assert.deepEqual(parte.bytes, nota.subarray(0, 2));
  assert.equal((await pedir("GET", "/pasos/amasar/audio", { range: "bytes=900-" })).estado, 416);
});

test("solo_el_taller_publica_o_retira_su_voz", async () => {
  const { guardados, pedir, subir } = montar();
  await subir("quema");
  for (const [metodo, cuerpo] of [["POST", nota], ["DELETE", undefined]] as const) {
    const sin = await pedir(metodo, "/pasos/quema/audio", { "x-permiso-voz": "si" }, cuerpo);
    assert.deepEqual([sin.estado, sin.json?.error?.codigo], [401, "falta-la-clave"]);
    const mala = await pedir(metodo, "/pasos/quema/audio", { "x-permiso-voz": "si", "x-clave-maestro": "x".repeat(32) }, cuerpo);
    assert.deepEqual([mala.estado, mala.json?.error?.codigo], [403, "clave-incorrecta"]);
  }
  assert.equal(guardados.size, 1);
});

test("un_paso_reservado_no_lleva_voz_ni_revela_su_nombre", async () => {
  const { guardados, pedir, subir } = montar();
  assert.deepEqual([(await subir("secreto")).json?.error?.codigo, guardados.size], ["paso-reservado", 0]);
  guardados.set("secreto", { bytes: nota, mime: "audio/webm" });
  assert.deepEqual((await pedir("GET", "/audios")).json, { audios: [] });
  const oculto = await pedir("GET", "/pasos/secreto/audio");
  const inexistente = await pedir("GET", "/pasos/no-existe/audio");
  assert.equal(oculto.estado, 404);
  assert.deepEqual([oculto.estado, oculto.json], [inexistente.estado, inexistente.json]);
});

test("lo_que_no_es_audio_o_pesa_de_mas_se_rechaza", async () => {
  const { guardados, subir } = montar();
  for (const malo of [Buffer.from("<script>alert(1)</script>"), Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(0)]) {
    const r = await subir("amasar", malo);
    assert.deepEqual([r.estado, r.json?.error?.codigo], [415, "no-es-audio"]);
  }
  const enorme = await subir("amasar", Buffer.concat([nota, Buffer.alloc(10 * 1024 * 1024)]));
  assert.deepEqual([enorme.estado, enorme.json?.error?.codigo], [413, "audio-muy-grande"]);
  assert.equal(guardados.size, 0);
});
