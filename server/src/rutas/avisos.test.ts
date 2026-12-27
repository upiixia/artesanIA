import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import type { EventoPaso } from "../../../shared/reglas/reglas.js";
import { crearApp } from "../app.js";
import { avisosAlTerminar, queHacer, textoDeCambio, textoLista, textoSinDueno } from "../avisos/reglas.js";
import type { AlmacenAvisos } from "../db/consultas-avisos.js";
import type { Lote, Lugar } from "../fila/reglas.js";
import { rutaAvisos } from "./avisos.js";

const LUPITA = "1".repeat(32);
/** En memoria: la jarra 1, y Lupita con su enlace. Una persona y una pieza quedan una sola vez, como en MySQL. */
function almacenFake() {
  const claves = [LUPITA];
  const pedidos = new Set<string>();
  const almacen: AlmacenAvisos = {
    async pedir(piezaId, quien) {
      if (piezaId !== 1) return "no-hay-pieza";
      if ("clave" in quien && !claves.includes(quien.clave)) return "no-hay-cliente";
      const clave = "clave" in quien ? quien.clave : String(claves.length + 1).repeat(32);
      if (!claves.includes(clave)) claves.push(clave);
      const llave = `${clave} ${piezaId}`;
      const repetido = pedidos.has(llave);
      pedidos.add(llave);
      return { clave, pieza: "Jarra azul", repetido };
    },
  };
  return { almacen, pedidos, claves };
}

