import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cifraDeCuentas,
  ErrorDeRed,
  puedeReintentar,
  RechazoDelTaller,
  accionDelBoton,
  cabecerasDelPedido,
  minutosDeDuracion,
  nuevaLlave,
  pedidoDeEvento,
  preguntaDeTiempo,
  tocarAnular,
  textoCuentas,
  ultimoAvisoId,
  type Evento,
  type Lote,
} from "./logica.js";

const PASOS = [
  { id: "amasar", titulo: "Amasar el barro", cita: "Primero amaso el barro", duracionDicha: null, reservado: false },
  { id: "torno", titulo: "Levantar en el torno", cita: "Luego levanto la jarra", duracionDicha: null, reservado: false },
  { id: "secar", titulo: "Secando a la sombra", cita: "La dejo secar", duracionDicha: "dos semanas", reservado: false },
];

function lote(sobre: Partial<Lote> = {}): Lote {
  return {
    id: 7,
    estado: "abierto",
    taller: { nombre: "Taller de prueba", oficio: "cerámica", localidad: "Pátzcuaro", ficticio: true },
    pasos: PASOS,
    punto: { estado: "por-empezar", numero: 0, total: 3, pasoId: null, titulo: null, desde: null },
    historial: [],
    lugares: { total: 40, guardados: 8, paraApartar: 32, apartados: 0, disponibles: 32 },
    ocupados: [],
    ...sobre,
  };
}

const aviso = (id: number, tipo: Evento["tipo"], pasoId: string | null, anulado = false): Evento => ({
  id, pasoId, tipo, anulaId: null, ocurrioEn: "2026-12-20T10:00:00.000Z", anulado,
});

test("empezar_el_siguiente_paso_registra_un_evento", () => {
  const accion = accionDelBoton(lote());
  assert.deepEqual(accion, { tipo: "empezo", pasoId: "amasar", etiqueta: "Empezar siguiente paso" });

  const { url, init } = pedidoDeEvento(7, "clave-taller", accion!, "llave-1");
  assert.equal(url, "/api/lotes/7/eventos");
  assert.equal(init.method, "POST");
  const cabeceras = init.headers as Record<string, string>;
  assert.equal(cabeceras["x-clave-maestro"], "clave-taller");
  assert.equal(cabeceras["idempotency-key"], "llave-1");
  assert.deepEqual(JSON.parse(init.body as string), { tipo: "empezo", pasoId: "amasar" });

  // Un reintento manda la misma llave; un toque nuevo, otra.
  assert.equal(pedidoDeEvento(7, "clave-taller", accion!, "llave-1").init.headers["idempotency-key" as never], "llave-1");
  assert.notEqual(nuevaLlave(), nuevaLlave());
});

test("anular_pide_confirmacion_y_registra_otro_evento", () => {
  const conAvisos = lote({
    punto: { estado: "en-curso", numero: 1, total: 3, pasoId: "amasar", titulo: "Amasar el barro", desde: "2026-12-20T10:00:00.000Z" },
    historial: [aviso(10, "empezo", "amasar"), aviso(11, "termino", "amasar")],
  });
  assert.equal(ultimoAvisoId(conAvisos.historial), 11);

  // Tocar Anular solo pide confirmar: todavía no hay pedido.
  const primero = tocarAnular({ fase: "listo" }, conAvisos);
  assert.equal(primero.fase, "confirmando");
  assert.equal(primero.accion?.tipo, "anulado");
  assert.equal(primero.accion?.anulaId, 11);

  // Confirmado, el pedido es un evento nuevo que anula el 11; no borra nada.
  const { init } = pedidoDeEvento(7, "clave-taller", primero.accion!, "llave-2");
  assert.equal(init.method, "POST");
  assert.deepEqual(JSON.parse(init.body as string), { tipo: "anulado", anulaId: 11 });

  // Sin avisos vigentes no hay nada que anular.
  const vacio = lote({ historial: [aviso(10, "empezo", "amasar", true), aviso(11, "anulado", "amasar")] });
  assert.equal(ultimoAvisoId(vacio.historial), null);
  assert.equal(tocarAnular({ fase: "listo" }, vacio).fase, "listo");
});

test("con_6_apartadas_dice_que_el_lote_ya_se_paga", () => {
  const seis = textoCuentas({ costo: 1200, librePorPieza: 200, apartadas: 6, sePaga: true, libre: 0 });
  assert.match(seis, /ya se paga/);

  const cinco = textoCuentas({ costo: 1200, librePorPieza: 200, apartadas: 5, sePaga: false, libre: -200 });
  assert.doesNotMatch(cinco, /ya se paga/);
  assert.match(cinco, /200 pesos/);

  const catorce = textoCuentas({ costo: 1200, librePorPieza: 200, apartadas: 14, sePaga: true, libre: 1600 });
  assert.match(catorce, /1,600 pesos libres/);
});

