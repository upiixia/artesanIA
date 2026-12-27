import assert from "node:assert/strict";
import { test } from "node:test";
import { apartar, leerEspacioGuardado, pasosParaMostrar, rutaMiPieza, textoBoton, validarApodo } from "./logica.js";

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

test("si_no_se_sabe_si_quedo_apartado_el_reintento_usa_la_misma_llave", async () => {
  const intentar = async (respuesta: { status: number; cuerpo: unknown }) =>
    apartar({ loteId: 7, apodo: "Lupe", llave: "llave-de-prueba-0001", pedir: falso(respuesta).pedir });
  // El servidor pudo guardar el lugar y perderse la respuesta: repetir con otra llave apartaría dos.
  for (const respuesta of [{ status: 502, cuerpo: null }, { status: 201, cuerpo: null }]) {
    const r = await intentar(respuesta);
    assert.ok(!r.ok && r.mismaLlave, `con ${respuesta.status} se conserva la llave`);
  }
  // Un rechazo claro no guardó nada: el siguiente toque es otro intento.
  const r = await intentar({ status: 409, cuerpo: { error: { codigo: "lote_lleno", mensaje: "Ya no hay lugares." } } });
  assert.deepEqual(r, { ok: false, mensaje: "Ya no hay lugares.", mismaLlave: false });
});
