// Ilustración en pixeles del taller (design lock). Cuadrícula de 480 x 270: el triple de la escena de C4.
// Es propia de la landing y de las pantallas bloqueadas; no es el motor de escenas (web/src/lib/motor, 176 x 112).
// Todo se pinta a mano con formas simples y luz desde la ventana (arriba a la izquierda). Sin degradados.

export const ANCHO = 480;
export const ALTO = 270;

type RGB = readonly [number, number, number];

const aRgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// Paleta corta de materiales: cal, madera, barro crudo, barro bizcochado, esmalte, cobalto, luz de horno, planta.
export const P = {
  cal: "#efe2c6", cal2: "#e6d5b2", zocalo: "#d8b58a",
  ventana: "#fff1c2", ventana2: "#ffe39a", marco: "#8a5a36", luz: "#f2a33a",
  madera: "#c98f5e", madera2: "#d9a574", veta: "#a86f3e", madera3: "#8a5a36",
  piso: "#b98b5a", piso2: "#a57648", sombra: "#5c3d26",
  crudo: "#e6c49a", crudo2: "#cfa56f", crudo3: "#a87a4c", contorno: "#3d2716", hueco: "#4a2e1a",
  bizcocho: "#f7e6cc", bizcocho2: "#e8cba4", bizcocho3: "#c9a57a",
  esmalte: "#fbf8f1", azul: "#2446c8", azul2: "#1a3399", azulL: "#6f8fe6",
  terracota: "#b8643a", terracota2: "#9a4d2e", hoja: "#3f7d4e", hoja2: "#5fa06a", hoja3: "#2e5e3a",
  horno: "#a6523a", horno2: "#8a3f2b", boca: "#1e1714", ladrillo: "#b8643a",
  metal: "#7a7266", metal2: "#a39a8a", agua: "#9ec6e8", agua2: "#c9e4f5",
  tela: "#e6dcc8", tela2: "#c9bda3", pelo: "#6b4a2e",
} as const;

function hash(x: number, y: number) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) % 100;
}

export class Lienzo {
  readonly d: Uint8ClampedArray;
  constructor(d?: Uint8ClampedArray) {
    this.d = d ?? new Uint8ClampedArray(ANCHO * ALTO * 4);
  }
  p(x: number, y: number, c: string | RGB) {
    if (x < 0 || y < 0 || x >= ANCHO || y >= ALTO) return;
    const r = typeof c === "string" ? aRgb(c) : c;
    const i = (y * ANCHO + x) * 4;
    this.d[i] = r[0]; this.d[i + 1] = r[1]; this.d[i + 2] = r[2]; this.d[i + 3] = 255;
  }
  /** Mezcla con transparencia en pasos (no degradado): sirve para la luz de la ventana. */
  mezcla(x: number, y: number, c: string, a: number) {
    if (x < 0 || y < 0 || x >= ANCHO || y >= ALTO) return;
    const r = aRgb(c), i = (y * ANCHO + x) * 4;
    this.d[i] += (r[0] - this.d[i]) * a;
    this.d[i + 1] += (r[1] - this.d[i + 1]) * a;
    this.d[i + 2] += (r[2] - this.d[i + 2]) * a;
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.p(i, j, c);
  }
  /** Elipse con sombreado: el color depende de la posición normalizada (-1..1) dentro de la forma. */
  elipse(cx: number, cy: number, rx: number, ry: number, color: (nx: number, ny: number) => string | null) {
    for (let j = Math.floor(cy - ry) - 1; j <= Math.ceil(cy + ry) + 1; j++)
      for (let i = Math.floor(cx - rx) - 1; i <= Math.ceil(cx + rx) + 1; i++) {
        const nx = (i + 0.5 - cx) / rx, ny = (j + 0.5 - cy) / ry;
        if (nx * nx + ny * ny > 1) continue;
        const c = color(nx, ny);
        if (c) this.p(i, j, c);
      }
  }
  linea(x0: number, y0: number, x1: number, y1: number, c: string) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) this.p(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), c);
  }
  /** Polígono por punto dentro (relleno sin antialias). */
  poligono(pts: [number, number][], color: (x: number, y: number) => string | null) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    for (let j = Math.min(...ys); j <= Math.max(...ys); j++)
      for (let i = Math.min(...xs); i <= Math.max(...xs); i++) {
        let dentro = false;
        for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
          const [xa, ya] = pts[a], [xb, yb] = pts[b];
          if (ya > j + 0.5 !== yb > j + 0.5 && i + 0.5 < ((xb - xa) * (j + 0.5 - ya)) / (yb - ya) + xa) dentro = !dentro;
        }
        if (!dentro) continue;
        const c = color(i, j);
        if (c) this.p(i, j, c);
      }
  }
}

