/** Las rutas de un JSON donde sale alguno de los datos privados, se llame como se llame el campo. */
export function dondeSale(json: unknown, privados: (string | number)[], ruta = ""): string[] {
  if (json !== null && typeof json === "object")
    return Object.entries(json).flatMap(([campo, valor]) => dondeSale(valor, privados, ruta ? `${ruta}.${campo}` : campo));
  const texto = String(json);
  const sale = privados.some((p) =>
    typeof p === "string" ? texto.includes(p) : [...texto.matchAll(/\d+/g)].some(([n]) => n === String(Math.abs(p))));
  return sale ? [ruta] : [];
}
