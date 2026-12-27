import assert from "node:assert/strict";
import { test } from "node:test";
import { apartar, compartirEnCurso, decidirCargaGuardada, leerEspacioGuardado, pasosParaMostrar, rutaMiPieza, textoBoton, validarApodo } from "./logica.js";

type Llamada = { ruta: string; metodo: string; cuerpo: unknown; cabeceras: Record<string, string> };

/** Un fetch falso: guarda cada llamada y responde lo que se le diga. */
function falso(respuesta: { status: number; cuerpo: unknown }) {
  const llamadas: Llamada[] = [];
  const pedir = async (ruta: string, opciones: { metodo: string; cuerpo: unknown; cabeceras: Record<string, string> }) => {
    llamadas.push({ ruta, metodo: opciones.metodo, cuerpo: opciones.cuerpo, cabeceras: opciones.cabeceras });
    return respuesta;
  };
  return { pedir, llamadas };
}

test("apartar_pide_un_apodo_y_lleva_a_mi_pieza", async () => {
  assert.notEqual(validarApodo(""), null, "un apodo vacío debe rechazarse");
  assert.equal(validarApodo("Lupe"), null, "un apodo corto debe aceptarse");
  assert.notEqual(validarApodo("lupe@correo.mx"), null, "un correo no es un apodo");
  assert.notEqual(validarApodo("442 123 4567"), null, "un teléfono no es un apodo");

  const f = falso({ status: 201, cuerpo: { apartado: { id: 9, apodo: "Lupe", estado: "apartado" }, clave: "a".repeat(32) } });
  const r = await apartar({ loteId: 7, apodo: "Lupe", llave: "llave-de-prueba-0001", pedir: f.pedir });

  assert.equal(f.llamadas.length, 1, "un toque manda una sola petición");
  assert.equal(f.llamadas[0].ruta, "/api/apartados");
  assert.equal(f.llamadas[0].metodo, "POST");
  assert.deepEqual(f.llamadas[0].cuerpo, { loteId: 7, apodo: "Lupe" });
  assert.equal(f.llamadas[0].cabeceras["Idempotency-Key"], "llave-de-prueba-0001");
  assert.deepEqual(r, { ok: true, destino: `/mi-pieza/${"a".repeat(32)}` });
  assert.equal(rutaMiPieza("abc123"), "/mi-pieza/abc123");
});

test("sin_lugares_libres_el_boton_dice_avisame", () => {
  assert.equal(textoBoton({ disponibles: 0 }, true), "Avísame");
  assert.equal(textoBoton({ disponibles: 3 }, true), "Apartar");
  assert.equal(textoBoton({ disponibles: 3 }, false), "Avísame");
});

test("muestra_los_pasos_con_la_frase_de_la_maestra", () => {
  const pasos = pasosParaMostrar([
    { id: "amasar", titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire", reservado: false },
    { id: "reservado-2", titulo: null, cita: null, reservado: true },
  ]);
  assert.deepEqual(pasos[0], { numero: 1, titulo: "Amasar el barro", cita: "Primero amaso el barro para sacarle el aire" });
  assert.deepEqual(pasos[1], { numero: 2, titulo: "Un paso que el taller prefiere guardar", cita: null });
});

test("recupera_el_espacio_guardado_o_pide_uno_nuevo", () => {
  assert.equal(leerEspacioGuardado(null), null, "sin nada guardado hay que crear un espacio");
  assert.equal(leerEspacioGuardado("no es json"), null, "un valor roto no se usa");
  assert.equal(leerEspacioGuardado(JSON.stringify({ piezaId: 0, loteId: 3 })), null, "un id que no es positivo no vale");
  assert.deepEqual(leerEspacioGuardado(JSON.stringify({ piezaId: 4, loteId: 8 })), { piezaId: 4, loteId: 8 });
});

test("el_reintento_conserva_la_llave_salvo_en_rechazo_o_exito", async () => {
  // Un 502 o una respuesta ilegible pueden haber guardado ya el lugar: se reintenta con la misma llave.
  for (const respuesta of [{ status: 502, cuerpo: null }, { status: 201, cuerpo: null }]) {
    const f = falso(respuesta);
    const r = await apartar({ loteId: 7, apodo: "Lupe", llave: "llave-de-prueba-0002", pedir: f.pedir });
    assert.equal(r.ok, false);
    assert.equal(r.ok === false && r.reintentable, true, `con ${respuesta.status} la llave se conserva`);
  }
  // Un 4xx es un rechazo definitivo: la llave se descarta.
  const cuatro = falso({ status: 409, cuerpo: { error: { codigo: "llave-repetida", mensaje: "Ese intento ya se usó." } } });
  const d = await apartar({ loteId: 7, apodo: "Lupe", llave: "llave-de-prueba-0003", pedir: cuatro.pedir });
  assert.equal(d.ok === false && d.reintentable, false, "un 4xx no se reintenta con la misma llave");
  // Una caída de red sigue siendo excepción: quien llama conserva la llave.
  const caida = async () => {
    throw new TypeError("fetch failed");
  };
  await assert.rejects(apartar({ loteId: 7, apodo: "Lupe", llave: "llave-de-prueba-0004", pedir: caida }));
});

test("un_rechazo_del_servidor_muestra_su_mensaje", async () => {
  const f = falso({ status: 409, cuerpo: { error: { codigo: "lote-cerrado", mensaje: "Este lote ya no recibe apartados. Pide que te avisen del siguiente." } } });
  const r = await apartar({ loteId: 7, apodo: "Lupe", llave: "llave-de-prueba-0005", pedir: f.pedir });
  assert.deepEqual(r, { ok: false, mensaje: "Este lote ya no recibe apartados. Pide que te avisen del siguiente.", reintentable: false });
});

test("en_fila_no_se_presenta_como_lugar_apartado", async () => {
  const f = falso({ status: 201, cuerpo: { apartado: { id: 10, estado: "en-fila", turno: 1 }, clave: "b".repeat(32) } });
  const r = await apartar({ loteId: 7, apodo: "Lupe", llave: "llave-de-prueba-0006", pedir: f.pedir });
  assert.equal(r.ok === true && r.enFila, true, "una respuesta en-fila se marca como fila");
});

test("la_copia_guardada_solo_se_reemplaza_con_un_404", () => {
  assert.equal(decidirCargaGuardada(200), "usar");
  assert.equal(decidirCargaGuardada(404), "crear");
  assert.equal(decidirCargaGuardada(500), "error", "un 5xx no crea otra copia");
  assert.equal(decidirCargaGuardada("red"), "error", "una caída de red no crea otra copia");
});

test("dos_montajes_a_la_vez_crean_una_sola_copia", async () => {
  let veces = 0;
  const cargar = compartirEnCurso(async () => ++veces);
  assert.deepEqual(await Promise.all([cargar(), cargar()]), [1, 1], "las dos cargas comparten la misma copia");
  assert.equal(await cargar(), 2, "al terminar, la siguiente carga vuelve a leer");
});

test("una_carga_fallida_se_puede_reintentar", async () => {
  let veces = 0;
  const cargar = compartirEnCurso(async () => {
    if (++veces === 1) throw new Error("red");
    return veces;
  });
  await assert.rejects(cargar());
  assert.equal(await cargar(), 2, "Reintentar pide de nuevo");
});