// Perfil de una jarra: radio (en pixeles) en cada fracción de su altura. 0 = boca, 1 = pie.
type Perfil = readonly (readonly [number, number])[];
const PERFIL_JARRA: Perfil = [[0, 9], [0.05, 11], [0.14, 12], [0.22, 11], [0.34, 16], [0.5, 22], [0.66, 23], [0.8, 19], [0.92, 14], [1, 13]];

function radioEn(perfil: Perfil, t: number) {
  for (let i = 0; i < perfil.length - 1; i++) {
    const [t0, r0] = perfil[i], [t1, r1] = perfil[i + 1];
    if (t >= t0 && t <= t1) return r0 + ((r1 - r0) * (t - t0)) / (t1 - t0);
  }
  return perfil[perfil.length - 1][1];
}

type Esmaltado = { hi: string; mid: string; mid2: string; low: string; borde: string; boca: string; banda?: string };
export const ESTADOS: Record<"crudo" | "bizcochado" | "azul", Esmaltado> = {
  crudo: { hi: P.crudo, mid: P.crudo, mid2: P.crudo2, low: P.crudo3, borde: P.contorno, boca: P.hueco },
  bizcochado: { hi: P.bizcocho, mid: P.bizcocho2, mid2: P.bizcocho2, low: P.bizcocho3, borde: P.contorno, boca: P.hueco },
  azul: { hi: P.azulL, mid: P.azul, mid2: P.azul, low: P.azul2, borde: P.azul2, boca: P.azul2, banda: P.esmalte },
};

/** Jarra de torno: cilindro sombreado con luz de la ventana, borde, boca y las marcas de los dedos. */
export function jarra(L: Lienzo, cx: number, base: number, alto: number, e: Esmaltado, marcas = false) {
  const top = base - alto;
  for (let py = 0; py <= alto; py++) {
    const t = py / alto;
    const r = radioEn(PERFIL_JARRA, t) * (alto / 84);
    const y = top + py;
    for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
      if (Math.abs(dx) > r) continue;
      const x = cx + dx;
      const nx = dx / (r + 0.5);
      let c: string;
      if (Math.abs(dx) >= r - 0.9 || py === alto) c = e.borde;
      else if (py <= 2 && Math.abs(dx) <= r * 0.55) c = e.boca;
      else if (e.banda && py > alto * 0.46 && py < alto * 0.52) c = e.banda;
      else c = nx < -0.55 ? e.hi : nx < -0.1 ? e.mid : nx < 0.45 ? e.mid2 : e.low;
      if (c !== e.borde && c !== e.boca && hash(x, y) < 3) c = e.low; // granito del barro
      L.p(x, y, c);
    }
  }
  if (marcas) {
    // huellas de dedos del maestro: pequeños arcos más oscuros en el lado sombreado
    for (const [dx, dy] of [[6, 0.3], [9, 0.45], [4, 0.6]] as const) {
      const y = Math.round(top + alto * dy), x = cx + Math.round(dx * (alto / 84));
      L.p(x, y, P.crudo3); L.p(x + 1, y - 1, P.crudo3); L.p(x + 2, y, P.crudo3);
    }
  }
}

