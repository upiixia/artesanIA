// Deja un GLB listo para la app: en metros, con la altura real, centrado y con la base en y = 0.
// Uso: npx tsx scripts/ajustar-glb.ts ENTRADA.glb SALIDA.glb ALTURA_CM
// Solo agrega un nodo que escala y mueve: la geometría y las texturas quedan intactas.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const MAXIMO_BYTES = 10 * 1024 * 1024;

// Lo que no abre bien en todos los celulares sin descargar un decodificador.
const NO_PERMITIDAS = ["KHR_draco_mesh_compression", "EXT_meshopt_compression", "EXT_texture_webp", "KHR_texture_basisu"];

type Matriz = number[]; // 4 × 4, por columnas, como en glTF
type Nodo = {
  mesh?: number; children?: number[]; name?: string;
  matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[];
};
type Gltf = {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: Nodo[];
  meshes?: { primitives: { attributes: Record<string, number> }[] }[];
  accessors?: { min?: number[]; max?: number[] }[];
  extensionsUsed?: string[];
};

function abrir(glb: Uint8Array): { json: Gltf; resto: Buffer } {
  const b = Buffer.from(glb.buffer, glb.byteOffset, glb.byteLength);
  const valido = b.length >= 20 && b.toString("latin1", 0, 4) === "glTF" && b.readUInt32LE(4) === 2
    && b.toString("latin1", 16, 20) === "JSON" && 20 + b.readUInt32LE(12) <= b.length;
  if (!valido) throw new Error("El archivo no es un GLB versión 2");
  const fin = 20 + b.readUInt32LE(12);
  return { json: JSON.parse(b.toString("utf8", 20, fin)) as Gltf, resto: b.subarray(fin) };
}

const IDENTIDAD: Matriz = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const por = (a: Matriz, b: Matriz): Matriz =>
  Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].reduce((s, k) => s + a[k * 4 + (i % 4)] * b[(i >> 2) * 4 + k], 0));

function matrizDe(n: Nodo): Matriz {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale ?? [1, 1, 1];
  const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

function medir(json: Gltf) {
  const minimo = [Infinity, Infinity, Infinity], maximo = [-Infinity, -Infinity, -Infinity];
  const visitar = (indice: number, padre: Matriz) => {
    const nodo = json.nodes![indice];
    const m = por(padre, matrizDe(nodo));
    for (const { attributes } of nodo.mesh === undefined ? [] : json.meshes![nodo.mesh].primitives) {
      const { min, max } = json.accessors![attributes.POSITION];
      if (!min || !max) throw new Error("El GLB no dice cuánto mide su geometría (faltan min y max)");
      for (let e = 0; e < 8; e++) {
        const v = [0, 1, 2].map((k) => ((e >> k) & 1 ? max[k] : min[k]));
        for (let k = 0; k < 3; k++) {
          const p = m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k];
          minimo[k] = Math.min(minimo[k], p);
          maximo[k] = Math.max(maximo[k], p);
        }
      }
    }
    for (const hijo of nodo.children ?? []) visitar(hijo, m);
  };
  for (const raiz of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visitar(raiz, IDENTIDAD);
  if (!(maximo[1] > minimo[1])) throw new Error("El GLB no tiene una pieza con altura");
  return { minimo, maximo };
}

/** Caja que ocupa la pieza, en las unidades del archivo. */
export const medirGlb = (glb: Uint8Array) => medir(abrir(glb).json);

export function ajustarGlb(glb: Uint8Array, { alturaCm }: { alturaCm: number }): Uint8Array {
  if (!(alturaCm > 0 && alturaCm <= 300)) throw new Error("La altura va en centímetros, de 1 a 300");
  const { json, resto } = abrir(glb);
  const prohibidas = NO_PERMITIDAS.filter((e) => json.extensionsUsed?.includes(e));
  if (prohibidas.length) throw new Error(`Vuelve a exportar el GLB sin ${prohibidas.join(", ")}`);

  const { minimo, maximo } = medir(json);
  const s = alturaCm / 100 / (maximo[1] - minimo[1]);
  const escena = json.scenes![json.scene ?? 0];
  json.nodes!.push({
    name: "ajuste",
    children: escena.nodes,
    scale: [s, s, s],
    translation: [(-s * (minimo[0] + maximo[0])) / 2, -s * minimo[1], (-s * (minimo[2] + maximo[2])) / 2],
  });
  escena.nodes = [json.nodes!.length - 1];

  let texto = Buffer.from(JSON.stringify(json));
  texto = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)]);
  const cabeza = Buffer.alloc(20);
  cabeza.write("glTF", 0, "latin1");
  cabeza.writeUInt32LE(2, 4);
  cabeza.writeUInt32LE(20 + texto.length + resto.length, 8);
  cabeza.writeUInt32LE(texto.length, 12);
  cabeza.write("JSON", 16, "latin1");
  const salida = Buffer.concat([cabeza, texto, resto]);
  if (salida.length >= MAXIMO_BYTES)
    throw new Error(`El GLB pesa ${(salida.length / 1024 / 1024).toFixed(1)} MB y debe pesar menos de 10 MB: reduce sus texturas a 2048 px`);
  return salida;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [entrada, salida, altura] = process.argv.slice(2);
  if (!altura) {
    console.error("Uso: npx tsx scripts/ajustar-glb.ts ENTRADA.glb SALIDA.glb ALTURA_CM");
    process.exit(1);
  }
  writeFileSync(salida, ajustarGlb(readFileSync(entrada), { alturaCm: Number(altura) }));
  console.log(`${salida} listo: ${altura} cm de alto, base en el piso`);
}
