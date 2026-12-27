import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { crearApp } from "../app.js";
import { dibujosVigentes, type AlmacenLotes, type ApartadoDeLote, type DatosLote, type Dibujo, type EventoDeLote } from "../db/consultas-lotes.js";
import { rutaLotes, vistaPublica } from "./lotes.js";
import { rutaMiPieza } from "./mi-pieza.js";

const leer = (nombre: string) => JSON.parse(readFileSync(new URL(`../../../demo/${nombre}`, import.meta.url), "utf8"));
const CLAVE_MAESTRA = "m".repeat(32);
const CLAVE_LUPITA = "l".repeat(32);
const AHORA = new Date("2026-12-26T18:00:00Z");

// Fake en memoria con el estado inicial exacto de demo/semilla.json: mismo contrato que el almacén de MySQL.
function almacenFake(cambios: { sinEventos?: boolean; apartados?: number } = {}) {
  const semilla = leer("semilla.json");
  const proceso = leer("proceso-jarra.json");
  const eventos: EventoDeLote[] = cambios.sinEventos ? [] : semilla.eventos.map((e: { paso: string; tipo: EventoDeLote["tipo"]; ocurrio_en: string }, i: number) =>
    ({ id: i + 1, pasoId: e.paso, tipo: e.tipo, ocurrioEn: new Date(e.ocurrio_en), registradoEn: new Date(e.ocurrio_en) }));
  const apartados: ApartadoDeLote[] = cambios.apartados === undefined
    ? semilla.apartados.map((a: { cliente: string; turno: number; estado: ApartadoDeLote["estado"] }, i: number) => ({ id: i + 1, turno: a.turno, apodo: a.cliente, estado: a.estado }))
    : Array.from({ length: cambios.apartados }, (_, i) => ({ id: i + 1, turno: i + 1, apodo: `Persona ${i + 1}`, estado: "apartado" as const }));
  const lote: DatosLote = {
    id: 1, estado: semilla.lote.estado,
    taller: { ...semilla.taller, claveMaestro: CLAVE_MAESTRA },
    pieza: { id: 1, nombre: semilla.pieza.nombre, color: semilla.pieza.color, precio: semilla.pieza.precio,
      alturaCm: semilla.pieza.altura_cm, librePorPieza: semilla.pieza.libre_por_pieza },
    lugares: semilla.lote.lugares, guardadosPuesto: semilla.lote.guardados_puesto, guardadosRotura: semilla.lote.guardados_rotura,
    costo: semilla.lote.costo, pasoLimite: semilla.lote.paso_limite,
    pasos: proceso.pasos, eventos, apartados,
  };
  const llaves = new Map<string, EventoDeLote>();
  const almacen: AlmacenLotes = {
    async lote(id) { return id === 1 ? structuredClone(lote) : null; },
    async registrarEvento(loteId, llave, decidir) {
      if (loteId !== 1) return null;
      const previo = llave ? llaves.get(llave) : undefined;
      if (previo) return { evento: previo, repetido: true };
      const nuevo = decidir(structuredClone(lote));
      const evento: EventoDeLote = { id: eventos.length + 1, ...nuevo, registradoEn: AHORA };
      eventos.push(evento);
      if (llave) llaves.set(llave, evento);
      return { evento, repetido: false };
    },
    async miPieza(clave) {
      if (clave !== CLAVE_LUPITA) return null;
      return { apodo: "Lupita", apartados: [{ id: 1, loteId: 1, turno: 1, estado: "apartado" }], avisos: [] };
    },
  };
  return { almacen, eventos };
}

async function conServidor(almacen: AlmacenLotes, usar: (pedir: (ruta: string, opciones?: RequestInit) => Promise<Response>) => Promise<void>) {
  const app = crearApp({ almacen: null, dirWeb: null, rutas: [rutaLotes({ almacen, ahora: () => AHORA }), rutaMiPieza({ almacen })] });
  const servidor = app.listen(0);
  const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  try {
    await usar((ruta, opciones) => fetch(base + ruta, opciones));
  } finally {
    servidor.close();
  }
}

const comoMaestra = (cuerpo: unknown, llave?: string): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json", "x-clave-maestro": CLAVE_MAESTRA, ...(llave ? { "idempotency-key": llave } : {}) },
  body: JSON.stringify(cuerpo),
});

