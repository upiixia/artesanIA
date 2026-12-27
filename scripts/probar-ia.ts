// Prueba real de los modelos de Claude con la jarra de la demo. Usa la red y cuesta dinero: 5 llamadas, o 1 con USO.
// Uso: npx tsx --env-file=.env scripts/probar-ia.ts [USO]
import { readFileSync } from "node:fs";
import { BIBLIOTECA } from "../biblioteca/indice.js";
import { ErrorDeIa, type Ia, type LlamadaIa } from "../server/src/ia/interfaces.js";
import { crearIa, elegirMotor } from "../server/src/ia/proveedor.js";
import { citaExiste } from "../shared/reglas/reglas.js";
import { componenteAPng } from "./ver-componente.js";

const demo = (nombre: string) => readFileSync(new URL(`../demo/${nombre}`, import.meta.url), "utf8");
const relato = demo("relato-jarra.txt").trim();
const tina = JSON.parse(demo("tina-de-esmalte.json"));
const { pasos: completos } = JSON.parse(demo("proceso-jarra.json")) as { pasos: { id: string; titulo: string; cita: string }[] };
const pasos = completos.map(({ id, titulo, cita }) => ({ id, titulo, cita }));

const PRUEBAS: Record<string, (ia: Ia) => Promise<string>> = {
  "extraer-pasos": async (ia) => {
    const r = (await ia.extraerPasos({ relato })).datos.pasos;
    return `${r.length} pasos, ${r.filter((p) => citaExiste(p.cita, relato)).length} con su frase en el relato`;
  },
  "dirigir-escenas": async (ia) => {
    const componentes = BIBLIOTECA.map(({ paleta: _p, cuadros: _c, ...resto }) => resto);
    const { escenas } = (await ia.dirigirEscenas({ pasos, componentes })).datos;
    const existe = new Set(BIBLIOTECA.map((c) => c.slug));
    const usados = escenas.flatMap(({ escena: e }) => [e.fondo, ...e.capas.map((c) => c.componente), ...e.faltantes.map((f) => f.sustituto)]);
    return `${escenas.length} escenas para ${pasos.length} pasos; dibujos que no existen: ${usados.filter((s) => !existe.has(s)).join(", ") || "ninguno"}`;
  },
  "dibujar-componente": async (ia) => {
    const { slug, tipo, descripcion, ancho, alto } = tina;
    const ejemplos = BIBLIOTECA.filter((c) => c.tipo === "herramienta").slice(0, 2);
    const { datos } = await ia.dibujarComponente({ slug, tipo, descripcion, ancho, alto, ejemplos });
    return `\n${datos.cuadros[0].join("\n")}`;
  },
  "revisar-dibujo": async (ia) =>
    JSON.stringify((await ia.revisarDibujo({ png: componenteAPng(tina), descripcion: tina.descripcion })).datos),
  "reconocer-paso": async (ia) =>
    JSON.stringify((await ia.reconocerPaso({ aviso: "ya metí las jarras al horno por primera vez", pasos })).datos),
};

const motor = elegirMotor(process.env);
const [uso] = process.argv.slice(2);
if (motor.grabado) {
  console.error("Falta IA_API_KEY, o DEMO_MODE está en 1: no se llamó a Claude.");
  process.exitCode = 1;
} else if (uso && !PRUEBAS[uso]) {
  console.error(`No existe "${uso}". Usos: ${Object.keys(PRUEBAS).join(", ")}`);
  process.exitCode = 1;
} else {
  let fila: LlamadaIa | undefined;
  const ia = crearIa({ motor, registrar: async (f) => void (fila = f) });
  for (const nombre of uso ? [uso] : Object.keys(PRUEBAS)) {
    let resultado: string;
    try {
      resultado = `BIEN · ${await PRUEBAS[nombre](ia)}`;
    } catch (e) {
      process.exitCode = 1;
      const causa = e instanceof ErrorDeIa && e.cause instanceof Error ? ` (${e.cause.message})` : "";
      resultado = `FALLA · ${e instanceof Error ? e.message : e}${causa}`;
    }
    console.log(`${nombre} · ${fila?.modelo} · ${fila?.ms} ms · ${fila?.tokens ?? "?"} tokens · ${resultado}`);
  }
}
