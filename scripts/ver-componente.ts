// Convierte un componente de la biblioteca en PNG, para revisar el dibujo sin abrir la app.
// Uso: npx tsx scripts/ver-componente.ts SLUG [CUADRO] [ARCHIVO.png]
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { BIBLIOTECA } from "../biblioteca/indice.js";
import { componenteAPng } from "../server/src/ia/png.js";

export { componenteAPng };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [slug, cuadro = "0", archivo = `${slug}.png`] = process.argv.slice(2);
  const componente = BIBLIOTECA.find((c) => c.slug === slug);
  if (!componente) {
    console.error(`Uso: npx tsx scripts/ver-componente.ts SLUG [CUADRO] [ARCHIVO.png]\nHay: ${BIBLIOTECA.map((c) => c.slug).join(", ")}`);
    process.exit(1);
  }
  writeFileSync(archivo, componenteAPng(componente, Number(cuadro)));
  console.log(`${archivo} · ${componente.descripcion}`);
}