test("confirmar_un_paso_cambia_mi_pieza", async () => {
  const { almacen } = almacenFake();
  await conServidor(almacen, async (pedir) => {
    const antes = await (await pedir(`/api/mi-pieza/${CLAVE_LUPITA}`)).json();
    assert.equal(antes.apodo, "Lupita");
    assert.equal(antes.piezas.length, 1);
    const punto = antes.piezas[0].lote.punto;
    assert.deepEqual([punto.estado, punto.numero, punto.total, punto.pasoId, punto.titulo], ["en-curso", 3, 7, "secar", "Secando a la sombra"]);
    assert.equal(punto.desde, "2026-12-12T16:00:00.000Z");
    assert.equal(punto.confirmo, "el taller");

    // La maestra dice "ya metí las jarras al horno" y confirma: empieza el paso siguiente.
    const r = await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo" }));
    assert.equal(r.status, 201);
    assert.equal((await r.json()).evento.pasoId, "primera-quema");

    const despues = await (await pedir(`/api/mi-pieza/${CLAVE_LUPITA}`)).json();
    const nuevo = despues.piezas[0].lote.punto;
    assert.deepEqual([nuevo.estado, nuevo.numero, nuevo.pasoId, nuevo.titulo], ["en-curso", 4, "primera-quema", "Primera quema"]);
    assert.equal(nuevo.desde, AHORA.toISOString());

    // Solo el taller avanza un paso, y solo al que sigue.
    assert.equal((await pedir("/api/lotes/1/eventos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tipo: "empezo" }) })).status, 401);
    assert.equal((await pedir("/api/lotes/1/eventos", { ...comoMaestra({ tipo: "empezo" }), headers: { "content-type": "application/json", "x-clave-maestro": "x".repeat(32) } })).status, 403);
    const salto = await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo", pasoId: "segunda-quema" }));
    assert.equal(salto.status, 409);
    assert.equal((await salto.json()).error.codigo, "paso-fuera-de-orden");
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "volar" }))).status, 400);
    assert.equal((await pedir("/api/lotes/99/eventos", comoMaestra({ tipo: "empezo" }))).status, 404);
    assert.equal((await pedir(`/api/mi-pieza/${"z".repeat(32)}`)).status, 404);
  });
});

test("sin_avisos_la_pieza_no_avanza_y_dice_la_ultima_noticia", async () => {
  await conServidor(almacenFake().almacen, async (pedir) => {
    // Pasan catorce días desde el último aviso: el servidor no mueve nada por su cuenta.
    const uno = await pedir("/api/lotes/1");
    const lote = await uno.json();
    assert.equal(lote.punto.pasoId, "secar");
    assert.equal(lote.ultimaNoticia, "2026-12-12T16:00:00.000Z");
    assert.equal(lote.pasos[2].duracionDicha, "como dos semanas"); // "suele tardar", nunca una fecha de entrega
    assert.equal(JSON.stringify(lote).includes("entrega"), false);

    // La misma consulta devuelve lo mismo, y con ETag el navegador recibe 304 sin cuerpo.
    const etag = uno.headers.get("etag");
    assert.ok(etag);
    const dos = await pedir("/api/lotes/1", { headers: { "if-none-match": etag } });
    assert.equal(dos.status, 304);
    assert.equal(await dos.text(), "");
  });
  await conServidor(almacenFake({ sinEventos: true }).almacen, async (pedir) => {
    const lote = await (await pedir("/api/lotes/1")).json();
    assert.deepEqual([lote.punto.estado, lote.punto.numero, lote.punto.pasoId, lote.punto.desde], ["por-empezar", 0, null, null]);
    assert.equal(lote.ultimaNoticia, null);
    assert.equal((await pedir("/api/lotes/abc")).status, 400);
    assert.equal((await pedir("/api/lotes/99")).status, 404);
  });
});

test("anular_regresa_al_paso_anterior_y_conserva_el_historial", async () => {
  const { almacen, eventos } = almacenFake();
  await conServidor(almacen, async (pedir) => {
    const avance = await (await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo" }))).json();
    assert.equal((await (await pedir("/api/lotes/1")).json()).punto.pasoId, "primera-quema");

    const r = await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "anulado" }));
    assert.equal(r.status, 201);
    const anulacion = (await r.json()).evento;
    assert.deepEqual([anulacion.tipo, anulacion.anulaId, anulacion.pasoId], ["anulado", avance.evento.id, "primera-quema"]);

    const lote = await (await pedir("/api/lotes/1")).json();
    assert.deepEqual([lote.punto.pasoId, lote.punto.numero, lote.punto.desde], ["secar", 3, "2026-12-12T16:00:00.000Z"]);
    // Nada se borra: los 5 eventos de la semilla, el avance y su anulación.
    assert.equal(eventos.length, 7);
    assert.equal(lote.historial.length, 7);
    assert.equal(lote.historial.find((e: { id: number }) => e.id === avance.evento.id).anulado, true);

    // Un evento ya anulado no se anula dos veces, ni uno que no existe.
    const otra = await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "anulado", anulaId: avance.evento.id }));
    assert.equal(otra.status, 409);
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "anulado", anulaId: 999 }))).status, 409);

    // Terminar el paso en curso lo deja en pausa; la última quema terminada deja la pieza lista.
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "termino" }))).status, 201);
    assert.equal((await (await pedir("/api/lotes/1")).json()).punto.estado, "en-pausa");
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "termino" }))).status, 409);
  });
});

