import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import express, { type RequestHandler } from "express";
import { limitar } from "./limitar.js";

async function levantar(t: TestContext, limite: RequestHandler) {
  const app = express();
  const responder: RequestHandler = (_req, res) => void res.json({ ok: true });
  app.post("/api/procesos/:id", limite, responder);
  app.post("/api/lotes", limite, responder);
  const servidor = app.listen(0, "127.0.0.1");
  await new Promise((listo) => servidor.once("listening", listo));
  t.after(() => new Promise((listo) => servidor.close(listo)));
  const { port } = servidor.address() as AddressInfo;
  return (ruta: string) => fetch(`http://127.0.0.1:${port}${ruta}`, { method: "POST" });
}

test("pasado_el_maximo_responde_429", async (t) => {
  const pedir = await levantar(t, limitar({ ventanaMs: 60_000, maximo: 2, ahora: () => 1_000 }));
  assert.equal((await pedir("/api/procesos/1")).status, 200);
  assert.equal((await pedir("/api/procesos/2")).status, 200);

  // Cambiar el id no abre otra cuenta: es la misma ruta.
  const r = await pedir("/api/procesos/3");
  assert.equal(r.status, 429);
  assert.equal(r.headers.get("retry-after"), "60");
  const { error } = (await r.json()) as { error: { codigo: string; mensaje: string } };
  assert.equal(error.codigo, "demasiadas-peticiones");
  assert.match(error.mensaje, /Espera 60 segundos/);

  assert.equal((await pedir("/api/lotes")).status, 200); // otra ruta lleva su propia cuenta
});

test("la_ventana_se_reinicia_con_el_tiempo", async (t) => {
  let reloj = 0;
  const pedir = await levantar(t, limitar({ ventanaMs: 10_000, maximo: 1, ahora: () => reloj }));
  assert.equal((await pedir("/api/lotes")).status, 200);
  reloj = 9_999;
  const r = await pedir("/api/lotes");
  assert.equal(r.status, 429);
  assert.equal(r.headers.get("retry-after"), "1");
  reloj = 10_000;
  assert.equal((await pedir("/api/lotes")).status, 200);
  assert.equal((await pedir("/api/lotes")).status, 429);
});
