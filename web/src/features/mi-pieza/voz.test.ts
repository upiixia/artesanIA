import assert from "node:assert/strict";
import { test } from "node:test";
import { pedirVoces, vozDelPasoVisto } from "./voz.js";

const voz = (pasoId: string) => ({ pasoId, url: `/api/lotes/7/pasos/${pasoId}/audio`, subidoEn: "2026-12-12T18:00:00.000Z" });
const responde = (estado: number, cuerpo: unknown) => async () => new Response(JSON.stringify(cuerpo), { status: estado });

test("el_paso_visto_con_voz_publicada_ofrece_su_audio", () => {
  const voces = [voz("tornear"), voz("secar")];
  assert.equal(vozDelPasoVisto(voces, { id: "secar", navegable: true }), "/api/lotes/7/pasos/secar/audio");
});

test("un_paso_reservado_o_sin_voz_no_ofrece_nada", () => {
  const voces = [voz("esmaltar")];
  assert.equal(vozDelPasoVisto(voces, { id: "esmaltar", navegable: false }), null);
  assert.equal(vozDelPasoVisto(voces, { id: "quemar", navegable: true }), null);
  assert.equal(vozDelPasoVisto(voces, { id: null, navegable: true }), null);
});

test("las_voces_se_piden_del_lote_y_si_falla_no_se_inventan", async () => {
  const pedidas: string[] = [];
  const lista = await pedirVoces(7, async (url) => { pedidas.push(url); return responde(200, { audios: [voz("secar")] })(); });
  assert.deepEqual(pedidas, ["/api/lotes/7/audios"]);
  assert.equal(lista?.[0]?.pasoId, "secar");
  assert.equal(await pedirVoces(7, responde(500, { error: {} })), null);
});