test("el_lote_publico_no_trae_costo_ni_libre_por_pieza", async () => {
  for (const [apartados, sePaga, libre] of [[5, false, -200], [6, true, 0], [14, true, 1600]] as const) {
    await conServidor(almacenFake({ apartados }).almacen, async (pedir) => {
      for (const ruta of ["/api/lotes/1", `/api/mi-pieza/${CLAVE_LUPITA}`]) {
        const texto = await (await pedir(ruta)).text();
        for (const privado of ["costo", "libre", "1200", "claveMaestro", CLAVE_MAESTRA, "cuentas"])
          assert.equal(texto.includes(privado), false, `${ruta} deja ver "${privado}"`);
      }
      const publico = await (await pedir("/api/lotes/1")).json();
      assert.deepEqual(publico.lugares, { total: 40, guardados: 8, paraApartar: 32, apartados, disponibles: 32 - apartados });
      assert.equal(publico.ocupados.length, apartados);
      assert.deepEqual(Object.keys(publico.ocupados[0]).sort(), ["apodo", "turno"]);

      // Con la clave de maestro, y solo con ella, llegan las cuentas.
      const privado = await (await pedir("/api/lotes/1", { headers: { "x-clave-maestro": CLAVE_MAESTRA } })).json();
      assert.deepEqual(privado.cuentas, { costo: 1200, librePorPieza: 200, apartadas: apartados, sePaga, libre });
      assert.equal((await pedir("/api/lotes/1", { headers: { "x-clave-maestro": "x".repeat(32) } })).status, 403);
    });
  }
});

test("la_misma_llave_de_idempotencia_no_crea_dos_eventos", async () => {
  const { almacen, eventos } = almacenFake();
  await conServidor(almacen, async (pedir) => {
    const uno = await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo" }, "toque-1"));
    const dos = await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo" }, "toque-1"));
    assert.equal(uno.status, 201);
    assert.equal(dos.status, 200);
    assert.equal((await uno.json()).evento.id, (await dos.json()).evento.id);
    assert.equal(eventos.length, 6);
    assert.equal((await (await pedir("/api/lotes/1")).json()).punto.pasoId, "primera-quema");
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo" }, "x".repeat(81)))).status, 400);
  });
});

test("un_paso_reservado_no_sale_en_la_respuesta_publica", async () => {
  const { almacen } = almacenFake();
  const original = almacen.lote.bind(almacen);
  almacen.lote = async (id) => {
    const lote = await original(id);
    if (lote) lote.pasos[4].reservado = true;
    return lote;
  };
  await conServidor(almacen, async (pedir) => {
    const publico = await (await pedir("/api/lotes/1")).json();
    assert.deepEqual(publico.pasos[4], { id: "reservado-5", titulo: null, cita: null, duracionDicha: null, reservado: true, escena: null });
    assert.equal(JSON.stringify(publico).includes("esmalte blanco"), false);
    const maestra = await (await pedir("/api/lotes/1", { headers: { "x-clave-maestro": CLAVE_MAESTRA } })).json();
    assert.equal(maestra.pasos[4].titulo, "Baño de esmalte");
  });
});

test("un_aviso_con_fecha_absurda_se_rechaza_sin_tumbar_el_servidor", async () => {
  const { almacen, eventos } = almacenFake();
  await conServidor(almacen, async (pedir) => {
    for (const ocurrioEn of ["-000100-01-01T00:00:00Z", "0000-01-01T00:00:00Z", "1900-01-01T00:00:00Z", "2026-12-12T15:59:00Z"]) {
      const r = await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo", ocurrioEn }));
      assert.equal(r.status, 400, ocurrioEn);
      assert.equal((await r.json()).error.codigo, "fecha-anterior");
    }
    assert.equal(eventos.length, 5);
    // Una fecha posterior al último aviso y no futura sí entra.
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo", ocurrioEn: "2026-12-20T15:00:00Z" }))).status, 201);
  });
});

