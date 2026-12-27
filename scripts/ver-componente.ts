// Convierte un componente de la biblioteca en PNG, para revisar el dibujo sin abrir la app.
// Uso: npx tsx scripts/ver-componente.ts SLUG [CUADRO] [ARCHIVO.png]
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { BIBLIOTECA, type Componente } from "../biblioteca/indice.js";

const ESCALA = 8;

function trozo(tipo: string, datos: Buffer): Buffer {
  const cuerpo = Buffer.concat([Buffer.from(tipo, "latin1"), datos]);
  const largo = Buffer.alloc(4), suma = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  suma.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, suma]);
}

/** Un cuadro del componente, ampliado 8 veces y con fondo transparente. */
export function componenteAPng(c: Componente, cuadro = 0): Buffer {
  const renglones = c.cuadros[cuadro];
  if (!renglones) throw new Error(`${c.slug} no tiene el cuadro ${cuadro}: van de 0 a ${c.cuadros.length - 1}`);
  const paleta = c.paleta.map((color) => Buffer.from(`${color.slice(1)}ff`, "hex"));
  const nada = Buffer.alloc(4);
  const filas = renglones.flatMap((renglon) => {
    const pixeles = [...renglon].flatMap((p) => Array<Buffer>(ESCALA).fill(p === "." ? nada : paleta[parseInt(p, 12)]));
    return Array<Buffer>(ESCALA).fill(Buffer.concat([Buffer.alloc(1), ...pixeles]));
  });
  const cabeza = Buffer.alloc(13);
  cabeza.writeUInt32BE(c.ancho * ESCALA, 0);
  cabeza.writeUInt32BE(c.alto * ESCALA, 4);
  cabeza.set([8, 6], 8); // 8 bits por canal, RGBA
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    trozo("IHDR", cabeza),
    trozo("IDAT", deflateSync(Buffer.concat(filas))),
    trozo("IEND", Buffer.alloc(0)),
  ]);
}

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
