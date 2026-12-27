import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { crearApp } from "../app.js";
import type { DatosLote } from "../db/consultas-lotes.js";
import { rutaFotos, type AlmacenFotos } from "./fotos.js";

const CLAVE = "c".repeat(32);

// Imágenes mínimas armadas a mano: con estructura válida, sin fotos de nadie.
const segmento = (marca: number, datos: Buffer) =>
  Buffer.concat([Buffer.from([0xff, marca, (datos.length + 2) >> 8, (datos.length + 2) & 0xff]), datos]);
/** EXIF con orientación 6 (girada) y, detrás, un texto que hace de ubicación. */
const exif = Buffer.concat([
  Buffer.from("Exif\0\0MM\0*"), Buffer.from([0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]),
  Buffer.from("GPS-SECRETO"),
]);
const jpeg = (...extra: Buffer[]) => Buffer.concat([
  Buffer.from([0xff, 0xd8]), ...extra, segmento(0xda, Buffer.from([1, 1, 0, 0, 63, 0])),
  Buffer.from([0x12, 0xff, 0x00, 0x34, 0xff, 0xd9]),
]);
const trozoPng = (tipo: string, datos: Buffer) => {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  return Buffer.concat([largo, Buffer.from(tipo, "latin1"), datos, Buffer.alloc(4)]);
};
const png = (...extra: Buffer[]) => Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), trozoPng("IHDR", Buffer.alloc(13)), ...extra,
  trozoPng("IDAT", Buffer.from([1, 2, 3])), trozoPng("IEND", Buffer.alloc(0)),
]);
const trozoWebp = (tipo: string, datos: Buffer) => {
  const largo = Buffer.alloc(4);
  largo.writeUInt32LE(datos.length);
  return Buffer.concat([Buffer.from(tipo, "latin1"), largo, datos, Buffer.alloc(datos.length % 2)]);
};
const webp = (...trozos: Buffer[]) => {
  const cuerpo = Buffer.concat([Buffer.from("WEBP"), ...trozos]);
  const largo = Buffer.alloc(4);
  largo.writeUInt32LE(cuerpo.length);
  return Buffer.concat([Buffer.from("RIFF"), largo, cuerpo]);
};

const fecha = (dia: number) => new Date(Date.UTC(2026, 11, dia, 18));
const evento = (id: number, pasoId: string, tipo: "empezo" | "termino" | "anulado", anulaId?: number) =>
  ({ id, pasoId, tipo, ...(anulaId === undefined ? {} : { anulaId }), ocurrioEn: fecha(id), registradoEn: fecha(id) });
const paso = (id: string, reservado = false) =>
  ({ id, titulo: id, cita: id, duracionDicha: null, reservado, escena: {} });

/** Lote 1: amasar (evento 1), un paso reservado (2) y un aviso (3) anulado por el 4. */
const lote = {
  id: 1, taller: { claveMaestro: CLAVE },
  pasos: [paso("amasar"), paso("secreto", true), paso("quema")],
  eventos: [evento(1, "amasar", "termino"), evento(2, "secreto", "termino"), evento(3, "quema", "empezo"), evento(4, "quema", "anulado", 3)],
} as unknown as DatosLote;

const SUBIDA = fecha(20);
const guardadas = new Map<number, { bytes: Buffer; mime: string }>();
const almacen: AlmacenFotos = {
  lote: async (id) => (id === 1 ? lote : null),
  guardar: async (_loteId, eventoId, foto) => (guardadas.set(eventoId, foto), SUBIDA),
  subidas: async () => [...guardadas.keys()].sort((a, b) => a - b).map((eventoId) => ({ eventoId, subidaEn: SUBIDA })),
  leer: async (_loteId, eventoId) => guardadas.get(eventoId) ?? null,
  quitar: async (_loteId, eventoId) => guardadas.delete(eventoId),
};