test("sin_la_clave_del_taller_no_se_dice_nada_del_cuerpo", async () => {
  await conServidor(almacenFake().almacen, async (pedir) => {
    const r = await pedir("/api/lotes/1/eventos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tipo: "volar" }) });
    assert.equal(r.status, 401);
    assert.equal((await r.json()).error.codigo, "falta-la-clave");
  });
});

test("anular_y_corregir_la_fecha_de_un_aviso_sigue_funcionando", async () => {
  const { almacen } = almacenFake();
  await conServidor(almacen, async (pedir) => {
    // Un aviso con el reloj del teléfono 4 minutos adelantado entra, y se puede anular enseguida.
    const adelantado = new Date(AHORA.getTime() + 4 * 60_000).toISOString();
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo", ocurrioEn: adelantado }))).status, 201);
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "anulado" }))).status, 201);
    assert.equal((await (await pedir("/api/lotes/1")).json()).punto.pasoId, "secar");

    // La maestra se equivocó de fecha: anula y vuelve a avisar con la buena, anterior a la equivocada.
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "termino" }))).status, 201);
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "anulado" }))).status, 201);
    const corregido = await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "termino", ocurrioEn: "2026-12-21T18:00:00Z" }));
    assert.equal(corregido.status, 201);
    const lote = await (await pedir("/api/lotes/1")).json();
    assert.deepEqual([lote.punto.estado, lote.punto.pasoId, lote.ultimaNoticia], ["en-pausa", "secar", "2026-12-21T18:00:00.000Z"]);

    // Lo vigente sigue mandando: no se avisa nada anterior al último aviso que cuenta, ni con la misma fecha se rechaza.
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo", ocurrioEn: "2026-12-21T17:59:00Z" }))).status, 400);
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "empezo", ocurrioEn: "2026-12-21T18:00:00Z" }))).status, 201);
    // Una anulación con fecha absurda tampoco llega a la base.
    assert.equal((await pedir("/api/lotes/1/eventos", comoMaestra({ tipo: "anulado", ocurrioEn: "1900-01-01T00:00:00Z" }))).status, 400);
  });
});

test("un_paso_reservado_no_dice_cual_es_en_el_lote_ni_en_mi_pieza", async () => {
  const { almacen } = almacenFake();
  const original = almacen.lote.bind(almacen);
  // El lote va justo en el paso reservado, que también es el último en que se puede apartar.
  let secreto = "", lugar = 0;
  almacen.lote = async (id) => {
    const lote = await original(id);
    if (!lote) return lote;
    secreto = lote.eventos.at(-1)!.pasoId;
    lugar = lote.pasos.findIndex((p) => p.id === secreto) + 1;
    lote.pasos[lugar - 1].reservado = true;
    return { ...lote, pasoLimite: secreto };
  };
  await conServidor(almacen, async (pedir) => {
    const publico = await (await pedir("/api/lotes/1")).json();
    assert.ok(!JSON.stringify(publico).includes(secreto));
    // El mismo nombre en todas partes: la pantalla sabe que es el mismo paso.
    const visto = `reservado-${lugar}`;
    assert.deepEqual([publico.pasoLimite, publico.punto.pasoId, publico.pasos[lugar - 1].id], [visto, visto, visto]);
    assert.equal(publico.historial.at(-1).pasoId, visto);
    // Los demás pasos conservan el suyo, y la maestra ve todo.
    assert.equal(publico.pasos[0].id, publico.historial[0].pasoId);
    const maestra = await (await pedir("/api/lotes/1", { headers: { "x-clave-maestro": CLAVE_MAESTRA } })).json();
    assert.deepEqual([maestra.pasoLimite, maestra.punto.pasoId, maestra.historial.at(-1).pasoId], [secreto, secreto, secreto]);
  });
  const lote = (await almacen.lote(1))!;
  assert.ok(!JSON.stringify(vistaPublica(lote)).includes(secreto), "Mi pieza usa esta misma vista");
});

const dibujo = (slug: string): Dibujo => ({
  slug, tipo: "objeto", descripcion: `Dibujo de ${slug}`, etiquetas: [slug], ancho: 4, alto: 4,
  paleta: ["#aa5533"], cuadros: [["0000", "0..0", "0..0", "0000"]],
});

