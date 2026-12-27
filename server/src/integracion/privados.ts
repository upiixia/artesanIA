/** Los números de un texto, sin separador de miles ni decimales: "$43,219.00" es 43219. Una coma o un punto sueltos no unen nada. */
const NUMERO = /(?<![\d.,:])\d{1,3}(?:([,. \u00a0\u202f])\d{3}(?:\1\d{3})*)(?!\d)|\d+/g;

function numerosDe(texto: string): Set<string> {
  const juntos = [...texto.matchAll(NUMERO)].map(([n]) => n.replace(/\D/g, ""));
  const sueltos = [...texto.matchAll(/\d+/g)].map(([n]) => n);
  return new Set([...juntos, ...sueltos]);
}

/** Las rutas de un JSON donde sale alguno de los datos privados, se llame como se llame el campo. */
export function dondeSale(json: unknown, privados: (string | number)[], ruta = ""): string[] {
  if (json !== null && typeof json === "object")
    return Object.entries(json).flatMap(([campo, valor]) => dondeSale(valor, privados, ruta ? `${ruta}.${campo}` : campo));
  const texto = String(json);
  const numeros = numerosDe(texto);
  const sale = privados.some((p) => (typeof p === "string" ? texto.includes(p) : numeros.has(String(Math.abs(p)))));
  return sale ? [ruta] : [];
}

/** Los campos de un JSON, una vez cada uno y en orden. Los elementos de una lista cuentan como el mismo: `piezas[].id`. */
export function camposDe(json: unknown): string[] {
  const campos = new Set<string>();
  const recorrer = (valor: unknown, ruta: string) => {
    if (Array.isArray(valor) && valor.length) valor.forEach((v) => recorrer(v, `${ruta}[]`));
    else if (valor !== null && typeof valor === "object" && !Array.isArray(valor))
      for (const [campo, v] of Object.entries(valor)) recorrer(v, ruta ? `${ruta}.${campo}` : campo);
    else campos.add(ruta);
  };
  recorrer(json, "");
  return [...campos].sort();
}
