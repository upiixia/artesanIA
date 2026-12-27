/** Matriz de pixeles RGBA. Un `ImageData` del navegador cabe aquí tal cual. */
export type Pixeles = { readonly width: number; readonly height: number; readonly data: Uint8ClampedArray };
export type Aspecto = "materia-prima" | "silueta" | "sin-color" | "color-real";
type Rgb = readonly [r: number, g: number, b: number];

export const ALTO_ESCENA = 40;
export const ALTO_LOTE = 15;
export const COLORES = 14;
/** Lo que tarda el color en bajar por la pieza, y cada cuánto se repite: al final se queda completa un momento. */
export const BAJA_MS = 4000;
export const CICLO_MS = 6000;

const BARRO: Rgb = [178, 132, 98];
const BARRO_SOMBRA: Rgb = [139, 98, 70];
const BARRO_LUZ: Rgb = [201, 158, 124];

/** Caja que ocupa la pieza dentro de la imagen, sin el margen transparente. */
function recuadro({ width, height, data }: Pixeles) {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 128) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = y;
    }
  return x1 < 0 ? null : { x: x0, y: y0, ancho: x1 - x0 + 1, alto: y1 - y0 + 1 };
}

/** Pixeles de origen que tocan el tramo [desde, hasta), cada uno con la parte que le toca. */
function tramo(desde: number, hasta: number) {
  const partes: { i: number; peso: number }[] = [];
  for (let i = Math.floor(desde); i < Math.ceil(hasta - 1e-9); i++)
    partes.push({ i, peso: Math.min(i + 1, hasta) - Math.max(i, desde) });
  return partes;
}

type Grupo = { colores: { rgb: Rgb; veces: number }[]; media: Rgb; error: number };

function agrupar(colores: Grupo["colores"]): Grupo {
  const total = colores.reduce((s, c) => s + c.veces, 0);
  const media = [0, 1, 2].map((k) => colores.reduce((s, c) => s + c.rgb[k] * c.veces, 0) / total) as unknown as Rgb;
  const error = colores.reduce((s, c) => s + c.veces * c.rgb.reduce((e, v, k) => e + (v - media[k]) ** 2, 0), 0);
  return { colores, media, error };
}

/** Corte por la mediana: parte en dos el grupo menos parejo hasta llegar al máximo de colores. */
function paletizar(data: Uint8ClampedArray, maximo: number) {
  const cuenta = new Map<number, number>();
  const clave = (i: number) => (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) cuenta.set(clave(i), (cuenta.get(clave(i)) ?? 0) + 1);

  const grupos = [agrupar([...cuenta].map(([c, veces]) => ({ rgb: [c >> 16, (c >> 8) & 255, c & 255], veces })))];
  while (grupos.length < maximo) {
    const peor = grupos.reduce((a, b) => (b.error > a.error ? b : a));
    if (peor.colores.length < 2) break;
    const rango = (k: number) => {
      const v = peor.colores.map((c) => c.rgb[k]);
      return Math.max(...v) - Math.min(...v);
    };
    const canal = [0, 1, 2].reduce((a, b) => (rango(b) > rango(a) ? b : a));
    const orden = [...peor.colores].sort((a, b) => a.rgb[canal] - b.rgb[canal]);
    const mitad = orden.reduce((s, c) => s + c.veces, 0) / 2;
    let corte = 0;
    for (let suma = 0; corte < orden.length - 1 && suma < mitad; corte++) suma += orden[corte].veces;
    grupos.splice(grupos.indexOf(peor), 1, agrupar(orden.slice(0, corte)), agrupar(orden.slice(corte)));
  }

  const paleta = new Map<number, Rgb>();
  for (const g of grupos) for (const { rgb: [r, g2, b] } of g.colores) paleta.set((r << 16) | (g2 << 8) | b, g.media);
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) data.set(paleta.get(clave(i))!.map(Math.round), i);
}

/**
 * Convierte la imagen de la pieza (del 3D o de la foto recortada, con fondo transparente) en pixel art:
 * quita el margen, la lleva a `alto` pixeles con su proporción y la deja en 14 colores como máximo.
 * null: la imagen está vacía.
 */
