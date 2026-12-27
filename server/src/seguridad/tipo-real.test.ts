import assert from "node:assert/strict";
import { test } from "node:test";
import { tipoReal } from "./tipo-real.js";

const bytes = (hex: string, relleno = 16) => Buffer.concat([Buffer.from(hex.replace(/ /g, ""), "hex"), Buffer.alloc(relleno)]);
const texto = (s: string) => Buffer.from(s, "latin1");

test("un_png_renombrado_a_mp3_no_pasa_como_audio", () => {
  const notaMp3 = bytes("89 50 4e 47 0d 0a 1a 0a"); // se llama nota.mp3, pero por dentro es PNG
  assert.deepEqual(tipoReal(notaMp3), { clase: "imagen", mime: "image/png" });
});

test("reconoce_imagen_y_audio_por_sus_primeros_bytes", () => {
  const casos: [Buffer, string, string][] = [
    [bytes("ff d8 ff e0"), "imagen", "image/jpeg"],
    [texto("GIF89a......"), "imagen", "image/gif"],
    [texto("RIFF\x10\0\0\0WEBPVP8 "), "imagen", "image/webp"],
    [texto("\0\0\0\x18ftypheic\0\0\0\0"), "imagen", "image/heic"],
    [texto("ID3\x04\0\0\0\0\0\0"), "audio", "audio/mpeg"],
    [bytes("ff fb 90 64"), "audio", "audio/mpeg"],
    [bytes("ff f1 50 80"), "audio", "audio/aac"],
    [texto("RIFF\x10\0\0\0WAVEfmt "), "audio", "audio/wav"],
    [texto("OggS\0\x02......"), "audio", "audio/ogg"],
    [bytes("1a 45 df a3"), "audio", "audio/webm"], // nota de voz de Chrome y Android
    [texto("\0\0\0\x18ftypM4A \0\0\0\0"), "audio", "audio/mp4"],
    [texto("\0\0\0\x18ftypiso5\0\0\0\0"), "audio", "audio/mp4"], // nota de voz de iPhone
  ];
  for (const [archivo, clase, mime] of casos) assert.deepEqual(tipoReal(archivo), { clase, mime }, mime);
});

test("lo_que_no_es_imagen_ni_audio_da_null", () => {
  for (const s of ["", "ID", "<svg xmlns='x'></svg>", "%PDF-1.7 ....", "MZ..............", "RIFF\x10\0\0\0AVI LIST", "\0\0\0\x18ftypqt  \0\0\0\0", "\xff\xfeh\0o\0l\0a\0"])
    assert.equal(tipoReal(texto(s)), null, JSON.stringify(s));
});
