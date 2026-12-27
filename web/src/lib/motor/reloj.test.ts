import assert from "node:assert/strict";
import { test } from "node:test";
import { crearReloj, modoDeEscena, type Ventana } from "./reloj.js";

/** Ventana de prueba: los cuadros del navegador llegan cuando la prueba lo dice. */
function ventanaFalsa() {
  let pendientes = new Map<number, (ahora: number) => void>();
  const avisos: (() => void)[] = [];
  let id = 0, ahora = 5_000, oculta = false;
  const ventana: Ventana = {
    pedirCuadro(f) { pendientes.set(++id, f); return id; },
    cancelarCuadro(n) { pendientes.delete(n); },
    oculta: () => oculta,
    alCambiarVisibilidad: (f) => void avisos.push(f),
  };
  return {
    ventana,
    pendientes: () => pendientes.size,
    correr(ms: number, paso = 10) {
      for (let t = 0; t < ms; t += paso) {
        ahora += paso;
        const tanda = pendientes;
        pendientes = new Map();
        for (const f of tanda.values()) f(ahora);
      }
    },
    ocultar(valor: boolean, durante = 0) { oculta = valor; for (const f of avisos) f(); ahora += durante; },
  };
}

test("el_reloj_avanza_a_10_cuadros_por_segundo", () => {
  const v = ventanaFalsa();
  const reloj = crearReloj(v.ventana);
  const tiempos: number[] = [];
  const parar = reloj.animar((t) => tiempos.push(t));
  assert.deepEqual(tiempos, [0]); // el primer cuadro sale de inmediato
  v.correr(1010); // la pantalla refresca 100 veces por segundo; la escena se pinta 10
  assert.deepEqual(tiempos, [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]);

  // Dos escenas comparten un solo requestAnimationFrame, cada una con su tiempo.
  const otra: number[] = [];
  const pararOtra = reloj.animar((t) => otra.push(t), 3_000);
  assert.equal(v.pendientes(), 1);
  v.correr(200);
  assert.deepEqual(otra, [3_000, 3_100, 3_200]);

  parar();
  const antes = tiempos.length;
  v.correr(300);
  assert.equal(tiempos.length, antes);
  assert.equal(otra.at(-1), 3_500);
  pararOtra();
  pararOtra();
  assert.equal(v.pendientes(), 0); // sin escenas no queda nada corriendo
});

test("se_detiene_con_la_pestana_oculta", () => {
  const v = ventanaFalsa();
  const tiempos: number[] = [];
  const parar = crearReloj(v.ventana).animar((t) => tiempos.push(t));
  v.correr(310);
  v.ocultar(true, 60_000);
  assert.equal(v.pendientes(), 0);
  const antes = [...tiempos];
  v.correr(1000);
  assert.deepEqual(tiempos, antes);

  v.ocultar(false);
  v.correr(210);
  assert.deepEqual(tiempos.slice(antes.length), [400, 500]); // sigue donde iba, sin saltarse el minuto oculto
  parar();
});

test("con_movimiento_reducido_no_hay_animacion_automatica", () => {
  assert.equal(modoDeEscena(true, true), "fija");
  assert.equal(modoDeEscena(true, false), "fija");
  assert.equal(modoDeEscena(false, true), "animada");
  assert.equal(modoDeEscena(false, false), "pausada"); // fuera de pantalla
});
