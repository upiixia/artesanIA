import assert from "node:assert/strict";
import { test } from "node:test";
import { crearAlmacenCacheEnMemoria, conCache, type AlmacenCache } from "./cache.js";
import { crearFuentes, type EntradaFuentes, type Fuentes } from "./fuentes.js";
import { configuracionTransporte, crearFuentesTavily, type ClienteMcp } from "./tavily.js";

const entrada: EntradaFuentes = { oficio: "alfarería", tecnica: "quema a leña", localidad: "Oaxaca" };

// Cliente MCP falso: registra cada llamada y responde con los resultados que se le den.
function clienteGrabado(respuesta: unknown = { results: [] }) {
  const llamadas: { nombre: string; argumentos: Record<string, unknown> }[] = [];
  const cliente: ClienteMcp = {
    async llamarHerramienta(nombre, argumentos) {
      llamadas.push({ nombre, argumentos });
      return { content: [{ type: "text", text: JSON.stringify(respuesta) }] };
    },
    async cerrar() {},
  };
  return { cliente, llamadas };
}

test("la_consulta_no_lleva_el_relato_ni_datos_de_clientes", async () => {
  const { cliente, llamadas } = clienteGrabado();
  const fuentes = crearFuentesTavily({ apiKey: "tvly-prueba", crearCliente: async () => cliente });
  // Datos que no deben salir del servidor: el selector toma solo oficio, técnica y localidad.
  const conDatosDeMas = {
    ...entrada,
    nombre: "Juana Pérez",
    relato: "Mi abuelo quemaba dos veces al año en el patio de la casa",
  };

  await fuentes.buscar(conDatosDeMas);

  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0].nombre, "tavily_search");
  const enviado = JSON.stringify(llamadas[0].argumentos);
  assert.equal(llamadas[0].argumentos.query, "alfarería quema a leña Oaxaca");
  assert.equal(llamadas[0].argumentos.search_depth, "basic");
  assert.equal(llamadas[0].argumentos.max_results, 5);
  assert.equal(llamadas[0].argumentos.country, "Mexico");
  assert.ok(!enviado.includes("Juana"), "no debe enviar nombres");
  assert.ok(!enviado.includes("abuelo"), "no debe enviar el relato");
});

test("si_el_mcp_falla_o_tarda_devuelve_cero_fuentes", async () => {
  const fallaLaLlamada = crearFuentesTavily({
    apiKey: "tvly-prueba",
    crearCliente: async () => ({
      async llamarHerramienta() {
        throw new Error("caída del servicio");
      },
      async cerrar() {},
    }),
  });
  const respuesta1 = await fallaLaLlamada.buscar(entrada);
  assert.deepEqual(respuesta1.fuentes, []);

  const tardaMucho = crearFuentesTavily({
    apiKey: "tvly-prueba",
    tiempoMaximoMs: 50,
    crearCliente: async () => ({
      llamarHerramienta: () => new Promise<never>(() => {}),
      async cerrar() {},
    }),
  });
  const respuesta2 = await tardaMucho.buscar(entrada);
  assert.deepEqual(respuesta2.fuentes, []);

  const noSeConecta = crearFuentesTavily({
    apiKey: "tvly-prueba",
    crearCliente: async () => {
      throw new Error("sin red");
    },
  });
  assert.deepEqual((await noSeConecta.buscar(entrada)).fuentes, []);
});

test("sin_llave_usa_el_fake_y_marca_respuesta_grabada", async () => {
  const sinLlave = crearFuentes({});
  const r1 = await sinLlave.buscar(entrada);
  assert.equal(r1.grabada, true);
  assert.equal(r1.fuentes.length, 1);
  assert.ok(r1.fuentes[0].extracto.includes("dos quemas"));

  const demo = crearFuentes({ TAVILY_API_KEY: "tvly-prueba", DEMO_MODE: "1" });
  assert.equal((await demo.buscar(entrada)).grabada, true);

  // Con llave y sin DEMO_MODE, la respuesta viene del cliente real, no es grabada.
  const { cliente } = clienteGrabado({
    results: [{ title: "Quema tradicional", url: "https://example.com/quema", content: "Texto de la página" }],
  });
  const conLlave = crearFuentes({ TAVILY_API_KEY: "tvly-prueba" }, { crearCliente: async () => cliente });
  const r3 = await conLlave.buscar(entrada);
  assert.equal(r3.grabada, false);
  assert.equal(r3.fuentes.length, 1);
});

test("la_llave_viaja_en_el_encabezado_y_nunca_en_la_direccion", () => {
  const { url, opciones } = configuracionTransporte("tvly-secreta");
  assert.ok(!url.includes("tvly-secreta"), "la llave no va en la dirección");
  assert.equal(opciones.requestInit.headers.Authorization, "Bearer tvly-secreta");
  assert.ok(url.startsWith("https://mcp.tavily.com/"));
});

test("la_misma_consulta_no_se_repite_en_7_dias", async () => {
  let llamadasReales = 0;
  const interno: Fuentes = {
    async buscar() {
      llamadasReales++;
      return { fuentes: [{ titulo: "t", url: "https://example.com/t", extracto: "e" }], grabada: false };
    },
  };
  let ahora = 1_000_000;
  const conCaché = conCache(interno, crearAlmacenCacheEnMemoria(), () => ahora);
  const DIA = 24 * 60 * 60 * 1000;

  await conCaché.buscar(entrada);
  await conCaché.buscar(entrada);
  assert.equal(llamadasReales, 1);

  ahora += 6 * DIA;
  await conCaché.buscar(entrada);
  assert.equal(llamadasReales, 1);

  ahora += 2 * DIA;
  await conCaché.buscar(entrada);
  assert.equal(llamadasReales, 2);
});

