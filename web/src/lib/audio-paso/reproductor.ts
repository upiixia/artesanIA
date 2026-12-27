export type EstadoVoz = "callada" | "sonando" | "fallo";

/** Un audio abierto. `parar` lo calla y lo regresa al principio. */
export type Sonido = { sonar(): Promise<void>; parar(): void };
export type Opciones = {
  abrir: (url: string, avisos: { alTerminar(): void; alFallar(): void }) => Sonido;
  alCambiar: (estado: EstadoVoz) => void;
};

/** La voz de un paso. Nunca suena sola: el único camino a `sonar` es `tocar`, el dedo de la persona. */
export function crearReproductor({ abrir, alCambiar }: Opciones) {
  let url: string | null = null;
  let actual: Sonido | null = null;
  const pasar = (sonido: Sonido | null, estado: EstadoVoz) => {
    actual = sonido;
    alCambiar(estado);
  };
  const callar = () => {
    if (!actual) return;
    actual.parar();
    pasar(null, "callada");
  };

  return {
    /** El paso que se está viendo. Cambiar de paso calla la voz anterior; el nuevo espera su toque. */
    elegir(nueva: string | null) {
      if (nueva === url) return;
      callar();
      url = nueva;
    },
    async tocar() {
      if (actual) return callar();
      if (!url) return;
      // Lo que avise un sonido que ya se cambió por otro no cuenta.
      const siSigue = (estado: EstadoVoz) => () => {
        if (actual === mio) pasar(null, estado);
      };
      const mio: Sonido = abrir(url, { alTerminar: siSigue("callada"), alFallar: siSigue("fallo") });
      pasar(mio, "sonando");
      await mio.sonar().catch(siSigue("fallo"));
    },
  };
}
