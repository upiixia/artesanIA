import assert from "node:assert/strict";
import { test } from "node:test";
import type { EventoPaso } from "../../../shared/reglas/reglas.js";
import { cederLugares, hayQueConfirmar, paraApartar, primerosDelSiguienteLote, repartirRotas, type Lote, type Lugar } from "./reglas.js";

const lugar = (id: number, estado: Lugar["estado"], clienteId = id): Lugar => ({ id, clienteId, turno: id, estado });
const lote = (lugares: Lugar[], cambios: Partial<Lote> = {}): Lote => ({ lugares: 40, guardadosPuesto: 5, guardadosRotura: 3, rotas: 0, apartados: lugares, ...cambios });
/** El lote después de los cambios, para encadenar botones. */
const aplicar = (l: Lote, cambios: { id: number; estado: Lugar["estado"] }[]): Lote => ({
  ...l, apartados: l.apartados.map((a) => ({ ...a, estado: cambios.find((c) => c.id === a.id)?.estado ?? a.estado })),
});

test("al_llegar_al_paso_limite_se_pide_confirmar", () => {
  const pasos = ["esmaltar", "pintar", "segunda-quema"];
  const evento = (id: number, pasoId: string, tipo: EventoPaso["tipo"], anulaId?: number): EventoPaso => ({ id, pasoId, tipo, anulaId, ocurrioEn: new Date(0) });
  const llego = (...eventos: EventoPaso[]) => hayQueConfirmar(pasos, eventos, "pintar");
  assert.equal(llego(), false);
  assert.equal(llego(evento(1, "esmaltar", "termino")), false);
  assert.equal(llego(evento(1, "pintar", "empezo")), true);
  assert.equal(llego(evento(1, "segunda-quema", "empezo")), true);
  // Si el taller anula ese aviso, todavía no toca.
  assert.equal(llego(evento(1, "pintar", "empezo"), evento(2, "pintar", "anulado", 1)), false);
  assert.equal(hayQueConfirmar(pasos, [evento(1, "pintar", "empezo")], null), false);
});

test("quien_no_confirma_cede_su_lugar_al_siguiente_de_la_fila", () => {
  // 10 lugares − 8 guardados = 2 para apartar, y tres personas esperando. La fila llega desordenada.
  const l = lote([lugar(1, "confirmado"), lugar(2, "apartado"), lugar(5, "en-fila"), lugar(3, "en-fila"), lugar(4, "en-fila")], { lugares: 10 });
  const cambios = cederLugares(l, [2]);
  assert.deepEqual(cambios, [{ id: 2, estado: "cancelado", resultado: "no-confirmo" }, { id: 3, estado: "apartado", resultado: null }]);
  // Un segundo toque con la misma lista no le quita el lugar a quien acaba de recibirlo.
  assert.deepEqual(cederLugares(aplicar(l, cambios), [2]), []);
  // Quien confirmó mientras la maestra veía la lista conserva su lugar.
  assert.deepEqual(cederLugares(l, [1]), []);
  // Sin fila, el lugar queda libre.
  assert.deepEqual(cederLugares(lote([lugar(1, "apartado")]), [1]), [{ id: 1, estado: "cancelado", resultado: "no-confirmo" }]);
  assert.equal(l.apartados[1].estado, "apartado"); // no cambia lo que recibe
});

test("una_pieza_rota_se_cubre_con_las_guardadas", () => {
  // Lleno: 32 apartadas. Las 3 guardadas por si algo se rompe alcanzan justo para 3.
  const lleno = lote(Array.from({ length: 32 }, (_, i) => lugar(i + 1, "confirmado")));
  for (const rotas of [0, 1, 3]) assert.deepEqual(repartirRotas({ ...lleno, rotas }), []);
  assert.deepEqual(repartirRotas({ ...lleno, rotas: 4 }).map((c) => c.id), [32]);
  // Si quedan piezas sin dueño, también cubren: aquí hay 30 libres y 3 guardadas.
  assert.deepEqual(repartirRotas(lote([lugar(1, "confirmado"), lugar(2, "confirmado")], { rotas: 33 })), []);
  // Lo que la maestra guardó para su puesto no se toma sin que ella lo diga.
  assert.equal(repartirRotas(lote([lugar(1, "confirmado"), lugar(2, "confirmado")], { rotas: 34 })).length, 1);
  assert.throws(() => repartirRotas({ ...lleno, rotas: 41 }), /piezas rotas/);
  assert.throws(() => repartirRotas({ ...lleno, rotas: -1 }), /piezas rotas/);
});

test("sin_guardadas_la_persona_queda_primera_en_el_siguiente_lote", () => {
  // 11 − 8 = 3 para apartar. Se rompen 5: las 3 guardadas cubren 3 y faltan 2.
  const l = lote([lugar(1, "entregado", 10), lugar(2, "confirmado", 20), lugar(3, "confirmado", 30), lugar(4, "en-fila", 40)], { lugares: 11, rotas: 5 });
  const sinPieza = repartirRotas(l);
  // Se quedan sin pieza quienes apartaron al último. Lo entregado ya no se quita.
  assert.deepEqual(sinPieza, [{ id: 2, estado: "cancelado", resultado: "se-rompio" }, { id: 3, estado: "cancelado", resultado: "se-rompio" }]);
  // Contar las mismas rotas otra vez no le quita la pieza a nadie más.
  assert.deepEqual(repartirRotas(aplicar(l, sinPieza)), []);

  const perdieron = l.apartados.filter((a) => sinPieza.some((s) => s.id === a.id)).reverse();
  assert.deepEqual(primerosDelSiguienteLote(perdieron, [20, 30], 32), [
    { clienteId: 20, turno: 1, estado: "apartado" }, { clienteId: 30, turno: 2, estado: "apartado" },
  ]);
  // Solo si quiere, y si no cabe queda al frente de la fila.
  assert.deepEqual(primerosDelSiguienteLote(perdieron, [30], 32), [{ clienteId: 30, turno: 1, estado: "apartado" }]);
  assert.deepEqual(primerosDelSiguienteLote(perdieron, [20, 30], 1).map((p) => p.estado), ["apartado", "en-fila"]);
  assert.deepEqual(primerosDelSiguienteLote(perdieron, [], 32), []);
});

test("el_lugar_de_una_pieza_rota_no_se_vuelve_a_dar", () => {
  // Lleno y con dos en la fila. Se rompen 4: las guardadas cubren 3 y la última persona se queda sin pieza.
  const l = lote([
    lugar(1, "apartado"), ...Array.from({ length: 31 }, (_, i) => lugar(i + 2, "confirmado")), lugar(33, "en-fila"), lugar(34, "en-fila"),
  ], { rotas: 4 });
  const despues = aplicar(l, repartirRotas(l));
  assert.equal(despues.apartados[31].estado, "cancelado");
  // Alguien no confirma: se soltó una pieza de verdad, así que sube una sola persona.
  const cambios = cederLugares(despues, [1]);
  assert.deepEqual(cambios.map((c) => [c.id, c.estado]), [[1, "cancelado"], [33, "apartado"]]);
  assert.deepEqual(repartirRotas(aplicar(despues, cambios)), []);
  // Mientras las guardadas alcancen, las rotas no quitan lugares.
  assert.deepEqual([0, 3, 4, 40].map((rotas) => paraApartar({ ...l, rotas })), [32, 32, 31, 0]);
});