test("la_llave_y_el_punto_de_terminar_siguen_al_paso_en_curso", () => {
  const enCurso = lote({
    punto: { estado: "en-curso", numero: 3, total: 3, pasoId: "secar", titulo: "Secando a la sombra", desde: "2026-12-20T10:00:00.000Z" },
    historial: [aviso(10, "empezo", "secar")],
  });
  assert.deepEqual(accionDelBoton(enCurso), { tipo: "termino", pasoId: "secar", etiqueta: "Marcar como terminado" });
  assert.equal(accionDelBoton(lote({ punto: { ...enCurso.punto, estado: "lista" } })), null);
});

test("pasado_el_tiempo_que_dijo_pregunta_si_ya_termino", () => {
  assert.equal(minutosDeDuracion("dos semanas"), 2 * 7 * 24 * 60);
  assert.equal(minutosDeDuracion("tres días"), 3 * 24 * 60);
  assert.equal(minutosDeDuracion("un rato largo"), null);

  const desde = "2026-12-01T10:00:00.000Z";
  assert.equal(preguntaDeTiempo("dos semanas", desde, new Date("2026-12-10T10:00:00.000Z")), false);
  assert.equal(preguntaDeTiempo("dos semanas", desde, new Date("2026-12-16T10:00:00.000Z")), true);
  assert.equal(preguntaDeTiempo(null, desde, new Date("2026-12-16T10:00:00.000Z")), false);
});

test("las_cabeceras_llevan_la_clave_y_la_llave", () => {
  const c = cabecerasDelPedido("clave", "llave");
  assert.equal(c["x-clave-maestro"], "clave");
  assert.equal(c["idempotency-key"], "llave");
  assert.equal(c["content-type"], "application/json");
});

test("como_dos_semanas_cuenta_como_dos_semanas", () => {
  assert.equal(minutosDeDuracion("como dos semanas"), 2 * 7 * 24 * 60);
  assert.equal(minutosDeDuracion("Unas tres horas"), 3 * 60);
  assert.equal(preguntaDeTiempo("como dos semanas", "2026-12-12T10:00:00.000Z", new Date("2026-12-28T10:00:00.000Z")), true);
});

test("un_paso_reservado_manda_su_id_real", () => {
  const conReservado = lote({
    pasos: [
      { id: "amasar", titulo: "Amasar el barro", cita: null, duracionDicha: null, reservado: false },
      { id: "primera-quema", titulo: "Primera quema", cita: null, duracionDicha: null, reservado: true },
    ],
    punto: { estado: "en-pausa", numero: 1, total: 2, pasoId: "amasar", titulo: "Amasar el barro", desde: "2026-12-20T10:00:00.000Z" },
  });
  const accion = accionDelBoton(conReservado);
  assert.equal(accion?.pasoId, "primera-quema");
  const { init } = pedidoDeEvento(7, "clave-taller", accion!, "llave-3");
  assert.deepEqual(JSON.parse(init.body as string), { tipo: "empezo", pasoId: "primera-quema" });
});

test("una_pantalla_atrasada_no_puede_avanzar_al_paso_siguiente", () => {
  // Pantalla vieja: cree que sigue "primera-quema" (reservado). Su toque lleva ese id, no el del paso que sigue.
  const atrasada = lote({
    pasos: [
      { id: "secar", titulo: "Secando", cita: null, duracionDicha: null, reservado: false },
      { id: "primera-quema", titulo: "Primera quema", cita: null, duracionDicha: null, reservado: true },
      { id: "esmaltar", titulo: "Esmaltar", cita: null, duracionDicha: null, reservado: true },
    ],
    punto: { estado: "en-pausa", numero: 1, total: 3, pasoId: "secar", titulo: "Secando", desde: "2026-12-20T10:00:00.000Z" },
  });
  const accion = accionDelBoton(atrasada);
  assert.equal(accion?.pasoId, "primera-quema");
  assert.notEqual(accion?.pasoId, "esmaltar");
});

test("lo_que_se_pinta_de_las_cuentas_con_6_5_y_14", () => {
  const seis = cifraDeCuentas({ costo: 1200, librePorPieza: 200, apartadas: 6, sePaga: true, libre: 0 });
  assert.equal(seis.valor, "0");
  assert.match(seis.etiqueta, /ya se paga/);
  const cinco = cifraDeCuentas({ costo: 1200, librePorPieza: 200, apartadas: 5, sePaga: false, libre: -200 });
  assert.equal(cinco.valor, "200");
  assert.match(cinco.etiqueta, /faltan/);
  const catorce = cifraDeCuentas({ costo: 1200, librePorPieza: 200, apartadas: 14, sePaga: true, libre: 1600 });
  assert.equal(catorce.valor, "1,600");
  assert.match(catorce.etiqueta, /libres/);
});

test("un_fallo_de_red_permite_reintentar_con_la_misma_llave", () => {
  assert.equal(puedeReintentar(new ErrorDeRed("No pudimos conectar.")), true);
  assert.equal(puedeReintentar(new RechazoDelTaller("Ese paso ya no es el que sigue.")), false);
});
