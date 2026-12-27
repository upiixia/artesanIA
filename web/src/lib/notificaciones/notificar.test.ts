import assert from "node:assert/strict";
import { test } from "node:test";
import {
  activarAvisos, compararPasos, crearVigia, estadoInicial, pasosDeRespuesta, textoDelAviso,
  type Navegador, type Notificacion, type Permiso,
} from "./notificar";

class NavegadorFake implements Navegador {
  tiene = true;
  actual: Permiso = "default";
  respuesta: Permiso = "granted";
  escondida = false;
  fallaAlMostrar = false;
  fallaAlPedir = false;
  pedidos = 0;
  mostradas: Notificacion[] = [];
  soporta() { return this.tiene; }
  permiso() { return this.actual; }
  async pedirPermiso() {
    this.pedidos++;
    if (this.fallaAlPedir) throw new Error("sin permiso posible");
    this.actual = this.respuesta;
    return this.actual;
  }
  oculta() { return this.escondida; }
  mostrar(n: Notificacion) {
    if (this.fallaAlMostrar) throw new TypeError("Illegal constructor");
    this.mostradas.push(n);
  }
}

const NOMBRES = ["Amasar", "Tornear", "Secar a la sombra", "Esmaltar"];

/** La respuesta de GET /api/mi-pieza/:clave, con lo que el módulo lee. */
function respuesta(numero: number, { reservado = 0, apartadoId = 7, estado = "en-curso" } = {}) {
  return {
    apodo: "Lupe",
    piezas: [{
      apartadoId,
      lote: {
        pasos: NOMBRES.map((titulo, i) => (i + 1 === reservado ? { titulo: null, reservado: true } : { titulo, reservado: false })),
        punto: { estado, numero, total: NOMBRES.length, titulo: numero > 0 && numero !== reservado ? NOMBRES[numero - 1] : null },
      },
    }],
  };
}

test("no_se_pide_permiso_sin_un_toque", async () => {
  const nav = new NavegadorFake();
  assert.equal(estadoInicial(nav), "por-pedir");
  const vigia = crearVigia(nav);
  vigia.observar(respuesta(1));
  nav.escondida = true;
  vigia.observar(respuesta(2));
  assert.equal(nav.pedidos, 0);
  assert.equal(await activarAvisos(nav), "activo");
  assert.equal(nav.pedidos, 1);
});

test("un_paso_nuevo_dispara_una_notificacion", () => {
  const nav = new NavegadorFake();
  nav.actual = "granted";
  nav.escondida = true;
  const vigia = crearVigia(nav);
  vigia.observar(respuesta(2));
  vigia.observar(respuesta(3));
  vigia.observar(respuesta(3));
  assert.deepEqual(nav.mostradas, [{ titulo: "El taller avanzó", cuerpo: "Paso 3 de 4: Secar a la sombra", tag: "artesania-paso-7-3" }]);
});

test("sin_permiso_no_se_notifica_y_no_falla", async () => {
  for (const permiso of ["default", "denied"] as const) {
    const nav = new NavegadorFake();
    nav.actual = permiso;
    nav.escondida = true;
    const vigia = crearVigia(nav);
    vigia.observar(respuesta(1));
    assert.equal(vigia.observar(respuesta(2)), "ok");
    assert.equal(nav.mostradas.length, 0);
  }
  const nav = new NavegadorFake();
  nav.respuesta = "denied";
  assert.equal(await activarAvisos(nav), "negado");
  assert.equal(nav.mostradas.length, 0);
});

test("al tocar y aceptar, se confirma con un aviso", async () => {
  const nav = new NavegadorFake();
  assert.equal(await activarAvisos(nav), "activo");
  assert.equal(nav.mostradas.length, 1);
});

test("sin Notification en el navegador, lo dice y no pide nada", async () => {
  const nav = new NavegadorFake();
  nav.tiene = false;
  nav.escondida = true;
  assert.equal(estadoInicial(nav), "sin-soporte");
  assert.equal(await activarAvisos(nav), "sin-soporte");
  const vigia = crearVigia(nav);
  vigia.observar(respuesta(1));
  assert.equal(vigia.observar(respuesta(2)), "ok");
  assert.equal(nav.pedidos, 0);
  assert.equal(nav.mostradas.length, 0);
});

test("si pedir el permiso o mostrar el aviso falla, no revienta", async () => {
  const pide = new NavegadorFake();
  pide.fallaAlPedir = true;
  assert.equal(await activarAvisos(pide), "fallo");

  const android = new NavegadorFake();
  android.fallaAlMostrar = true;
  assert.equal(await activarAvisos(android), "fallo");
  android.escondida = true;
  const vigia = crearVigia(android);
  vigia.observar(respuesta(1));
  assert.equal(vigia.observar(respuesta(2)), "fallo");
});

test("la primera carga no notifica, ni una pieza que aparece después", () => {
  const primera = compararPasos(null, pasosDeRespuesta(respuesta(3)));
  assert.deepEqual(primera.nuevos, []);
  assert.deepEqual(compararPasos(primera.vistos, pasosDeRespuesta(respuesta(2, { apartadoId: 8 }))).nuevos, []);
});

test("el mismo paso no se repite, ni tras anular un aviso del taller", () => {
  const nav = new NavegadorFake();
  nav.actual = "granted";
  nav.escondida = true;
  const vigia = crearVigia(nav);
  for (const n of [1, 2]) vigia.observar(respuesta(n));
  vigia.observar(respuesta(2, { estado: "en-pausa" }));
  vigia.observar(respuesta(1, { estado: "en-pausa" }));
  vigia.observar(respuesta(2));
  assert.equal(nav.mostradas.length, 1);
});

test("un paso visto con la página al frente no se notifica después", () => {
  const nav = new NavegadorFake();
  nav.actual = "granted";
  const vigia = crearVigia(nav);
  vigia.observar(respuesta(1));
  vigia.observar(respuesta(2));
  nav.escondida = true;
  vigia.observar(respuesta(2));
  assert.equal(nav.mostradas.length, 0);
});

test("un paso reservado nunca revela su nombre", () => {
  const cuerpo = respuesta(2, { reservado: 2 });
  // Aunque el servidor mandara el nombre por error, no sale.
  cuerpo.piezas[0].lote.pasos[1].titulo = "Secreto";
  cuerpo.piezas[0].lote.punto.titulo = "Secreto";
  const [paso] = pasosDeRespuesta(cuerpo);
  assert.equal(paso.nombre, null);
  const aviso = textoDelAviso(paso);
  assert.equal(aviso.cuerpo, "Hay un paso que el taller prefiere guardar");
  assert.ok(!JSON.stringify(aviso).includes("Secreto"));
});

test("una respuesta con otra forma no notifica ni falla", () => {
  for (const cuerpo of [null, {}, { piezas: [null, {}, { apartadoId: 1, lote: { punto: { numero: "2" } } }] }])
    assert.deepEqual(pasosDeRespuesta(cuerpo), []);
});