/** El lote de la semilla con dibujos nuevos: uno que falta en el paso 2 y otro, ya en una capa, en el paso 5. */
function conDibujos(cambios: { reservado?: boolean } = {}) {
  const { almacen } = almacenFake();
  const original = almacen.lote.bind(almacen);
  const aprobados: Dibujo[] = [];
  almacen.lote = async (id) => {
    const lote = await original(id);
    if (!lote) return lote;
    const escenas = lote.pasos.map((p) => p.escena as { capas: { componente: string }[]; faltantes: unknown[] });
    escenas[1].faltantes = [{ slug: "molde-de-jarra", tipo: "objeto", descripcion: "Molde de la jarra", sustituto: "cubeta" }];
    escenas[4].capas.push({ componente: "tina-de-esmalte" });
    lote.pasos[4].reservado = cambios.reservado ?? false;
    return { ...lote, dibujos: aprobados };
  };
  return { almacen, aprobados };
}

const slugs = (lote: { dibujos: Dibujo[] }) => lote.dibujos.map((d) => d.slug);

test("un_dibujo_aprobado_llega_al_lote_y_a_mi_pieza_y_cambia_el_etag", async () => {
  const { almacen, aprobados } = conDibujos();
  await conServidor(almacen, async (pedir) => {
    const antes = await pedir("/api/lotes/1");
    assert.deepEqual((await antes.json()).dibujos, []);
    const etag = antes.headers.get("etag")!;

    // El orden en que llegan de la base no cambia la respuesta. Lo que ninguna escena usa no sale.
    aprobados.push(dibujo("tina-de-esmalte"), dibujo("molde-de-jarra"), dibujo("sin-usar"));
    const despues = await pedir("/api/lotes/1", { headers: { "if-none-match": etag } });
    assert.equal(despues.status, 200);
    const lote = await despues.json();
    assert.deepEqual(lote.dibujos, [dibujo("molde-de-jarra"), dibujo("tina-de-esmalte")]);
    assert.equal((await pedir("/api/lotes/1", { headers: { "if-none-match": despues.headers.get("etag")! } })).status, 304);

    const mia = await (await pedir(`/api/mi-pieza/${CLAVE_LUPITA}`)).json();
    assert.deepEqual(slugs(mia.piezas[0].lote), ["molde-de-jarra", "tina-de-esmalte"]);
  });
});

test("el_dibujo_de_un_paso_reservado_solo_sale_con_la_clave", async () => {
  const { almacen, aprobados } = conDibujos({ reservado: true });
  aprobados.push(dibujo("molde-de-jarra"), dibujo("tina-de-esmalte"));
  await conServidor(almacen, async (pedir) => {
    for (const ruta of ["/api/lotes/1", `/api/mi-pieza/${CLAVE_LUPITA}`])
      assert.equal((await (await pedir(ruta)).text()).includes("tina-de-esmalte"), false, ruta);
    assert.deepEqual(slugs(await (await pedir("/api/lotes/1")).json()), ["molde-de-jarra"]);
    const maestra = await (await pedir("/api/lotes/1", { headers: { "x-clave-maestro": CLAVE_MAESTRA } })).json();
    assert.deepEqual(slugs(maestra), ["molde-de-jarra", "tina-de-esmalte"]);
  });
});

test("solo_salen_dibujos_aprobados_y_lo_que_decidio_el_taller_manda_sobre_la_biblioteca_comun", () => {
  const fila = (slug: string, estado: string, espacioId: number | null = 7, origen = "ia") =>
    ({ slug, estado, espacioId, origen, datos: dibujo(slug) });
  const vigentes = dibujosVigentes([
    fila("aprobado-propio", "aprobado"),
    fila("en-borrador", "borrador"),
    fila("descartado", "descartado"),
    fila("de-todos", "aprobado", null),
    // El taller lo descartó: no regresa por la copia común, venga en el orden que venga.
    fila("no-lo-quiso", "aprobado", null),
    fila("no-lo-quiso", "descartado"),
    fila("aun-lo-revisa", "borrador"),
    fila("aun-lo-revisa", "aprobado", null),
    fila("de-la-base", "aprobado", null, "base"),
    { ...fila("roto", "aprobado"), datos: { slug: "roto", svg: "<svg/>" } },
    // MySQL puede entregar la columna JSON como texto.
    { ...fila("como-texto", "aprobado"), datos: JSON.stringify(dibujo("como-texto")) },
  ]);
  assert.deepEqual(vigentes.map((d) => d.slug).sort(), ["aprobado-propio", "como-texto", "de-todos"]);
});
