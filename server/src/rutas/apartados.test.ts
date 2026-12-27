import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { crearApp } from "../app.js";
import type { AlmacenApartados, Apartado, Cliente, LoteParaApartar } from "../db/consultas-apartados.js";
import { rutaApartados } from "./apartados.js";

const leer = (nombre: string) => JSON.parse(readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8"));
const LUPITA = "1".repeat(32);
const BETO = "2".repeat(32);

/** En memoria, con el lote de demo/semilla.json: 32 lugares para apartar, 2 apartados, secándose. Bloquea como MySQL. */
function almacenFake(cambios: Partial<LoteParaApartar> = {}) {
  const { lote: l, eventos, clientes: apodos, apartados } = leer("semilla.json");
  const clientes: Cliente[] = apodos.map((c: { apodo: string }, i: number) => ({ id: i + 1, apodo: c.apodo, clave: [LUPITA, BETO][i] }));
  const estado = {
    lote: {
      id: 1, estado: "abierto", lugares: l.lugares, guardados: l.guardados_puesto + l.guardados_rotura, pasoLimite: l.paso_limite,
      pasos: leer("proceso-jarra.json").pasos.map((p: { id: string }) => p.id),
      eventos: eventos.map((e: { paso: string; tipo: "empezo"; ocurrio_en: string }, i: number) => ({
        id: i + 1, pasoId: e.paso, tipo: e.tipo, ocurrioEn: new Date(e.ocurrio_en) })),
      apartados: apartados.map((a: { turno: number }, i: number): Apartado => ({
        id: i + 1, turno: a.turno, estado: "apartado", cliente: clientes[i], llave: null })),
      ...cambios,
    } as LoteParaApartar,
  };
  let cola: Promise<unknown> = Promise.resolve();
  const almacen: AlmacenApartados = {
    conLote(loteId, usar) {
      const turno = cola.then(async () => {
        if (loteId !== 1) return null;
        const lote = estado.lote;
        const nuevos = [...clientes];
        const r = await usar({
          lote: structuredClone(lote),
          clientePorClave: async (clave) => clientes.find((c) => c.clave === clave) ?? null,
          async crearCliente(apodo) {
            const c = { id: nuevos.length + 1, apodo, clave: String(nuevos.length + 1).padStart(32, "a") };
            nuevos.push(c);
            return c;
          },
          async agregar(a) {
            const nuevo = { id: lote.apartados.length + 1, ...a };
            lote.apartados.push(nuevo);
            return nuevo;
          },
          async cambiarEstado(id, e) { lote.apartados.find((a) => a.id === id)!.estado = e; },
        });
        clientes.splice(0, clientes.length, ...nuevos);
        return r;
      });
      cola = turno.catch(() => undefined);
      return turno;
    },
    loteDelApartado: async (id) => (estado.lote.apartados.some((a) => a.id === id) ? 1 : null),
  };
  return { almacen, lote: () => estado.lote };
}

const abiertos: { close(): void }[] = [];
after(() => abiertos.forEach((s) => s.close()));
function servidor(almacen: AlmacenApartados | null) {
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [rutaApartados({ almacen })] }).listen(0);
  abiertos.push(s);
  const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/apartados`;
  return async (metodo: string, ruta: string, { cuerpo, clave, llave }: { cuerpo?: unknown; clave?: string; llave?: string } = {}) => {
    const r = await fetch(base + ruta, {
      method: metodo,
      headers: { "content-type": "application/json", ...(clave && { "x-clave-cliente": clave }), ...(llave && { "idempotency-key": llave }) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    return { estado: r.status, json: await r.json() };
  };
}
const de = (apodo: string) => ({ cuerpo: { loteId: 1, apodo } });

test("apartar_ocupa_un_lugar_y_el_lote_lo_muestra", async () => {
  const { almacen, lote } = almacenFake();
  const pedir = servidor(almacen);
  const { estado, json } = await pedir("POST", "", de("  Ana   de Leon "));
  assert.equal(estado, 201);
  assert.deepEqual(json.apartado, { id: 3, loteId: 1, turno: 3, apodo: "Ana de Leon", estado: "apartado", lugarEnLaFila: null });
  assert.deepEqual(json.lugares, { total: 40, guardados: 8, paraApartar: 32, apartados: 3, disponibles: 29 });
  assert.equal(lote().apartados.filter((a) => a.estado === "apartado").length, 3);
  // Con su clave aparta otro sin escribir su apodo, y sigue siendo la misma persona.
  const otro = await pedir("POST", "", { cuerpo: { loteId: 1 }, clave: json.clave });
  assert.equal(otro.json.clave, json.clave);
  assert.equal(lote().apartados[3].cliente.id, lote().apartados[2].cliente.id);
});

test("dos_a_la_vez_dejan_uno_solo_y_el_otro_queda_en_la_fila_con_su_turno", async () => {
  const { almacen } = almacenFake({ lugares: 11 }); // 11 − 8 guardados − 2 apartados = 1
  const pedir = servidor(almacen);
  const r = await Promise.all([pedir("POST", "", de("Ana")), pedir("POST", "", de("Beto"))]);
  assert.deepEqual(r.map((x) => x.json.apartado.estado).sort(), ["apartado", "en-fila"]);
  const enFila = r.find((x) => x.json.apartado.estado === "en-fila")!.json;
  assert.deepEqual([enFila.apartado.turno, enFila.apartado.lugarEnLaFila, enFila.lugares.disponibles], [4, 1, 0]);
});

test("nadie_aparta_mas_de_6", async () => {
  const { almacen, lote } = almacenFake();
  const pedir = servidor(almacen);
  const mas = () => pedir("POST", "", { cuerpo: { loteId: 1 }, clave: LUPITA });
  const seis = await Promise.all(Array.from({ length: 7 }, mas)); // ya tenía 1
  assert.equal(seis.filter((r) => r.estado === 201).length, 5);
  assert.equal((await mas()).json.error.codigo, "maximo-por-persona");
  // Al soltar uno puede volver a apartar.
  await pedir("DELETE", "/1", { clave: LUPITA });
  assert.equal((await mas()).estado, 201);
  assert.equal(lote().apartados.filter((a) => a.cliente.clave === LUPITA && a.estado !== "cancelado").length, 6);
});

test("la_misma_llave_de_idempotencia_no_crea_dos_apartados", async () => {
  const { almacen, lote } = almacenFake();
  const pedir = servidor(almacen);
  const llave = "0d3c2f0e-5f0b-4a53-9d0c-1b7f6a2e9c11";
  const [a, b] = await Promise.all([pedir("POST", "", { ...de("Ana"), llave }), pedir("POST", "", { ...de("Ana"), llave })]);
  assert.deepEqual([a.estado, b.estado].sort(), [200, 201]);
  assert.deepEqual(a.json, b.json);
  assert.equal(lote().apartados.length, 3);
  // Otra persona con la misma llave no recibe la clave de la primera.
  for (const otra of [de("Luis"), { cuerpo: { loteId: 1 }, clave: BETO }]) {
    const r = await pedir("POST", "", { ...otra, llave });
    assert.equal(r.estado, 409);
    assert.ok(!JSON.stringify(r.json).includes(a.json.clave));
  }
  assert.equal((await pedir("POST", "", { ...de("Ana"), llave: "1" })).json.error.codigo, "llave-invalida");
});

test("solo_se_aparta_hasta_el_paso_limite", async () => {
  const pasos: string[] = leer("proceso-jarra.json").pasos.map((p: { id: string }) => p.id);
  const evento = (id: number, pasoId: string, tipo: "empezo" | "termino") => ({ id, pasoId, tipo, ocurrioEn: new Date() });
  const antes = pasos[pasos.indexOf("pintar") - 1];
  const probar = async (cambios: Partial<LoteParaApartar>) => (await servidor(almacenFake(cambios).almacen)("POST", "", de("Ana")));
  assert.equal((await probar({ eventos: [evento(1, antes, "termino")] })).estado, 201);
  assert.equal((await probar({ eventos: [evento(1, "pintar", "empezo")] })).json.error.codigo, "ya-no-se-aparta");
  // Un error que el taller anuló no cierra el lote.
  const anulado = [evento(1, "pintar", "empezo"), { id: 2, pasoId: "pintar", tipo: "anulado" as const, anulaId: 1, ocurrioEn: new Date() }];
  assert.equal((await probar({ eventos: anulado })).estado, 201);
  assert.equal((await probar({ estado: "cerrado" })).json.error.codigo, "lote-cerrado");
});

test("al_cancelar_el_lugar_pasa_al_siguiente_de_la_fila", async () => {
  const { almacen, lote } = almacenFake({ lugares: 10 }); // sin lugares libres
  const pedir = servidor(almacen);
  const ana = (await pedir("POST", "", de("Ana"))).json;
  await pedir("POST", "", de("Luis"));
  assert.equal((await pedir("POST", `/${ana.apartado.id}/confirmar`, { clave: ana.clave })).json.error.codigo, "sigues-en-la-fila");
  const r = await pedir("DELETE", "/1", { clave: LUPITA });
  assert.equal(r.json.apartado.estado, "cancelado");
  assert.deepEqual(lote().apartados.map((a) => a.estado), ["cancelado", "apartado", "apartado", "en-fila"]);
  // Dos toques en cancelar no le dan lugar a nadie más.
  assert.equal((await pedir("DELETE", "/1", { clave: LUPITA })).estado, 200);
  assert.equal(lote().apartados[3].estado, "en-fila");
  // Quien está en la fila puede salirse, sin mover a nadie.
  await pedir("POST", `/${ana.apartado.id}/confirmar`, { clave: ana.clave });
  assert.equal(lote().apartados[2].estado, "confirmado");
});

test("nadie_mueve_el_apartado_de_otra_persona", async () => {
  const { almacen, lote } = almacenFake();
  const pedir = servidor(almacen);
  for (const clave of [BETO, undefined]) {
    assert.equal((await pedir("DELETE", "/1", { clave })).estado, 404);
    assert.equal((await pedir("POST", "/1/confirmar", { clave })).estado, 404);
  }
  assert.equal(lote().apartados[0].estado, "apartado");
  assert.equal((await pedir("DELETE", "/99", { clave: BETO })).estado, 404);
});

test("los_errores_dicen_que_hacer", async () => {
  const pedir = servidor(almacenFake().almacen);
  const codigo = async (cuerpo: unknown, clave?: string) => (await pedir("POST", "", { cuerpo, clave })).json.error.codigo;
  assert.equal(await codigo({ apodo: "Ana" }), "lote-invalido");
  assert.equal(await codigo({ loteId: 9, apodo: "Ana" }), "lote-no-encontrado");
  assert.equal(await codigo({ loteId: 1, apodo: " " }), "apodo-invalido");
  assert.equal(await codigo({ loteId: 1, apodo: "a".repeat(41) }), "apodo-invalido");
  assert.equal(await codigo({ loteId: 1, apodo: "ana@correo.mx" }), "solo-apodo");
  assert.equal(await codigo({ loteId: 1, apodo: "Ana 55 1234 5678" }), "solo-apodo");
  assert.equal(await codigo({ loteId: 1 }, "f".repeat(32)), "cliente-no-encontrado");
  assert.equal(await codigo({ loteId: 1 }, "corta"), "clave-invalida");
  assert.equal((await servidor(null)("POST", "", de("Ana"))).estado, 503);
});
