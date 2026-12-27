import assert from "node:assert/strict";
import { test } from "node:test";
import { fotoDelPasoVisto, pedirFotos } from "./fotos.js";

const foto = (eventoId: number, pasoId: string, fecha: string) => ({
  eventoId, pasoId, fecha, url: `/api/lotes/7/eventos/${eventoId}/foto`, subidaEn: fecha,
});
const responde = (estado: number, cuerpo: unknown) => async () => new Response(JSON.stringify(cuerpo), { status: estado });

test("mi_pieza_ensena_la_foto_mas_reciente_del_paso_que_se_ve", () => {
  const fotos = [foto(1, "tornear", "2026-12-10T18:00:00.000Z"), foto(2, "tornear", "2026-12-12T18:00:00.000Z"), foto(3, "secar", "2026-12-13T18:00:00.000Z")];
  assert.equal(fotoDelPasoVisto(fotos, { id: "tornear", navegable: true })?.eventoId, 2);
  assert.equal(fotoDelPasoVisto(fotos, { id: "quemar", navegable: true }), null);
});

test("un_paso_reservado_o_que_falta_no_lleva_foto", () => {
  const fotos = [foto(1, "esmaltar", "2026-12-10T18:00:00.000Z")];
  assert.equal(fotoDelPasoVisto(fotos, { id: "esmaltar", navegable: true })?.eventoId, 1);
  assert.equal(fotoDelPasoVisto(fotos, { id: "esmaltar", navegable: false }), null);
  assert.equal(fotoDelPasoVisto(fotos, { id: null, navegable: true }), null);
});

test("las_fotos_se_piden_del_lote_y_sin_clave", async () => {
  const pedidas: unknown[][] = [];
  const fotos = [foto(1, "tornear", "2026-12-10T18:00:00.000Z")];
  const r = await pedirFotos(7, async (...args: unknown[]) => { pedidas.push(args); return new Response(JSON.stringify({ fotos })); });
  assert.deepEqual(r, fotos);
  assert.deepEqual(pedidas, [["/api/lotes/7/fotos"]]);
});

test("si_las_fotos_fallan_se_conserva_lo_que_ya_se_veia", async () => {
  assert.deepEqual(await pedirFotos(7, responde(200, { fotos: [] })), []);
  assert.equal(await pedirFotos(7, responde(500, {})), null);
  assert.equal(await pedirFotos(7, responde(200, { otra: 1 })), null);
  assert.equal(await pedirFotos(7, async () => { throw new Error("sin red"); }), null);
});
