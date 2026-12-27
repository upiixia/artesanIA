import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BIBLIOTECA } from "../../../biblioteca/indice.js";
import { citaExiste } from "../../../shared/reglas/reglas.js";
import { crearMotorGrabado } from "../ia/fakes.js";
import { crearIa } from "../ia/proveedor.js";
import type { Motor, Uso } from "../ia/interfaces.js";
import { componentesPara } from "./escenas.js";
import { crearAlmacenMemoria } from "./almacen-memoria.js";
import { agregarPaso, aprobarProceso, crearProceso, editarPaso, generarProceso, leerProceso, type Dependencias } from "./servicio.js";

const demo = (nombre: string) => readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8");
const relato = demo("relato-jarra.txt").trim();
const respuestaGrabada = (uso: Uso) => JSON.parse(demo(`respuestas/${uso}.json`)).salida;

const biblioteca = { aprobados: async () => BIBLIOTECA };
const conIaGrabada = (): Dependencias => ({ almacen: crearAlmacenMemoria(), biblioteca, grabada: false, ia: crearIa({ motor: crearMotorGrabado() }) });

/** Un motor de prueba: contesta solo los usos dados; el resto falla como si la IA no respondiera. */
const motorCon = (salidas: Partial<Record<Uso, unknown>>): Motor => ({
  grabado: false,
  modelo: () => "modelo-de-prueba",
  llamar: async (uso) => {
    if (!(uso in salidas)) throw new Error(`sin respuesta para ${uso}`);
    return { salida: salidas[uso], tokens: 1 };
  },
});

const escena = (faltantes: unknown[], capas: unknown[]) => ({
  version: 1,
  fondo: "taller-interior",
  capas,
  pieza: { aspecto: "sin-color", x: 80, y: 26, copias: 1 },
  luz: "interior",
  faltantes,
});

test("un_relato_produce_sus_pasos_con_la_frase_exacta", async () => {
  const deps = conIaGrabada();
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  const proceso = await leerProceso(deps, creado.id);

  assert.equal(proceso?.estado, "borrador");
  const extraidos = respuestaGrabada("extraer-pasos").pasos;
  assert.equal(proceso!.pasos.length, extraidos.length);
  assert.deepEqual(proceso!.pasos.map((p) => p.cita), extraidos.map((p: { cita: string }) => p.cita));
  assert.deepEqual(proceso!.pasos.map((p) => p.titulo), extraidos.map((p: { titulo: string }) => p.titulo));
  for (const paso of proceso!.pasos) assert.ok(citaExiste(paso.cita, relato), paso.cita);
});