const servidores: { close(): void }[] = [];
after(() => servidores.forEach((s) => s.close()));
/** Cada prueba usa su propio servidor: así el límite de peticiones no se comparte. */
function montar() {
  guardadas.clear();
  const s = crearApp({ almacen: null, dirWeb: null, rutas: [rutaFotos({ almacen })] }).listen(0);
  servidores.push(s);
  const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}/api/lotes/`;
  const subir = async (eventoId: number, cuerpo: Uint8Array, clave: string | null = CLAVE, tipo = "image/jpeg") => {
    const r = await fetch(`${base}1/eventos/${eventoId}/foto`, {
      method: "POST", headers: { "content-type": tipo, ...(clave && { "x-clave-maestro": clave }) }, body: new Uint8Array(cuerpo),
    });
    return { estado: r.status, cuerpo: (await r.json()) as any };
  };
  const lista = async (clave?: string) => {
    const r = await fetch(`${base}1/fotos`, { headers: clave ? { "x-clave-maestro": clave } : {} });
    return { estado: r.status, cuerpo: (await r.json()) as any };
  };
  const ver = async (eventoId: number, clave?: string) => {
    const r = await fetch(`${base}1/eventos/${eventoId}/foto`, { headers: clave ? { "x-clave-maestro": clave } : {} });
    return { estado: r.status, cabeceras: r.headers, bytes: Buffer.from(await r.arrayBuffer()) };
  };
  return { base, subir, lista, ver };
}

test("un_archivo_que_no_es_imagen_se_rechaza", async () => {
  const { subir } = montar();
  const malos = [
    Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"),
    Buffer.from("esto es texto con nombre de foto"),
    Buffer.from("GIF89a...."),
    Buffer.from("ID3 un audio"),
    Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff]), // empieza como JPEG, pero está dañado
    Buffer.alloc(0),
  ];
  for (const malo of malos) {
    const r = await subir(1, malo, CLAVE, "image/png");
    assert.deepEqual([r.estado, r.cuerpo.error?.codigo], [415, "no-es-imagen"]);
  }
  assert.equal(guardadas.size, 0);
});

test("la_foto_queda_ligada_a_su_evento_con_fecha", async () => {
  const { subir, lista, ver } = montar();
  const esperada = {
    eventoId: 1, pasoId: "amasar", url: "/api/lotes/1/eventos/1/foto",
    fecha: "2026-12-01T18:00:00.000Z", subidaEn: "2026-12-20T18:00:00.000Z",
  };
  const r = await subir(1, png(), CLAVE, "text/plain"); // el tipo declarado no cuenta
  assert.deepEqual([r.estado, r.cuerpo], [201, { foto: esperada }]);
  assert.deepEqual((await lista()).cuerpo, { fotos: [esperada] });
  const v = await ver(1);
  assert.equal(v.estado, 200);
  assert.equal(v.cabeceras.get("content-type"), "image/png");
  assert.equal(v.cabeceras.get("x-content-type-options"), "nosniff");
  assert.deepEqual(v.bytes, png());
});

test("subir_sin_la_clave_del_taller_se_rechaza_antes_de_leer_el_archivo", async () => {
  const { subir } = montar();
  const enorme = Buffer.alloc(11 * 1024 * 1024);
  const sin = await subir(1, enorme, null);
  assert.deepEqual([sin.estado, sin.cuerpo.error?.codigo], [401, "falta-la-clave"]);
  const mala = await subir(1, enorme, "x".repeat(32));
  assert.deepEqual([mala.estado, mala.cuerpo.error?.codigo], [403, "clave-incorrecta"]);
});

test("una_foto_de_mas_de_10_MB_se_rechaza", async () => {
  const { subir } = montar();
  const r = await subir(1, Buffer.concat([jpeg(), Buffer.alloc(10 * 1024 * 1024)]));
  assert.deepEqual([r.estado, r.cuerpo.error?.codigo], [413, "foto-muy-grande"]);
});

test("solo_se_agrega_foto_a_un_aviso_vigente_del_lote", async () => {
  const { subir } = montar();
  for (const [eventoId, estado, codigo] of [[99, 404, "evento-no-encontrado"], [3, 409, "aviso-anulado"], [4, 409, "aviso-anulado"]] as const) {
    const r = await subir(eventoId, jpeg());
    assert.deepEqual([r.estado, r.cuerpo.error?.codigo], [estado, codigo]);
  }
});

test("la_foto_de_un_paso_reservado_o_anulado_no_sale_al_publico", async () => {
  const { subir, lista, ver } = montar();
  assert.equal((await subir(2, jpeg())).estado, 201);
  guardadas.set(3, { bytes: jpeg(), mime: "image/jpeg" }); // foto de un aviso que después se anuló
  assert.deepEqual((await lista()).cuerpo, { fotos: [] });
  assert.equal((await ver(2)).estado, 404);
  assert.equal((await ver(3)).estado, 404);
  assert.deepEqual((await lista(CLAVE)).cuerpo.fotos.map((f: any) => f.eventoId), [2]);
  assert.equal((await ver(2, CLAVE)).estado, 200);
  assert.equal((await ver(2, "x".repeat(32))).estado, 403);
});

test("la_foto_se_guarda_sin_ubicacion", async () => {
  const { subir, ver } = montar();
  const casos: [Buffer, Buffer][] = [
    // JPEG: se va el EXIF y lo que venga después del final; queda solo la orientación.
    [
      Buffer.concat([jpeg(segmento(0xe1, exif), segmento(0xfe, Buffer.from("GPS-SECRETO"))), Buffer.from("GPS-SECRETO")]),
      jpeg(segmento(0xe1, Buffer.concat([
        Buffer.from("Exif\0\0MM\0*"), Buffer.from([0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]),
      ]))),
    ],
    [png(trozoPng("eXIf", exif), trozoPng("tEXt", Buffer.from("GPS-SECRETO"))), png()],
    [
      webp(trozoWebp("VP8X", Buffer.from([0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0])), trozoWebp("VP8 ", Buffer.from([1, 2, 3])),
        trozoWebp("EXIF", exif), trozoWebp("XMP ", Buffer.from("GPS-SECRETO"))),
      webp(trozoWebp("VP8X", Buffer.alloc(10)), trozoWebp("VP8 ", Buffer.from([1, 2, 3]))),
    ],
  ];
  for (const [entra, queda] of casos) {
    assert.equal((await subir(1, entra)).estado, 201);
    assert.deepEqual((await ver(1)).bytes, queda);
  }
});

test("la_maestra_quita_la_foto_y_ya_no_queda_guardada", async () => {
  const { base, subir, lista, ver } = montar();
  const quitar = async (eventoId: number | string, clave: string | null = CLAVE) => {
    const r = await fetch(`${base}1/eventos/${eventoId}/foto`, { method: "DELETE", headers: clave ? { "x-clave-maestro": clave } : {} });
    return { estado: r.status, cuerpo: (await r.json()) as any };
  };
  assert.equal((await subir(1, png())).estado, 201);

  // Solo su taller. Nadie más la quita.
  assert.deepEqual([(await quitar(1, null)).estado, (await quitar(1, "x".repeat(32))).estado], [401, 403]);
  assert.equal((await ver(1)).estado, 200);

  assert.deepEqual(await quitar(1), { estado: 200, cuerpo: { quitada: true } });
  assert.equal(guardadas.has(1), false);
  assert.equal((await ver(1)).estado, 404);
  assert.deepEqual((await lista()).cuerpo, { fotos: [] });
  // Tocar dos veces no es un error, y después se puede subir otra.
  assert.deepEqual(await quitar(1), { estado: 200, cuerpo: { quitada: false } });
  assert.equal((await subir(1, png())).estado, 201);

  // También la de un aviso anulado: no se ve, pero seguía guardada.
  guardadas.set(3, { bytes: jpeg(), mime: "image/jpeg" });
  assert.deepEqual((await quitar(3)).cuerpo, { quitada: true });
  assert.equal(guardadas.has(3), false);
  for (const ajeno of [99, "x"]) assert.equal((await quitar(ajeno)).estado, 404);
});
