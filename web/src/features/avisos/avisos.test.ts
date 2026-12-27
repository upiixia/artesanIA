import assert from "node:assert/strict";
import { test } from "node:test";
import { ordenarAvisos, pedirAviso, type Pedir } from "./logica";

const aviso = (id: number, creadoEn: string, texto = `aviso ${id}`) => ({ id, texto, creadoEn });

test("el_aviso_mas_reciente_se_ve_primero", () => {
  const llegan = [
    aviso(1, "2026-12-20T10:00:00.000Z"),
    aviso(4, "2026-12-27T09:00:00.000Z", "Tu jarra está lista"),
    aviso(2, "2026-12-22T10:00:00.000Z"),
    aviso(3, "2026-12-27T09:00:00.000Z"), // misma hora: gana el que se guardó después
  ];
  const vistos = ordenarAvisos(llegan);
  assert.deepEqual(vistos.map((a) => a.id), [4, 3, 2, 1]);
  assert.equal(vistos[0].texto, "Tu jarra está lista");
  assert.equal(llegan[0].id, 1); // no cambia lo que llegó
});

const falso = (status: number, cuerpo: unknown) => {
  const llamadas: { ruta: string; cuerpo: unknown; cabeceras: Record<string, string> }[] = [];
  const pedir: Pedir = async (ruta, o) => {
    llamadas.push({ ruta, cuerpo: o.cuerpo, cabeceras: o.cabeceras });
    return { status, cuerpo };
  };
  return { pedir, llamadas };
};
const CLAVE = "a".repeat(32);
const guardado = { pedido: { piezaId: 7, pieza: "Jarra azul" }, clave: CLAVE };

test("avisame_dice_que_el_pedido_quedo_guardado", async () => {
  const nuevo = falso(201, guardado);
  const r = await pedirAviso({ piezaId: 7, apodo: "  Caro   M ", clave: null, pedir: nuevo.pedir });
  assert.deepEqual(r, { ok: true, clave: CLAVE, pieza: "Jarra azul", mensaje: "Tu pedido quedó guardado. Te avisaremos de Jarra azul." });
  assert.deepEqual(nuevo.llamadas, [{ ruta: "/api/avisos-pedidos", cuerpo: { piezaId: 7, apodo: "Caro M" }, cabeceras: {} }]);

  // Quien ya tiene enlace pide con su clave, sin apodo. Pedirlo otra vez (200) también está guardado.
  const conClave = falso(200, guardado);
  assert.equal((await pedirAviso({ piezaId: 7, apodo: "", clave: CLAVE, pedir: conClave.pedir })).ok, true);
  assert.deepEqual(conClave.llamadas[0], { ruta: "/api/avisos-pedidos", cuerpo: { piezaId: 7 }, cabeceras: { "X-Clave-Cliente": CLAVE } });

  // Si el servidor no lo guardó, no se dice que sí: se muestra su mensaje.
  const roto = falso(404, { error: { codigo: "pieza-no-encontrada", mensaje: "Esa pieza ya no está." } });
  assert.deepEqual(await pedirAviso({ piezaId: 9, apodo: "Caro", clave: null, pedir: roto.pedir }), { ok: false, mensaje: "Esa pieza ya no está." });

  // Un enlace que este taller no reconoce se deja de usar: se pide el apodo.
  const ajena = falso(404, { error: { codigo: "cliente-no-encontrado", mensaje: "Pide el aviso con un apodo." } });
  assert.deepEqual(await pedirAviso({ piezaId: 7, apodo: "", clave: CLAVE, pedir: ajena.pedir }), {
    ok: false, mensaje: "Pide el aviso con un apodo.", claveAjena: true,
  });

  // Sin apodo no se envía nada.
  const vacio = falso(201, guardado);
  assert.equal((await pedirAviso({ piezaId: 7, apodo: " ", clave: null, pedir: vacio.pedir })).ok, false);
  assert.equal(vacio.llamadas.length, 0);
});
