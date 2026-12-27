import assert from "node:assert/strict";
import { test } from "node:test";
import { VENCIDO, type Cola, type Encargo } from "./cola.js";
import { crearTrabajador } from "./trabajador.js";

type Fila = Encargo & { id: number; estado: string; intentos: number; hasta: number; error: string | null };

/** En memoria, con el mismo contrato que la de MySQL y un reloj que mueve la prueba. */
function colaFake() {
  const filas: Fila[] = [];
  const reloj = { ahora: 0 };
  const mia = (t: { id: number; intentos: number }) =>
    filas.find((f) => f.id === t.id && f.estado === "tomado" && f.intentos === t.intentos);
  const cola: Cola = {
    async encolar(e) {
      if (filas.some((f) => f.llaveUnica === e.llaveUnica)) return false;
      filas.push({ ...e, id: filas.length + 1, estado: "pendiente", intentos: 0, hasta: 0, error: null });
      return true;
    },
    async tomar({ tipos, maximo, venceMs, maximoIntentos }) {
      const vencio = (f: Fila) => f.estado === "tomado" && f.hasta <= reloj.ahora;
      if (filas.filter((f) => f.estado === "tomado" && !vencio(f)).length >= maximo) return null;
      for (const f of filas) if (vencio(f) && f.intentos >= maximoIntentos) Object.assign(f, { estado: "fallido", error: VENCIDO });
      const f = filas.find((f) => tipos.includes(f.tipo) && (f.estado === "pendiente" || vencio(f)));
      if (!f) return null;
      Object.assign(f, { estado: "tomado", intentos: f.intentos + 1, hasta: reloj.ahora + venceMs });
      return { id: f.id, tipo: f.tipo, entrada: f.entrada, intentos: f.intentos };
    },
    async terminar(t) {
      const f = mia(t);
      if (f) Object.assign(f, { estado: "hecho", error: null });
    },
    async fallar(t, error, reintentar) {
      const f = mia(t);
      if (f) Object.assign(f, { estado: reintentar ? "pendiente" : "fallido", error });
    },
  };
  return { cola, filas, reloj };
}
const dibujo = (n: number): Encargo => ({ tipo: "dibujar", entrada: { n }, llaveUnica: `dibujar:${n}` });
const unRato = () => new Promise((r) => setTimeout(r, 5));

test("la_misma_llave_no_encola_dos_veces", async () => {
  const { cola, filas } = colaFake();
  const hechos: number[] = [];
  const trabajador = crearTrabajador({ cola, manejadores: { dibujar: async ({ n }: { n: number }) => void hechos.push(n) } });
  assert.equal(await cola.encolar(dibujo(1)), true);
  assert.equal(await cola.encolar(dibujo(1)), false);
  await trabajador.avanzar();
  // Tampoco si el primero ya se hizo.
  assert.equal(await cola.encolar(dibujo(1)), false);
  await trabajador.avanzar();
  assert.deepEqual(hechos, [1]);
  assert.deepEqual(filas.map((f) => [f.estado, f.intentos]), [["hecho", 1]]);
});

test("dos_trabajadores_no_toman_el_mismo_trabajo", async () => {
  const { cola } = colaFake();
  for (let n = 1; n <= 6; n++) await cola.encolar(dibujo(n));
  const hechos: string[] = [];
  const trabajador = (nombre: string) =>
    crearTrabajador({ cola, manejadores: { dibujar: async ({ n }: { n: number }) => { await unRato(); hechos.push(`${nombre}${n}`); } } });
  await Promise.all([trabajador("a").avanzar(), trabajador("b").avanzar()]);
  // Aquí se prueba el trabajador; que MySQL no entregue el mismo a dos se prueba en cola.int.ts.
  assert.deepEqual(hechos.map((h) => Number(h.slice(1))).sort(), [1, 2, 3, 4, 5, 6]);
});

