import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAviso, type Estado } from "../aviso/logica.js";
import { avisoParaFoto, conLoteNuevo, recargarLote } from "./diario.js";
import type { Evento, Lote } from "./logica.js";

const paso = (id: string, titulo: string, reservado = false) => ({ id, titulo, cita: null, duracionDicha: null, reservado });
const evento = (id: number, pasoId: string, tipo: Evento["tipo"], anulado = false): Evento => ({
  id, pasoId, tipo, anulaId: null, ocurrioEn: `2026-12-${10 + id}T12:00:00.000Z`, anulado,
});

function lote(cambios: { numero: number; estado?: Lote["punto"]["estado"]; historial?: Evento[]; id?: number }): Lote {
  const pasos = [paso("amasar", "Amasar"), paso("secar", "Secar"), paso("esmaltar", "Esmaltar", true)];
  const actual = pasos[cambios.numero - 1] ?? null;
  return {
    id: cambios.id ?? 7,
    estado: "abierto",
    taller: { nombre: "Taller Barro Vivo", oficio: "barro", localidad: "Ejemplo", ficticio: true },
    pasos,
    punto: { estado: cambios.estado ?? "en-curso", numero: cambios.numero, total: 3, pasoId: actual?.id ?? null, titulo: actual?.titulo ?? null, desde: null },
    historial: cambios.historial ?? [],
    lugares: { total: 40, guardados: 8, paraApartar: 32, apartados: 2, disponibles: 30 },
    ocupados: [],
  };
}

test("solo_un_paso_con_aviso_ofrece_subir_foto", () => {
  assert.equal(avisoParaFoto(lote({ numero: 0, estado: "por-empezar" })), null);
  assert.equal(avisoParaFoto(lote({ numero: 2, historial: [evento(1, "amasar", "empezo")] })), null);
  assert.deepEqual(avisoParaFoto(lote({ numero: 2, historial: [evento(1, "amasar", "termino"), evento(2, "secar", "empezo")] })), {
    eventoId: 2, pasoId: "secar", titulo: "Secar", reservado: false,
  });
});

test("la_foto_va_al_ultimo_aviso_vigente_del_paso_actual", () => {
  const historial = [evento(1, "secar", "empezo"), evento(2, "secar", "termino", true)];
  assert.equal(avisoParaFoto(lote({ numero: 2, historial }))?.eventoId, 1);
});

test("la_maestra_ve_el_paso_reservado_marcado_como_tal", () => {
  const aviso = avisoParaFoto(lote({ numero: 3, historial: [evento(4, "esmaltar", "empezo")] }));
  assert.equal(aviso?.reservado, true);
  assert.equal(aviso?.titulo, "Esmaltar");
});

/** Un taller de mentira: guarda el aviso confirmado y devuelve el lote ya avanzado. */
function tallerDeMentira() {
  let actual = lote({ numero: 1, estado: "en-pausa" });
  return {
    cargar: async () => actual,
    pedir: async (url: string, init?: RequestInit) => {
      if (url.endsWith("/interpretar"))
        return Response.json({ propuesta: { pasoId: "secar", titulo: "Secar", tipo: "empezo" }, pregunta: "¿Empezó?", grabada: true });
      if (url.endsWith("/eventos") && init?.method === "POST") {
        actual = lote({ numero: 2, historial: [evento(1, "secar", "empezo")] });
        return Response.json({ ok: true }, { status: 201 });
      }
      return Response.json(actual);
    },
  };
}

test("al_confirmar_el_aviso_se_recarga_el_lote", async () => {
  const taller = tallerDeMentira();
  const otro = lote({ id: 8, numero: 0, estado: "por-empezar" });
  let lotes = [await taller.cargar(), otro];
  let recarga: Promise<void> | null = null;
  const estados: Estado["fase"][] = [];
  const aviso = crearAviso({
    loteId: 7,
    claveMaestro: "clave-de-prueba",
    pedir: taller.pedir,
    nuevaLlave: () => "llave",
    alCambiar: (e) => estados.push(e.fase),
    alConfirmar: () => {
      recarga = recargarLote(7, {
        cargar: taller.cargar,
        alTener: (nuevo) => (lotes = conLoteNuevo(lotes, nuevo)),
        alFallar: () => assert.fail("no debía fallar"),
      });
    },
  });

  await aviso.enviarTexto("ya puse a secar las jarras");
  assert.equal(recarga, null, "entender el aviso no recarga nada");
  await aviso.confirmar();
  await recarga;

  assert.equal(estados.at(-1), "avisado");
  assert.equal(lotes[0].punto.numero, 2);
  assert.equal(lotes[1], otro);
});

test("si_el_lote_no_llega_se_avisa_y_no_se_cambia_nada", async () => {
  let fallas = 0;
  await recargarLote<Lote>(7, {
    cargar: async () => {
      throw new Error("sin red");
    },
    alTener: () => assert.fail("no hay lote que poner"),
    alFallar: () => fallas++,
  });
  assert.equal(fallas, 1);
});
