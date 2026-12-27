// PNG sin dependencias: lo usan la revisión con visión y scripts/ver-componente.ts.
import { crc32, deflateSync } from "node:zlib";
import type { DibujoComponente } from "./interfaces.js";

const ESCALA = 8;

function trozo(tipo: string, datos: Buffer): Buffer {
  const cuerpo = Buffer.concat([Buffer.from(tipo, "latin1"), datos]);
  const largo = Buffer.alloc(4), suma = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  suma.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, suma]);
}

/** Un cuadro del componente, ampliado 8 veces y con fondo transparente. */
export function componenteAPng(c: DibujoComponente, cuadro = 0): Buffer {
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
