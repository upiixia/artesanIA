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

test("escribir_la_direccion_de_otra_forma_no_abre_otra_cuenta", async (t) => {
  const limite = limitar({ ventanaMs: 60_000, maximo: 1, ahora: () => 0 });
  const responder: RequestHandler = (_req, res) => void res.json({ ok: true });
  // Como en app.ts: las rutas viven en un Router montado bajo /api, y a veces el id está en el montaje.
  const app = express();
  const procesos = express.Router();
  procesos.post("/procesos", limite, responder);
  const lote = express.Router({ mergeParams: true });
  lote.post("/interpretar", limite, responder);
  app.use("/api", procesos);
  app.use("/api/lotes/:id", lote);
  const todo = express.Router();
  todo.use(limitar({ ventanaMs: 60_000, maximo: 1, ahora: () => 0 }));
  todo.post(["/a", "/b"], responder);
  app.use("/todo", todo);
  const servidor = app.listen(0, "127.0.0.1");
  await new Promise((listo) => servidor.once("listening", listo));
  t.after(() => new Promise((listo) => servidor.close(listo)));
  const { port } = servidor.address() as AddressInfo;
  const estados = async (...rutas: string[]) => {
    const r: number[] = [];
    for (const ruta of rutas) r.push((await fetch(`http://127.0.0.1:${port}${ruta}`, { method: "POST" })).status);
    return r;
  };

  assert.deepEqual(await estados("/api/procesos", "/API/procesos", "/api/PROCESOS/", "/api/procesos?x=1"), [200, 429, 429, 429]);
  assert.deepEqual(await estados("/api/lotes/1/interpretar", "/api/lotes/2/interpretar"), [200, 429]);
  // Puesto con `use` cuenta todo lo que cubre en una sola cuenta.
  assert.deepEqual(await estados("/todo/a", "/todo/b"), [200, 429]);
});