const abiertos: { close(): void }[] = [];
after(() => abiertos.forEach((s) => s.close()));
function servidor(almacen: AlmacenAvisos | null) {
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [rutaAvisos({ almacen })] }).listen(0);
  abiertos.push(s);
  const url = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/avisos-pedidos`;
  return async (cuerpo: unknown, clave?: string) => {
    const r = await fetch(url, {
      method: "POST", body: JSON.stringify(cuerpo),
      headers: { "content-type": "application/json", ...(clave && { "x-clave-cliente": clave }) },
    });
    return { estado: r.status, cache: r.headers.get("cache-control"), cuerpo: await r.json() };
  };
}

const lugar = (id: number, estado: Lugar["estado"], clienteId = id): Lugar => ({ id, clienteId, turno: id, estado });
const lote = (apartados: Lugar[], cambios: Partial<Lote> = {}): Lote =>
  ({ lugares: 10, guardadosPuesto: 5, guardadosRotura: 3, rotas: 0, apartados, ...cambios });

test("al_terminar_la_ultima_quema_se_crea_el_aviso", () => {
  const pasos = ["pintar", "segunda-quema"];
  const evento = (id: number, pasoId: string, tipo: EventoPaso["tipo"], anulaId?: number): EventoPaso => ({ id, pasoId, tipo, anulaId, ocurrioEn: new Date(0) });
  const antes = [evento(1, "pintar", "termino"), evento(2, "segunda-quema", "empezo")];
  const fin = evento(3, "segunda-quema", "termino");
  assert.equal(queHacer(pasos, [], evento(1, "pintar", "termino")), null);
  assert.equal(queHacer(pasos, antes.slice(0, 1), antes[1]), null);
  assert.equal(queHacer(pasos, antes, fin), "avisar");
  // Si el taller se equivocó y lo anula, el aviso deja de ser cierto. Si vuelve a terminar, se avisa otra vez.
  assert.equal(queHacer(pasos, [...antes, fin], evento(4, "segunda-quema", "anulado", 3)), "retirar");
  assert.equal(queHacer(pasos, antes, evento(3, "segunda-quema", "anulado", 2)), null);
  assert.equal(queHacer(pasos, [...antes, fin, evento(4, "segunda-quema", "anulado", 3)], evento(5, "segunda-quema", "termino")), "avisar");

  // Un aviso por persona, aunque tenga dos lugares. Quien canceló o sigue en la fila no tiene pieza.
  const l = lote([lugar(1, "apartado", 10), lugar(2, "confirmado", 10), lugar(3, "entregado", 20), lugar(4, "cancelado", 30), lugar(5, "en-fila", 40)]);
  assert.deepEqual(avisosAlTerminar("Jarra azul", l, []).listas, [
    { clienteId: 10, texto: "Tu jarra está lista" }, { clienteId: 20, texto: "Tu jarra está lista" },
  ]);
  assert.equal(textoLista("Florero de barro"), "Tu florero está listo");
  // Si no se sabe cómo concuerda, no se adivina.
  assert.equal(textoLista("Tapete de lana"), "Tu pieza está lista: Tapete de lana");
});

test("una_pieza_sin_dueno_dispara_los_avisos_pedidos", () => {
  const texto = textoSinDueno("Jarra azul");
  assert.match(texto, /sin dueño.*Jarra azul/);
  // 10 − 5 del puesto − 3 con dueño = 2 de las guardadas que no hicieron falta.
  const tres = [lugar(1, "confirmado"), lugar(2, "confirmado"), lugar(3, "apartado")];
  assert.deepEqual(avisosAlTerminar("Jarra azul", lote(tres), [50, 60]).sinDueno, [{ clienteId: 50, texto }, { clienteId: 60, texto }]);
  // Quien ya tiene la suya recibe solo ese aviso.
  const r = avisosAlTerminar("Jarra azul", lote(tres), [2, 50]);
  assert.deepEqual([r.listas.length, r.sinDueno.map((a) => a.clienteId)], [3, [50]]);
  // Las rotas no salieron bien: con 2 rotas no sobra ninguna.
  assert.deepEqual(avisosAlTerminar("Jarra azul", lote(tres, { rotas: 2 }), [50]).sinDueno, []);
});

test("pedir_aviso_dos_veces_no_lo_duplica", async () => {
  const f = almacenFake();
  const pedir = servidor(f.almacen);
  const una = await pedir({ piezaId: 1 }, LUPITA);
  assert.deepEqual([una.estado, una.cuerpo], [201, { pedido: { piezaId: 1, pieza: "Jarra azul" }, clave: LUPITA }]);
  const dos = await pedir({ piezaId: 1 }, LUPITA);
  assert.deepEqual([dos.estado, dos.cuerpo], [200, una.cuerpo]);
  assert.equal(f.pedidos.size, 1);

  // Quien no alcanzó lugar no tiene enlace: con un apodo recibe el suyo, y con él ya no se duplica.
  const nueva = await pedir({ piezaId: 1, apodo: "  Carmen " });
  assert.equal(nueva.estado, 201);
  assert.equal(nueva.cache, "no-store"); // trae su clave privada
  assert.equal((await pedir({ piezaId: 1 }, nueva.cuerpo.clave)).estado, 200);
  assert.equal(f.pedidos.size, 2);
});

test("un_pedido_de_aviso_mal_hecho_dice_que_hacer", async () => {
  const f = almacenFake();
  const pedir = servidor(f.almacen);
  const casos: [unknown, string | undefined, number, string][] = [
    [{ apodo: "Ana" }, undefined, 400, "pieza-invalida"],
    [{ piezaId: 1 }, undefined, 400, "apodo-invalido"],
    [{ piezaId: 1, apodo: "ana@correo.mx" }, undefined, 400, "solo-apodo"],
    [{ piezaId: 1 }, "corta", 400, "clave-invalida"],
    [{ piezaId: 1 }, "9".repeat(32), 404, "cliente-no-encontrado"],
    [{ piezaId: 2, apodo: "Ana" }, undefined, 404, "pieza-no-encontrada"],
  ];
  for (const [cuerpo, clave, estado, codigo] of casos) {
    const r = await pedir(cuerpo, clave);
    assert.deepEqual([r.estado, r.cuerpo.error.codigo], [estado, codigo], codigo);
  }
  assert.equal(f.pedidos.size, 0);
  assert.equal((await servidor(null)({ piezaId: 1, apodo: "Ana" })).estado, 503);
});

test("quien_pierde_o_gana_lugar_recibe_un_aviso_que_dice_por_que", () => {
  assert.match(textoDeCambio("Jarra azul", 32, { estado: "cancelado", resultado: "se-rompio" })!, /rompieron.*lugar 32.*Jarra azul/);
  assert.match(textoDeCambio("Jarra azul", 7, { estado: "cancelado", resultado: "no-confirmo" })!, /lugar 7.*Jarra azul.*confirm/);
  assert.match(textoDeCambio("Jarra azul", 33, { estado: "apartado", resultado: null })!, /Ya tienes lugar.*Jarra azul.*[Cc]onfirma/);
  assert.equal(textoDeCambio("Jarra azul", 1, { estado: "entregado", resultado: null }), null);
});
