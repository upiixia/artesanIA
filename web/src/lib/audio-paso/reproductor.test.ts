import assert from "node:assert/strict";
import { test } from "node:test";
import { crearReproductor, type EstadoVoz, type Sonido } from "./reproductor";

/** Un altavoz de mentira: recuerda qué suena y deja terminar o fallar cuando la prueba lo pide. */
function altavoz({ bloqueado = false } = {}) {
  const sonando = new Set<string>();
  let veces = 0;
  let avisar: { alTerminar(): void; alFallar(): void } | null = null;
  const abrir = (url: string, avisos: { alTerminar(): void; alFallar(): void }): Sonido => {
    avisar = avisos;
    return {
      async sonar() {
        if (bloqueado) throw new Error("NotAllowedError");
        veces++;
        sonando.add(url);
      },
      parar: () => void sonando.delete(url),
    };
  };
  return { abrir, sonando, veces: () => veces, avisos: () => avisar! };
}

function montar(opciones?: { bloqueado?: boolean }) {
  const a = altavoz(opciones);
  const estados: EstadoVoz[] = [];
  const voz = crearReproductor({ abrir: a.abrir, alCambiar: (e) => estados.push(e) });
  return { ...a, voz, estados };
}

test("el_audio_nunca_suena_solo", async () => {
  const { voz, sonando, veces } = montar();
  voz.elegir("/a");
  assert.equal(veces(), 0, "mostrar un paso con audio no lo hace sonar");
  await voz.tocar();
  assert.deepEqual([...sonando], ["/a"]);
  // Al cambiar de paso se calla, y el nuevo espera su propio toque.
  voz.elegir("/b");
  assert.deepEqual([[...sonando], veces()], [[], 1]);
  await voz.tocar();
  assert.deepEqual([...sonando], ["/b"]);
});

test("un_segundo_toque_lo_detiene_y_al_terminar_se_puede_oir_otra_vez", async () => {
  const { voz, sonando, estados, avisos } = montar();
  voz.elegir("/a");
  await voz.tocar();
  await voz.tocar();
  assert.equal(sonando.size, 0);
  await voz.tocar();
  avisos().alTerminar();
  assert.deepEqual(estados, ["sonando", "callada", "sonando", "callada"]);
});

test("volver_a_elegir_el_mismo_paso_no_corta_la_voz", async () => {
  const { voz, sonando } = montar();
  voz.elegir("/a");
  await voz.tocar();
  voz.elegir("/a"); // la pantalla consulta cada 3 segundos
  assert.deepEqual([...sonando], ["/a"]);
});

test("si_no_se_puede_oir_lo_dice_y_salir_de_la_pantalla_la_calla", async () => {
  const mudo = montar({ bloqueado: true });
  mudo.voz.elegir("/a");
  await mudo.voz.tocar();
  assert.equal(mudo.estados.at(-1), "fallo");

  const { voz, sonando } = montar();
  voz.elegir("/a");
  await voz.tocar();
  voz.elegir(null);
  assert.equal(sonando.size, 0);
  await voz.tocar(); // sin paso no hay nada que oír
  assert.equal(sonando.size, 0);
});
