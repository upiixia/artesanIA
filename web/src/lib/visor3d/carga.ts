/** Avisa cuando algo se acerca a la pantalla. Devuelve cómo dejar de observar. */
export type Observar = (alAcercarse: () => void) => () => void;

/** Carga una sola vez, y solo cuando se acerca. Devuelve cómo cancelar: después ya no avisa nada. */
export function cargarAlAcercarse(
  observar: Observar,
  cargar: () => Promise<unknown>,
  alListo: () => void,
  alFallar: () => void,
): () => void {
  let cancelada = false;
  let empezo = false;
  const dejar = observar(() => {
    if (cancelada || empezo) return;
    empezo = true;
    dejar();
    cargar().then(
      () => cancelada || alListo(),
      () => cancelada || alFallar(),
    );
  });
  return () => {
    cancelada = true;
    if (!empezo) dejar();
  };
}