/** Fondo fijo: pared de cal, ventana con marco, repisa, piezas, torno, horno apagado y piso. */
export function pintarFondo(L: Lienzo) {
  // pared de cal con textura suave de revoque
  // cal aplicada con brocha: franjas horizontales cortas y un poco más oscuras
  for (let y = 0; y < 232; y++) for (let x = 0; x < ANCHO; x++) L.p(x, y, (y % 17 === 5 && hash(x >> 4, y) < 40) ? P.cal2 : P.cal);
  L.rect(0, 146, ANCHO, 14, P.zocalo); // zócalo de barro
  L.rect(0, 146, ANCHO, 2, P.piso2);

  // ventana: marco de madera y dos hojas con luz clara
  L.rect(36, 20, 120, 96, P.marco);
  L.rect(41, 25, 110, 86, P.ventana);
  L.rect(41, 25, 55, 86, P.ventana2);
  L.rect(94, 25, 3, 86, P.marco);
  L.rect(41, 65, 110, 3, P.marco);
  L.rect(40, 112, 122, 4, P.madera2); // alféizar
  // reflejo de vidrio: dos líneas claras y la sombra del marco sobre la cal, a la derecha y bajo el alféizar
  L.rect(44, 28, 44, 2, "#fffdf2");
  L.rect(44, 35, 22, 1, "#fffdf2");
  L.rect(156, 20, 3, 97, P.cal2);
  L.rect(44, 116, 116, 3, P.cal2);
  // maceta pequeña en el alféizar, con dos hojas y el sol de la ventana detrás
  L.rect(133, 103, 12, 2, P.terracota2);
  L.rect(134, 105, 10, 7, P.terracota);
  L.rect(134, 105, 3, 7, "#c9784a");
  L.linea(139, 103, 136, 94, P.hoja2);
  L.linea(139, 103, 143, 95, P.hoja);
  L.elipse(135, 93, 2, 2, () => P.hoja2);
  L.elipse(144, 94, 2, 2, () => P.hoja);

  // mensula de madera y repisa
  L.rect(196, 150, 280, 8, P.madera);
  L.rect(196, 150, 280, 2, P.madera2);
  for (let x = 196; x < 476; x += 14) L.linea(x, 152, x + 6, 156, P.veta);
  for (const bx of [208, 452]) {
    L.linea(bx, 158, bx + 14, 158, P.madera3);
    for (let k = 0; k < 14; k++) L.linea(bx + k, 158, bx, 158 + 16 - k, P.madera3);
  }

  // horno de leña apagado, al fondo a la derecha: ladrillo con juntas y boca oscura
  // (empieza debajo de la repisa: nada tapa las jarras)
  L.rect(352, 164, 120, 68, P.horno);
  for (let y = 164; y < 232; y += 6) L.linea(352, y, 471, y, P.horno2);
  for (let x = 352; x < 472; x += 12) L.linea(x, 164, x, 232, P.horno2);
  L.rect(352, 164, 120, 2, P.horno2);
  L.rect(386, 186, 52, 40, P.boca); // boca fría
  L.rect(384, 184, 56, 3, P.horno2);
  L.rect(386, 224, 52, 4, P.horno2); // parrilla
  L.rect(394, 214, 36, 3, P.metal); // leños sin prender

  // piso de tablas
  L.rect(0, 232, ANCHO, 38, P.piso);
  for (let y = 240; y < ALTO; y += 9) L.linea(0, y, ANCHO, y, P.piso2);
  for (let x = 0; x < ANCHO; x += 34) L.linea(x, 232, x - 14, ALTO, P.piso2);
  L.rect(0, 232, ANCHO, 2, P.sombra);

  // tablero de herramientas en la pared: madera con agujeros, paletas y alambres colgados
  L.rect(186, 30, 86, 62, P.madera3);
  L.rect(188, 32, 82, 58, P.madera2);
  for (let y = 36; y < 88; y += 8) for (let x = 192; x < 268; x += 8) L.p(x, y, P.madera3);
  L.rect(196, 40, 3, 28, P.madera3); L.rect(194, 66, 7, 5, P.madera); // paleta de madera
  L.rect(212, 40, 2, 24, P.metal2); L.rect(209, 62, 8, 3, P.metal); // raspador de alambre
  L.rect(230, 38, 4, 30, P.madera3); L.rect(227, 36, 10, 6, P.madera); // mango de madera
  L.rect(244, 42, 14, 18, P.bizcocho); L.rect(244, 42, 14, 1, P.bizcocho3); // hoja de anotaciones
  L.rect(247, 48, 8, 1, P.azulL); L.rect(247, 52, 6, 1, P.azulL); L.rect(248, 56, 2, 2, P.terracota);
  // planta de cola en la repisa, a la derecha, en maceta de barro
  L.rect(444, 134, 18, 3, P.terracota2);
  L.rect(445, 137, 16, 12, P.terracota);
  L.rect(445, 137, 3, 12, "#c9784a");
  L.elipse(449, 130, 3, 4, (nx) => (nx < 0 ? P.hoja2 : P.hoja));
  L.elipse(457, 128, 3, 5, (nx) => (nx < 0 ? P.hoja2 : P.hoja3));
  L.elipse(453, 124, 2, 3, () => P.hoja);
  // planta en el piso, junto al horno
  L.rect(332, 242, 12, 10, P.terracota);
  L.rect(331, 241, 14, 2, P.terracota2);
  L.linea(338, 241, 334, 228, P.hoja3);
  L.linea(338, 241, 342, 230, P.hoja);
  L.elipse(334, 228, 2, 2, () => P.hoja2);
  L.elipse(342, 230, 2, 2, () => P.hoja2);

  // jarras en la repisa: dos bizcochadas atrás, la de barro crudo al frente y la azul ya pintada
  jarra(L, 246, 150, 56, ESTADOS.bizcochado);
  jarra(L, 372, 150, 48, ESTADOS.bizcochado);
  jarra(L, 418, 150, 50, ESTADOS.azul); // la azul terminada queda al fondo y chica
  jarra(L, 306, 150, 84, ESTADOS.crudo, true); // la tuya: barro crudo secando a la sombra, al centro
  // sombra de contacto bajo cada jarra, sobre la repisa
  for (const [x, r] of [[246, 14], [372, 12], [418, 12], [306, 22]] as const) L.rect(x - r, 151, r * 2, 1, P.madera3);
  // esponja y herramienta de metal junto a la jarra cruda
  L.rect(262, 144, 8, 6, "#e0b848");
  L.rect(262, 144, 8, 1, "#b8912f");
  L.linea(336, 150, 342, 142, P.metal2);
  L.p(342, 141, P.metal);
  // taza pequeña de barro crudo
  L.elipse(224, 146, 7, 4, (nx) => (nx < -0.3 ? P.crudo : P.crudo2));
  L.rect(217, 146, 14, 5, P.crudo2);

  // torno: disco de madera oscura y pieza de barro húmedo encima
  // mesa del torno: cabeza de madera, cuerpo con sombra y pie
  L.elipse(150, 240, 34, 7, (nx, ny) => (ny < -0.3 ? P.madera2 : nx < -0.4 ? P.madera : P.madera3));
  L.rect(136, 247, 28, 20, P.madera3);
  L.rect(136, 247, 4, 20, P.madera);
  L.rect(136, 265, 28, 3, P.sombra);
  L.elipse(150, 268, 22, 3, () => P.sombra);
  // pieza húmeda en el centro, con las marcas de dedos
  L.elipse(150, 234, 11, 6, (nx) => (nx < -0.2 ? P.crudo : P.crudo2));
  L.linea(143, 234, 157, 234, P.crudo3);
  L.linea(146, 231, 154, 231, P.crudo3);
  // barro salpicado alrededor del torno
  for (const [x, y] of [[128, 244], [170, 238], [166, 250], [131, 256]] as const) L.rect(x, y, 2, 2, P.crudo2);
  L.linea(168, 236, 176, 226, P.metal2); // raspador clavado en el banco
  L.rect(172, 242, 6, 8, P.tela); // trapo usado sobre la mesa
  L.rect(172, 249, 6, 2, P.tela2);

  // bote de pinceles: cilindro con pinceles (cobalto en la punta)
  L.rect(26, 200, 26, 34, P.metal2);
  L.rect(26, 200, 4, 34, P.metal);
  for (const [x, c] of [[32, P.pelo], [38, P.pelo], [44, P.pelo]] as const) {
    L.linea(x, 200, x + 2, 186, c);
    L.p(x + 2, 185, P.azul); L.p(x + 3, 185, P.azul); L.p(x + 2, 184, P.azul);
  }

  // cubeta con agua y trapo colgando del borde
  L.rect(180, 214, 34, 26, P.madera);
  L.rect(180, 214, 34, 2, P.madera3);
  L.elipse(197, 214, 15, 3, (nx) => (nx < 0 ? P.agua2 : P.agua));
  L.rect(208, 214, 8, 10, P.tela);
  L.rect(208, 223, 8, 2, P.tela2);

  // costal de barro: saco con pliegues y boca atada
  L.elipse(296, 226, 26, 15, (nx, ny) => (nx < -0.35 ? "#c4a57e" : ny > 0.4 ? "#8e7050" : "#b59a74"));
  for (const x of [280, 292, 304]) L.linea(x, 214, x - 3, 238, "#8e7050");
  L.rect(286, 208, 20, 5, P.madera3);

  // delantal azul colgado de un clavo en la pared
  // delantal colgado en el muro libre: tirantes al clavo, peto, bolsa y barro seco
  L.rect(448, 42, 3, 2, P.pelo);
  L.linea(446, 44, 448, 58, P.pelo);
  L.linea(452, 44, 450, 58, P.pelo);
  L.poligono([[444, 56], [456, 56], [466, 56], [468, 100], [442, 100]], (x, y) => (x > 462 || y > 96 ? P.azul2 : P.azul));
  L.rect(444, 60, 22, 1, P.azul2); // cintura
  L.rect(448, 78, 12, 10, P.azul2); // bolsa
  L.rect(449, 78, 10, 1, P.azulL);
  L.rect(452, 66, 2, 2, P.crudo3); // barro seco
  L.rect(458, 90, 2, 1, P.crudo3);

  // maceta de barro con la planta (las hojas se mueven aparte)
  L.poligono([[52, 228], [76, 228], [72, 252], [56, 252]], (x) => (x < 60 ? P.terracota : P.terracota2));
  L.rect(50, 224, 28, 4, P.terracota2);
  L.linea(64, 224, 64, 196, P.hoja3);
  L.linea(64, 210, 58, 202, P.hoja3);
  L.linea(64, 204, 70, 196, P.hoja3);

  // manchas de barro en el piso y el borde de la repisa
  for (const [x, y] of [[126, 260], [168, 264], [182, 258], [330, 252], [116, 240]] as const) L.rect(x, y, 2, 2, P.crudo2);
  L.rect(330, 146, 2, 3, P.crudo2);
  L.rect(262, 149, 2, 2, P.crudo2); // huella de mano en el borde
}