const TEXTO_PLANO_TAVILY = `Detailed Results:

Title: Quema tradicional en Oaxaca
URL: https://example.com/quema-oaxaca
Content: Describe dos quemas por pieza: una para cocer y otra para fijar el color.

Title: Alfarería de Coyotepec
URL: https://example.com/coyotepec
Content: Las piezas se queman a leña en hornos abiertos.`;

test("la_respuesta_en_texto_plano_de_tavily_da_fuentes", async () => {
  const cliente: ClienteMcp = {
    async llamarHerramienta() {
      return { content: [{ type: "text", text: TEXTO_PLANO_TAVILY }] };
    },
    async cerrar() {},
  };
  const fuentes = crearFuentesTavily({ apiKey: "tvly-prueba", crearCliente: async () => cliente });
  const r = await fuentes.buscar(entrada);
  assert.equal(r.fuentes.length, 2);
  assert.equal(r.fuentes[0].titulo, "Quema tradicional en Oaxaca");
  assert.equal(r.fuentes[0].url, "https://example.com/quema-oaxaca");
  assert.ok(r.fuentes[0].extracto.includes("dos quemas"));
  assert.equal(r.fuentes[1].url, "https://example.com/coyotepec");
});

test("una_fuente_con_esquema_no_http_se_descarta_y_las_demas_siguen", async () => {
  const { cliente } = clienteGrabado({
    results: [
      { title: "Malicioso", url: "javascript:alert(1)", content: "x" },
      { title: "Datos", url: "data:text/html,hola", content: "x" },
      { title: "Archivo", url: "file:///etc/passwd", content: "x" },
      { title: "Bueno", url: "https://example.com/bueno", content: "Texto" },
    ],
  });
  const fuentes = crearFuentesTavily({ apiKey: "tvly-prueba", crearCliente: async () => cliente });
  const r = await fuentes.buscar(entrada);
  assert.deepEqual(
    r.fuentes.map((f) => f.url),
    ["https://example.com/bueno"],
  );
});

test("si_la_caché_falla_al_leer_o_guardar_el_flujo_sigue", async () => {
  const { cliente } = clienteGrabado({
    results: [{ title: "Bueno", url: "https://example.com/bueno", content: "Texto" }],
  });
  const almacenQueNoLee: AlmacenCache = {
    async leer() {
      throw new Error("base caída");
    },
    async guardar() {},
  };
  const r1 = await crearFuentes(
    { TAVILY_API_KEY: "tvly-prueba" },
    { almacen: almacenQueNoLee, crearCliente: async () => cliente },
  ).buscar(entrada);
  assert.equal(r1.fuentes.length, 1, "si leer falla debe consultarse igual");

  const almacenQueNoGuarda: AlmacenCache = {
    async leer() {
      return null;
    },
    async guardar() {
      throw new Error("disco lleno");
    },
  };
  const r2 = await crearFuentes(
    { TAVILY_API_KEY: "tvly-prueba" },
    { almacen: almacenQueNoGuarda, crearCliente: async () => cliente },
  ).buscar(entrada);
  assert.equal(r2.fuentes.length, 1, "si guardar falla debe devolverse el resultado igual");
});

test("una_entrada_de_caché_incompleta_se_ignora_y_se_consulta_de_nuevo", async () => {
  let llamadasReales = 0;
  const interno: Fuentes = {
    async buscar() {
      llamadasReales++;
      return { fuentes: [{ titulo: "t", url: "https://example.com/t", extracto: "e" }], grabada: false };
    },
  };
  const almacenIncompleto: AlmacenCache = {
    async leer() {
      // Le falta el campo "grabada" dentro de valor.
      return { valor: { fuentes: [{ titulo: "t", url: "https://example.com/t", extracto: "e" }] } as never, guardadoEn: 1_000 };
    },
    async guardar() {},
  };
  const r = await conCache(interno, almacenIncompleto, () => 1_000).buscar(entrada);
  assert.equal(llamadasReales, 1);
  assert.equal(r.fuentes.length, 1);
});

test("un_resultado_json_sin_url_no_tumba_a_los_demas", async () => {
  const { cliente } = clienteGrabado({
    results: [
      { title: "Sin enlace", content: "x" },
      { title: "Enlace roto", url: 42, content: "x" },
      { title: "Bueno", url: "https://example.com/bueno", content: "Texto" },
    ],
  });
  const fuentes = crearFuentesTavily({ apiKey: "tvly-prueba", crearCliente: async () => cliente });
  const r = await fuentes.buscar(entrada);
  assert.deepEqual(
    r.fuentes.map((f) => f.url),
    ["https://example.com/bueno"],
  );
});

test("guardar_que_lanza_de_forma_sincrona_no_tumba_el_flujo", async () => {
  const { cliente } = clienteGrabado({
    results: [{ title: "Bueno", url: "https://example.com/bueno", content: "Texto" }],
  });
  const almacen: AlmacenCache = {
    leer: async () => null,
    guardar() {
      throw new Error("sincrono");
    },
  };
  const r = await crearFuentes(
    { TAVILY_API_KEY: "tvly-prueba" },
    { almacen, crearCliente: async () => cliente },
  ).buscar(entrada);
  assert.equal(r.fuentes.length, 1);
});

test("leer_que_lanza_de_forma_sincrona_no_tumba_el_flujo", async () => {
  const almacen: AlmacenCache = {
    leer() {
      throw new Error("sincrono");
    },
    guardar: async () => {},
  };
  const r = await crearFuentes({}, { almacen }).buscar(entrada);
  assert.equal(r.grabada, true);
});