test("un_paso_con_una_frase_que_no_esta_en_el_relato_no_se_guarda", async () => {
  const deps: Dependencias = {
    almacen: crearAlmacenMemoria(),
    biblioteca,
    grabada: false, ia: crearIa({
      motor: motorCon({
        "extraer-pasos": {
          pasos: [
            { titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire", duracionDicha: null },
            { titulo: "Hornear", cita: "Lo horneo a mil grados en el patio", duracionDicha: null },
          ],
        },
      }),
    }),
  };
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  const proceso = await leerProceso(deps, creado.id);

  assert.deepEqual(proceso?.pasos.map((p) => p.titulo), ["Amasar el barro"]);
});

test("una_escena_con_un_faltante_se_guarda_con_su_sustituto", async () => {
  const deps: Dependencias = {
    almacen: crearAlmacenMemoria(),
    biblioteca,
    grabada: false, ia: crearIa({
      motor: motorCon({
        "extraer-pasos": {
          pasos: [
            { titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire", duracionDicha: null },
            { titulo: "Pintar de azul", cita: "la pinto de azul con pincel", duracionDicha: null },
          ],
        },
        "dirigir-escenas": {
          escenas: [
            { pasoId: "amasar-el-barro", escena: escena([], [{ componente: "mesa", x: 68, y: 66, movimiento: { tipo: "fijo" } }]) },
            {
              pasoId: "pintar-de-azul",
              escena: escena(
                [{ slug: "pincel-de-hule", tipo: "herramienta", descripcion: "Pincel de hule para esmaltar", sustituto: "pincel" }],
                [{ componente: "pincel", x: 60, y: 50, movimiento: { tipo: "fijo" } }],
              ),
            },
          ],
        },
      }),
    }),
  };
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  const proceso = await leerProceso(deps, creado.id);

  assert.equal(proceso?.pasos.length, 2);
  const pintar = proceso!.pasos[1].escena;
  assert.equal(pintar.faltantes.length, 1);
  assert.equal(pintar.faltantes[0].sustituto, "pincel");
  assert.ok(pintar.capas.some((c) => c.componente === "pincel"), "la escena muestra el sustituto");
});

test("con_la_ia_apagada_se_agregan_pasos_a_mano", async () => {
  const deps: Dependencias = { almacen: crearAlmacenMemoria(), biblioteca, grabada: false, ia: null };
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  assert.equal((await leerProceso(deps, creado.id))?.pasos.length, 0);

  await agregarPaso(deps, creado.id, { titulo: "Secar a la sombra", cita: "La dejo secar a la sombra como dos semanas" });
  await agregarPaso(deps, creado.id, { titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire" });
  let proceso = await leerProceso(deps, creado.id);
  assert.deepEqual(proceso?.pasos.map((p) => p.titulo), ["Secar a la sombra", "Amasar el barro"]);
  assert.equal(proceso!.pasos[0].escena.faltantes.length, 0, "escena por defecto, sin faltantes inventados");

  await editarPaso(deps, creado.id, "amasar-el-barro", { orden: 0 });
  proceso = await leerProceso(deps, creado.id);
  assert.deepEqual(proceso?.pasos.map((p) => p.orden), [0, 1]);
  assert.deepEqual(proceso?.pasos.map((p) => p.titulo), ["Amasar el barro", "Secar a la sombra"]);

  await assert.rejects(
    agregarPaso(deps, creado.id, { titulo: "Hornear", cita: "Lo horneo a mil grados" }),
    { codigo: "cita-no-esta-en-el-relato" },
  );
});

test("un_proceso_aprobado_no_se_edita", async () => {
  const deps = conIaGrabada();
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  const antes = await leerProceso(deps, creado.id);
  await aprobarProceso(deps, creado.id);
  assert.equal((await leerProceso(deps, creado.id))?.estado, "aprobado");

  await assert.rejects(editarPaso(deps, creado.id, antes!.pasos[0].id, { titulo: "Otro titulo" }), { codigo: "proceso-aprobado" });
  await assert.rejects(agregarPaso(deps, creado.id, { titulo: "Extra", cita: "Primero amaso el barro" }), { codigo: "proceso-aprobado" });
});

test("un_paso_descartado_deja_una_pregunta_pendiente", async () => {
  const deps: Dependencias = {
    almacen: crearAlmacenMemoria(),
    biblioteca,
    grabada: false, ia: crearIa({
      motor: motorCon({
        "extraer-pasos": { pasos: [{ titulo: "Hornear", cita: "Lo horneo a mil grados en el patio", duracionDicha: null }] },
      }),
    }),
  };
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  const preguntas = await deps.almacen.preguntas(creado.id);

  assert.equal(preguntas.length, 1);
  assert.equal(preguntas[0].estado, "pendiente");
  assert.match(preguntas[0].texto, /"Hornear"/);
});

test("una_escena_sin_su_sustituto_en_capas_no_se_guarda", async () => {
  const deps: Dependencias = {
    almacen: crearAlmacenMemoria(),
    biblioteca,
    grabada: false, ia: crearIa({
      motor: motorCon({
        "extraer-pasos": { pasos: [{ titulo: "Pintar de azul", cita: "la pinto de azul con pincel", duracionDicha: null }, { titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire", duracionDicha: null }] },
        "dirigir-escenas": {
          escenas: [
            {
              pasoId: "pintar-de-azul",
              escena: escena([{ slug: "pincel-de-hule", tipo: "herramienta", descripcion: "Pincel de hule para esmaltar", sustituto: "pincel" }], []),
            },
            { pasoId: "amasar-el-barro", escena: escena([], [{ componente: "mesa", x: 68, y: 66, movimiento: { tipo: "fijo" } }]) },
          ],
        },
      }),
    }),
  };
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  const pasos = (await leerProceso(deps, creado.id))!.pasos;

  assert.equal(pasos.length, 2);
  assert.deepEqual(pasos[0].escena.capas, [], "sin el sustituto en capas, se usa la escena por defecto");
  assert.equal(pasos[0].escena.faltantes.length, 0);
  assert.equal(pasos[1].escena.capas.length, 1, "la escena válida del otro paso sí entra");
});

test("una_escena_con_un_componente_inexistente_no_se_guarda", async () => {
  const deps: Dependencias = {
    almacen: crearAlmacenMemoria(),
    biblioteca,
    grabada: false, ia: crearIa({
      motor: motorCon({
        "extraer-pasos": { pasos: [{ titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire", duracionDicha: null }, { titulo: "Pintar de azul", cita: "la pinto de azul con pincel", duracionDicha: null }] },
        "dirigir-escenas": {
          escenas: [
            { pasoId: "amasar-el-barro", escena: escena([], [{ componente: "dragon-de-fuego", x: 10, y: 10, movimiento: { tipo: "fijo" } }]) },
            { pasoId: "pintar-de-azul", escena: escena([], [{ componente: "pincel", x: 60, y: 50, movimiento: { tipo: "fijo" } }]) },
          ],
        },
      }),
    }),
  };
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  const pasos = (await leerProceso(deps, creado.id))!.pasos;

  assert.equal(pasos.length, 2);
  assert.deepEqual(pasos[0].escena.capas, []);
  assert.equal(pasos[1].escena.capas.length, 1);
});

test("el_fondo_siempre_se_ofrece_a_la_ia_y_los_demas_comparten_etiqueta", () => {
  const pasos = [
    { titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire" },
    { titulo: "Pintar de azul", cita: "la pinto de azul con pincel" },
  ];
  const elegidos = componentesPara(pasos, BIBLIOTECA);
  const slugs = elegidos.map((c) => c.slug);

  assert.ok(slugs.includes("taller-interior"), "hay al menos un fondo para la escena");
  assert.ok(slugs.includes("patio"));
  assert.ok(elegidos.length <= 40);
  for (const c of elegidos.filter((c) => c.tipo !== "fondo"))
    assert.ok(c.etiquetas.some((e) => `${pasos[0].titulo} ${pasos[0].cita} ${pasos[1].titulo} ${pasos[1].cita}`.toLowerCase().includes(e.replace(/-/g, " "))), c.slug);
});

test("un_proceso_no_pasa_de_14_pasos", async () => {
  const deps: Dependencias = { almacen: crearAlmacenMemoria(), biblioteca, grabada: false, ia: null };
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  for (let i = 0; i < 14; i++) await agregarPaso(deps, creado.id, { titulo: `Paso ${i + 1}`, cita: "Primero amaso el barro" });

  await assert.rejects(agregarPaso(deps, creado.id, { titulo: "Paso 15", cita: "Primero amaso el barro" }), { codigo: "demasiados-pasos" });
});

test("un_fallo_que_no_es_de_la_ia_no_guarda_un_proceso_vacio", async () => {
  const instante = new Date();
  const deps: Dependencias = {
    almacen: crearAlmacenMemoria(),
    biblioteca: { aprobados: async () => { throw new Error("la base no responde"); } },
    ia: crearIa({ motor: crearMotorGrabado() }),
    grabada: true,
    ahora: () => instante,
  };
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await assert.rejects(generarProceso(deps, creado.id), { message: "la base no responde" });
  const tras = await leerProceso(deps, creado.id);
  assert.equal(tras?.estado, "generando", "el fallo no deja un borrador vacío a escondidas");
  assert.equal(tras?.pasos.length, 0);

  // Pasado el tiempo de vencimiento, el proceso se completa a mano.
  const luego = { ...deps, ahora: () => new Date(instante.getTime() + 3 * 60_000) };
  assert.equal((await leerProceso(luego, creado.id))?.estado, "borrador");
  await agregarPaso(luego, creado.id, { titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire" });
  assert.equal((await leerProceso(luego, creado.id))?.pasos.length, 1);
});

test("un_proceso_que_se_queda_generando_pasa_a_borrador_tras_dos_minutos", async () => {
  const instante = new Date();
  const deps: Dependencias = { almacen: crearAlmacenMemoria(), biblioteca, ia: null, grabada: false, ahora: () => instante };
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  const enDosMinutos = { ...deps, ahora: () => new Date(instante.getTime() + 2 * 60_000 - 1000) };
  assert.equal((await leerProceso(enDosMinutos, creado.id))?.estado, "generando", "antes de los dos minutos sigue generando");
  const despues = { ...deps, ahora: () => new Date(instante.getTime() + 2 * 60_000 + 1000) };
  assert.equal((await leerProceso(despues, creado.id))?.estado, "borrador");
});

test("los_pasos_agregados_a_la_vez_quedan_todos", async () => {
  const deps: Dependencias = { almacen: crearAlmacenMemoria(), biblioteca, ia: null, grabada: false };
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  const frases = ["Primero amaso el barro para sacarle el aire", "Luego levanto la jarra en el torno", "Ya quemada la meto al esmalte blanco"];
  const resultados = await Promise.allSettled(frases.map((cita, i) => agregarPaso(deps, creado.id, { titulo: `Paso ${i + 1}`, cita })));

  assert.deepEqual(resultados.map((r) => r.status), ["fulfilled", "fulfilled", "fulfilled"]);
  assert.equal((await leerProceso(deps, creado.id))?.pasos.length, 3);
});

test("reservar_y_corregir_a_la_vez_no_pierde_ninguno", async () => {
  const deps = conIaGrabada();
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  const primero = (await leerProceso(deps, creado.id))!.pasos[0].id;
  await Promise.all([
    editarPaso(deps, creado.id, primero, { reservado: true }),
    editarPaso(deps, creado.id, primero, { titulo: "Amasar la arcilla" }),
  ]);
  const paso = (await leerProceso(deps, creado.id))!.pasos[0];
  assert.deepEqual([paso.reservado, paso.titulo], [true, "Amasar la arcilla"]);
});

test("reservar_con_aprobar_a_la_vez_no_deja_una_reserva_perdida", async () => {
  const deps = conIaGrabada();
  const creado = await crearProceso(deps, { piezaId: 1, relato });
  await generarProceso(deps, creado.id);
  const primero = (await leerProceso(deps, creado.id))!.pasos[0].id;
  const [reserva, aprobacion] = await Promise.allSettled([
    editarPaso(deps, creado.id, primero, { reservado: true }),
    aprobarProceso(deps, creado.id),
  ]);

  const final = (await leerProceso(deps, creado.id))!;
  assert.equal(final.estado, "aprobado");
  // O la reserva entró antes de aprobar, o se rechazó por estar aprobado. Nunca "aprobado y reserva perdida".
  assert.equal(final.pasos[0].reservado, reserva.status === "fulfilled");
  assert.equal(aprobacion.status, "fulfilled");
});
