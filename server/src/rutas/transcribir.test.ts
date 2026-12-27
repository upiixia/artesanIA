import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { crearGrabadora, type EstadoGrabadora, type Microfono } from "../../../web/src/lib/voz/grabacion.js";
import { crearApp } from "../app.js";
import { ErrorDeIa, type LlamadaIa, type Transcriptor } from "../ia/interfaces.js";
import { crearIa, elegirMotor } from "../ia/proveedor.js";
import rutaPorDefecto, { MAXIMO_BYTES, rutaTranscribir } from "./transcribir.js";

const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from("la voz de la maestra")]);

/** Servidor real con la ruta montada como en producción. */
async function servir(t: TestContext, ia: Transcriptor) {
  const app = crearApp({ almacen: null, dirWeb: null, rutas: [rutaTranscribir({ ia })] });
  const servidor = app.listen(0, "127.0.0.1");
  await new Promise((listo) => servidor.once("listening", listo));
  t.after(() => new Promise((listo) => servidor.close(listo)));
  const url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/transcribir`;
  return async (cuerpo: Uint8Array, tipo = "audio/webm") => {
    const r = await fetch(url, { method: "POST", body: new Uint8Array(cuerpo), headers: { "content-type": tipo } });
    return { estado: r.status, cuerpo: await r.json().catch(() => null) };
  };
}

function iaDePrueba() {
  const audios: { audio: Uint8Array; copia: string; mime: string }[] = [];
  const ia: Transcriptor = {
    async transcribir({ audio, mime }) {
      audios.push({ audio, copia: Buffer.from(audio).toString("latin1"), mime });
      return { datos: { texto: "Primero amaso el barro." }, grabada: false };
    },
  };
  return { ia, audios };
}

test("un_archivo_que_no_es_audio_se_rechaza", async (t) => {
  const { ia, audios } = iaDePrueba();
  const enviar = await servir(t, ia);
  const casos: [Buffer, string][] = [
    [Buffer.from("89504e470d0a1a0a00", "hex"), "audio/webm"], // una imagen que dice ser audio
    [Buffer.from("hola"), "audio/mpeg"],
    [Buffer.alloc(0), "audio/webm"],
    [Buffer.from('{"audio":1}'), "application/json"],
  ];
  for (const [cuerpo, tipo] of casos) {
    const r = await enviar(cuerpo, tipo);
    assert.equal(r.estado, 415, tipo);
    assert.equal(r.cuerpo.error.codigo, "no-es-audio");
  }
  assert.equal(audios.length, 0);

  const bien = await enviar(WEBM, "application/octet-stream");
  assert.deepEqual(bien, { estado: 200, cuerpo: { texto: "Primero amaso el barro.", grabada: false } });
  assert.equal(audios[0].mime, "audio/webm");
});

test("mas_de_10_mb_se_rechaza", async (t) => {
  assert.equal(MAXIMO_BYTES, 10 * 1024 * 1024);
  const { ia, audios } = iaDePrueba();
  const enviar = await servir(t, ia);
  const de = (bytes: number) => Buffer.concat([WEBM, Buffer.alloc(bytes - WEBM.length)]);
  const r = await enviar(de(MAXIMO_BYTES + 1));
  assert.equal(r.estado, 413);
  assert.equal(r.cuerpo.error.codigo, "audio-muy-grande");
  assert.equal(audios.length, 0);
  assert.equal((await enviar(de(MAXIMO_BYTES))).estado, 200);
});

test("el_audio_no_se_guarda_despues_de_transcribir", async (t) => {
  const { ia, audios } = iaDePrueba();
  const enviar = await servir(t, ia);
  await enviar(WEBM);
  assert.equal(audios.length, 1);
  assert.equal(audios[0].copia, WEBM.toString("latin1")); // llegó completo
  assert.ok(audios[0].audio.every((b) => b === 0)); // y ya no queda nada en memoria

  // Tampoco cuando la transcripción falla, y el error no cuenta detalles.
  let recibido: Uint8Array = new Uint8Array();
  const falla = await servir(t, {
    async transcribir({ audio }) {
      recibido = audio;
      throw new ErrorDeIa("no-respondio", "detalle interno");
    },
  });
  const r = await falla(WEBM);
  assert.equal(r.estado, 502);
  assert.equal(JSON.stringify(r.cuerpo).includes("detalle interno"), false);
  assert.ok(recibido.length > 0 && recibido.every((b) => b === 0));

  // Lo que se registra de la llamada no lleva ni el audio ni el texto.
  const filas: LlamadaIa[] = [];
  const grabada = await servir(t, crearIa({ motor: elegirMotor({}), registrar: async (f) => void filas.push(f) }));
  assert.equal((await grabada(WEBM)).cuerpo.grabada, true); // la pantalla dice "Respuesta grabada"
  assert.deepEqual(Object.keys(filas[0]).sort(), ["modelo", "ms", "tokens", "uso", "valido"]);
});

test("hay_un_limite_de_peticiones", async (t) => {
  const enviar = await servir(t, iaDePrueba().ia);
  const estados: number[] = [];
  for (let i = 0; i < 11; i++) estados.push((await enviar(WEBM)).estado);
  assert.deepEqual(estados, [...Array(10).fill(200), 429]);
  assert.equal(typeof rutaPorDefecto({ pool: null }), "function"); // la forma que carga index.ts
});

/** Micrófono de prueba. */
function microfono(alPedir: () => void = () => {}) {
  const hechos: string[] = [];
  const m: Microfono = {
    async abrir() {
      alPedir();
      hechos.push("abrir");
      return {
        terminar: async () => {
          hechos.push("terminar");
          return new Blob([new Uint8Array(WEBM)], { type: "audio/webm" });
        },
        cancelar: () => void hechos.push("cancelar"),
      };
    },
  };
  return { m, hechos };
}

test("sin_permiso_de_microfono_queda_el_texto", async () => {
  const nunca = async () => assert.fail("no hay nada que enviar");
  const negado = Object.assign(new Error("Permission denied"), { name: "NotAllowedError" });
  const casos: [Error, RegExp][] = [[negado, /permiso/i], [new Error("no hay"), /micrófono/i]];
  for (const [causa, dice] of casos) {
    const estados: EstadoGrabadora[] = [];
    const sinMicrofono = microfono(() => { throw causa; }).m;
    const g = crearGrabadora({ microfono: sinMicrofono, enviar: nunca, alCambiar: (e) => estados.push(e), alTexto: nunca });
    await g.grabar();
    assert.deepEqual(estados.map((e) => e.tipo), ["pidiendo", "solo-texto"]);
    const ultimo = estados[1];
    assert.ok(ultimo.tipo === "solo-texto" && dice.test(ultimo.aviso) && /escrib/i.test(ultimo.aviso));
  }
});

test("la_nota_se_graba_se_oye_y_solo_se_envia_con_el_boton", async () => {
  const { m, hechos } = microfono();
  const enviados: Blob[] = [];
  const textos: [string, boolean][] = [];
  const estados: EstadoGrabadora[] = [];
  const estado = () => estados[estados.length - 1];
  let falla = true;
  const g = crearGrabadora({
    microfono: m,
    enviar: async (audio) => {
      enviados.push(audio);
      if (falla) throw new Error("No se pudo pasar la nota a texto.");
      return { texto: "Primero amaso el barro.", grabada: true };
    },
    alCambiar: (e) => estados.push(e),
    alTexto: (texto, grabada) => textos.push([texto, grabada]),
  });
  await g.grabar();
  await g.terminar();
  assert.deepEqual(estados.map((e) => e.tipo), ["pidiendo", "grabando", "revisando"]);
  assert.equal(enviados.length, 0);

  await g.enviar();
  const conAviso = estado(); // si falla, la nota sigue ahí para intentarlo otra vez
  assert.ok(conAviso.tipo === "revisando" && conAviso.aviso === "No se pudo pasar la nota a texto.");
  falla = false;
  await g.enviar();
  assert.deepEqual(textos, [["Primero amaso el barro.", true]]);
  assert.equal(estado().tipo, "lista");
  assert.equal(enviados.length, 2);

  // Cerrar la pantalla apaga el micrófono, también si el permiso llega después.
  await g.grabar();
  g.cerrar();
  assert.deepEqual(hechos.slice(-2), ["abrir", "cancelar"]);
  const tarde = g.grabar();
  g.cerrar();
  await tarde;
  assert.deepEqual(hechos.slice(-2), ["abrir", "cancelar"]);
  assert.equal(estado().tipo, "pidiendo"); // después de cerrar no avisa nada más
});
