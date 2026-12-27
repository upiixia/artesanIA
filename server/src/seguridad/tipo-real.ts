export type TipoReal = { clase: "imagen" | "audio"; mime: string };

const imagen = (mime: string): TipoReal => ({ clase: "imagen", mime });
const audio = (mime: string): TipoReal => ({ clase: "audio", mime });

const MARCAS_HEIC = ["heic", "heix", "mif1"];
const MARCAS_MP4 = ["M4A ", "M4B ", "isom", "iso2", "iso5", "iso6", "mp41", "mp42", "dash"];

/**
 * Reconoce una imagen o un audio por sus primeros bytes; ni el nombre ni el tipo declarado cuentan.
 * null: no es ninguno de los dos. WebM y MP4 son cajas que también pueden traer video: aquí se
 * aceptan como audio, porque así graban la voz los navegadores.
 */
export function tipoReal(archivo: Uint8Array): TipoReal | null {
  const empieza = (...bytes: number[]) => bytes.every((b, i) => archivo[i] === b);
  const texto = (desde: number, hasta: number) => String.fromCharCode(...archivo.subarray(desde, hasta));

  if (empieza(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return imagen("image/png");
  if (empieza(0xff, 0xd8, 0xff)) return imagen("image/jpeg");
  if (["GIF87a", "GIF89a"].includes(texto(0, 6))) return imagen("image/gif");
  if (texto(0, 4) === "RIFF") {
    const formato = texto(8, 12);
    if (formato === "WEBP") return imagen("image/webp");
    return formato === "WAVE" ? audio("audio/wav") : null;
  }
  if (texto(4, 8) === "ftyp") {
    const marca = texto(8, 12);
    if (MARCAS_HEIC.includes(marca)) return imagen("image/heic");
    return MARCAS_MP4.includes(marca) ? audio("audio/mp4") : null;
  }
  if (texto(0, 4) === "OggS") return audio("audio/ogg");
  if (empieza(0x1a, 0x45, 0xdf, 0xa3)) return audio("audio/webm");
  if (texto(0, 3) === "ID3") return audio("audio/mpeg");
  // Sin etiqueta ID3, el audio empieza directo con la marca de cuadro: 11 bits en 1 y luego la capa.
  if (archivo[0] === 0xff && (archivo[1] & 0xf6) === 0xf0) return audio("audio/aac");
  if (archivo[0] === 0xff && (archivo[1] & 0xe6) === 0xe2) return audio("audio/mpeg");
  return null;
}