/** Lo que se mueve: polvo en el rayo de luz, hojas de la planta y el torno girando. */
export function pintarVida(L: Lienzo, t: number) {
  // rayo de luz desde la ventana (pasos de transparencia, no degradado)
  L.poligono([[41, 111], [150, 111], [244, 232], [120, 232]], (x, y) => {
    L.mezcla(x, y, P.luz, 0.12);
    return null;
  });
  // polvo flotando dentro del rayo
  for (let k = 0; k < 26; k++) {
    const s = (k * 37) % 100;
    const x = 60 + ((s * 1.7 + t * (3 + (k % 4))) % 170);
    const y = 40 + ((k * 29 + Math.sin(t * 0.7 + k) * 6) % 190);
    if (y > 110 && x > 100 + (y - 110) * 0.3 && x < 180 + (y - 110) * 0.6) L.p(Math.round(x), Math.round(y), P.ventana);
  }
  // hojas de la planta moviéndose con la corriente
  const dx = Math.round(Math.sin(t * 1.1) * 2);
  for (const [x, y, rx, ry, c] of [[66, 196, 6, 3, P.hoja], [58, 200, 5, 2, P.hoja2], [72, 200, 5, 2, P.hoja2], [64, 190, 4, 2, P.hoja]] as const) {
    L.elipse(x + dx, y, rx, ry, (nx) => (nx < 0 ? c : P.hoja3));
  }
  // torno: una marca que da la vuelta en el borde del disco
  const a = t * 2.2;
  L.p(Math.round(150 + Math.cos(a) * 44), Math.round(246 + Math.sin(a) * 10), P.sombra);
  L.p(Math.round(150 + Math.cos(a) * 44), Math.round(245 + Math.sin(a) * 10), P.madera2);
  // humo: no hay; el horno está frío
}

/** Una imagen fija (sin movimiento) y su versión animada; el fondo se pinta una sola vez. */
export function crearTaller() {
  const fondo = new Lienzo();
  pintarFondo(fondo);
  return {
    cuadro(t: number): Uint8ClampedArray {
      const L = new Lienzo(new Uint8ClampedArray(fondo.d));
      pintarVida(L, t);
      return L.d;
    },
  };
}