export function reducir(imagen: Pixeles, alto: number = ALTO_ESCENA): Pixeles | null {
  const caja = recuadro(imagen);
  if (!caja) return null;
  const ancho = Math.max(1, Math.round((caja.ancho * alto) / caja.alto));
  const data = new Uint8ClampedArray(ancho * alto * 4);
  const columnas = Array.from({ length: ancho }, (_, x) =>
    tramo(caja.x + (x * caja.ancho) / ancho, caja.x + ((x + 1) * caja.ancho) / ancho));

  for (let y = 0; y < alto; y++) {
    const filas = tramo(caja.y + (y * caja.alto) / alto, caja.y + ((y + 1) * caja.alto) / alto);
    for (let x = 0; x < ancho; x++) {
      let r = 0, g = 0, b = 0, opaco = 0, area = 0;
      for (const fila of filas)
        for (const col of columnas[x]) {
          const i = (fila.i * imagen.width + col.i) * 4;
          const peso = fila.peso * col.peso;
          const visible = (peso * imagen.data[i + 3]) / 255; // lo transparente no ensucia el color
          r += imagen.data[i] * visible;
          g += imagen.data[i + 1] * visible;
          b += imagen.data[i + 2] * visible;
          opaco += visible;
          area += peso;
        }
      if (opaco >= area / 2) data.set([r / opaco, g / opaco, b / opaco, 255], (y * ancho + x) * 4);
    }
  }
  paletizar(data, COLORES);
  return { width: ancho, height: alto, data };
}

/** Recorre los pixeles visibles y les pone otro color; la forma no cambia. */
function recolorear(p: Pixeles, color: (x: number, y: number, i: number) => Rgb): Pixeles {
  const data = new Uint8ClampedArray(p.data.length);
  for (let i = 0; i < data.length; i += 4)
    if (p.data[i + 3]) data.set([...color((i / 4) % p.width, Math.floor(i / 4 / p.width), i), 255], i);
  return { width: p.width, height: p.height, data };
}

/** La forma en barro liso, con sombra en la orilla derecha y en la base. */
function silueta(p: Pixeles) {
  const hay = (x: number, y: number) => x < p.width && y < p.height && p.data[(y * p.width + x) * 4 + 3] > 0;
  return recolorear(p, (x, y) => (hay(x + 1, y) && hay(x, y + 1) ? BARRO : BARRO_SOMBRA));
}

/** La pieza antes de pintarse: solo su luz y su sombra, en blancos cálidos. */
const sinColor = (p: Pixeles) =>
  recolorear(p, (_x, _y, i) => {
    const brillo = (0.299 * p.data[i] + 0.587 * p.data[i + 1] + 0.114 * p.data[i + 2]) / 255;
    const v = Math.round(180 + 66 * brillo);
    return [v, v - 4, v - 14];
  });

/** Un montón de barro del ancho de la pieza, apoyado donde ella se apoya. */
function materiaPrima({ width, height }: Pixeles): Pixeles {
  const data = new Uint8ClampedArray(width * height * 4);
  const radio = width / 2;
  const alto = Math.min(height * 0.45, width * 0.6);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const dx = (x + 0.5 - radio) / radio;
      const dy = (height - y - 0.5) / alto;
      if (dx * dx + dy * dy > 1) continue;
      const luz = dy - dx; // la luz llega de arriba a la izquierda
      data.set([...(luz > 0.95 ? BARRO_LUZ : luz < -0.1 ? BARRO_SOMBRA : BARRO), 255], (y * width + x) * 4);
    }
  return { width, height, data };
}

/** Cómo se ve la pieza, ya reducida, en un momento del proceso. */
export function conAspecto(pieza: Pixeles, aspecto: Aspecto): Pixeles {
  switch (aspecto) {
    case "materia-prima": return materiaPrima(pieza);
    case "silueta": return silueta(pieza);
    case "sin-color": return sinColor(pieza);
    case "color-real": return pieza;
  }
}

function mezclar(claro: Pixeles, pieza: Pixeles, tiempoMs: number): Pixeles {
  const avance = Math.min(1, (Math.max(0, tiempoMs) % CICLO_MS) / BAJA_MS);
  const data = claro.data.slice();
  data.set(pieza.data.subarray(0, Math.floor(avance * pieza.height) * pieza.width * 4));
  return { width: pieza.width, height: pieza.height, data };
}

/** El paso de pintar: el color real baja por la pieza sin color, espera completo y vuelve a empezar. */
export const pintando = (pieza: Pixeles, tiempoMs: number) => mezclar(sinColor(pieza), pieza, tiempoMs);

/**
 * Prepara la pieza para `dibujar`: reduce la imagen una sola vez y responde con cada aspecto.
 * Con `pintando`, el color real aparece de arriba hacia abajo según el tiempo.
 */
export function crearPieza(imagen: Pixeles, opciones: { pintando?: boolean } = {}) {
  const pieza = reducir(imagen);
  const listos = new Map<Aspecto, Pixeles>();
  const ver = (p: Pixeles, aspecto: Aspecto) => {
    const listo = listos.get(aspecto) ?? conAspecto(p, aspecto);
    listos.set(aspecto, listo);
    return listo;
  };
  return (aspecto: Aspecto, tiempoMs: number): Pixeles | null => {
    if (!pieza) return null;
    if (opciones.pintando && aspecto === "color-real") return mezclar(ver(pieza, "sin-color"), pieza, tiempoMs);
    return ver(pieza, aspecto);
  };
}