test("un_trabajo_vencido_se_vuelve_a_tomar", async () => {
  const { cola, filas, reloj } = colaFake();
  await cola.encolar(dibujo(1));
  // El proceso se reinició a la mitad: alguien lo tomó y nunca lo cerró.
  const perdido = await cola.tomar({ tipos: ["dibujar"], maximo: 2, venceMs: 1000, maximoIntentos: 3 });
  const hechos: number[] = [];
  const trabajador = crearTrabajador({ cola, venceMs: 1000, manejadores: { dibujar: async ({ n }: { n: number }) => void hechos.push(n) } });
  reloj.ahora = 999;
  await trabajador.avanzar();
  assert.deepEqual(hechos, []);
  reloj.ahora = 1000;
  await trabajador.avanzar();
  assert.deepEqual(hechos, [1]);
  assert.equal(filas[0].intentos, 2);
  // Si el primero aparece tarde, no cambia lo que ya quedó hecho.
  await cola.fallar(perdido!, "llegué tarde", true);
  assert.equal(filas[0].estado, "hecho");
});

test("no_corren_mas_de_2_a_la_vez", async () => {
  const { cola, filas } = colaFake();
  for (let n = 1; n <= 7; n++) await cola.encolar(dibujo(n));
  let ahora = 0, maximo = 0;
  const dibujar = async () => {
    maximo = Math.max(maximo, ++ahora);
    await unRato();
    ahora--;
  };
  const trabajador = crearTrabajador({ cola, manejadores: { dibujar } });
  // Varias pantallas consultan al mismo tiempo, y otra parte de la app tiene su propio trabajador.
  const otro = crearTrabajador({ cola, manejadores: { dibujar } });
  await Promise.all([trabajador.avanzar(), trabajador.avanzar(), otro.avanzar()]);
  assert.equal(maximo, 2);
  assert.ok(filas.every((f) => f.estado === "hecho"));
});

test("al_fallar_guarda_el_error_y_los_intentos", async () => {
  const { cola, filas } = colaFake();
  await cola.encolar(dibujo(1));
  await cola.encolar({ tipo: "de-otra-version", entrada: {}, llaveUnica: "x" });
  let veces = 0;
  const trabajador = crearTrabajador({ cola, manejadores: { dibujar: async () => { throw new Error(`falla ${++veces}`); } } });
  await trabajador.avanzar();
  assert.deepEqual([filas[0].estado, filas[0].intentos, filas[0].error], ["fallido", 3, "falla 3"]);
  // Lo que nadie aquí sabe hacer se queda en la fila, sin gastar intentos.
  assert.deepEqual([filas[1].estado, filas[1].intentos], ["pendiente", 0]);
});

test("iniciar_avanza_solo_y_sobrevive_a_una_falla_de_la_base", async (t) => {
  const { cola, filas } = colaFake();
  const avisos = t.mock.method(console, "error", () => undefined);
  await cola.encolar(dibujo(1));
  let caida = true;
  const inestable: Cola = { ...cola, tomar: async (o) => { if (caida) throw new Error("sin conexión"); return cola.tomar(o); } };
  const detener = crearTrabajador({ cola: inestable, manejadores: { dibujar: async () => undefined } }).iniciar(2);
  await unRato();
  assert.ok(avisos.mock.callCount() > 0);
  caida = false;
  for (let i = 0; i < 100 && filas[0].estado !== "hecho"; i++) await unRato();
  detener();
  assert.equal(filas[0].estado, "hecho");
});

test("un_trabajo_largo_no_detiene_a_los_que_llegan_despues", async () => {
  const { cola, filas } = colaFake();
  let soltar = () => {};
  const largo = new Promise<void>((r) => (soltar = r));
  const detener = crearTrabajador({ cola, manejadores: { dibujar: ({ n }: { n: number }) => (n === 1 ? largo : unRato()) } }).iniciar(2);
  await cola.encolar(dibujo(1));
  for (let i = 0; i < 100 && filas[0].estado !== "tomado"; i++) await unRato();
  await unRato();
  await cola.encolar(dibujo(2));
  for (let i = 0; i < 100 && filas[1].estado !== "hecho"; i++) await unRato();
  const estados = filas.map((f) => f.estado);
  detener();
  soltar();
  assert.deepEqual(estados, ["tomado", "hecho"]);
});
