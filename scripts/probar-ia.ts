// Prueba real de los modelos de Claude con la jarra de la demo. Usa la red y cuesta dinero: 6 llamadas; con USO, 1 o 2.
// BIEN y FALLA son reglas contadas; si el dibujo se ve bien lo decide una persona, por eso se imprime.
// Uso: npx tsx --env-file=.env scripts/probar-ia.ts [USO]
import { readFileSync } from "node:fs";
import { BIBLIOTECA } from "../biblioteca/indice.js";
import { ErrorDeIa, type Ia, type LlamadaIa, type Uso } from "../server/src/ia/interfaces.js";
import { MODELO_GRABADO } from "../server/src/ia/fakes.js";
import { crearIa, elegirMotor } from "../server/src/ia/proveedor.js";
import { citaExiste } from "../shared/reglas/reglas.js";
import { componenteAPng } from "./ver-componente.js";

const demo = (nombre: string) => readFileSync(new URL(`../demo/${nombre}`, import.meta.url), "utf8");
const relato = demo("relato-jarra.txt").trim();
const tina = JSON.parse(demo("tina-de-esmalte.json"));
const { pasos: completos } = JSON.parse(demo("proceso-jarra.json")) as { pasos: { id: string; titulo: string; cita: string }[] };
const pasos = completos.map(({ id, titulo, cita }) => ({ id, titulo, cita }));

type Resultado = { bien: boolean; detalle: string };
const PRUEBAS: Record<Exclude<Uso, "transcribir">, (ia: Ia) => Promise<Resultado>> = {
  "extraer-pasos": async (ia) => {
    const r = (await ia.extraerPasos({ relato })).datos.pasos;
    const conFrase = r.filter((p) => citaExiste(p.cita, relato)).length;
    return { bien: conFrase === r.length, detalle: `${r.length} pasos, ${conFrase} con su frase en el relato` };
  },
  "dirigir-escenas": async (ia) => {
    const componentes = BIBLIOTECA.map(({ paleta: _, cuadros, ...resto }) => ({ ...resto, numeroDeCuadros: cuadros.length }));
    const { escenas } = (await ia.dirigirEscenas({ pasos, componentes })).datos;
    const existe = new Set(BIBLIOTECA.map((c) => c.slug));
    const usados = escenas.flatMap(({ escena: e }) => [e.fondo, ...e.capas.map((c) => c.componente), ...e.faltantes.map((f) => f.sustituto)]);
    const inventados = usados.filter((s) => !existe.has(s));
    return {
      bien: inventados.length === 0,
      detalle: `${escenas.length} escenas para ${pasos.length} pasos; dibujos que no existen: ${inventados.join(", ") || "ninguno"}`,
    };
  },
  "dibujar-componente": async (ia) => {
    const { slug, tipo, descripcion, ancho, alto } = tina;
    const ejemplos = BIBLIOTECA.filter((c) => c.tipo === "herramienta").slice(0, 2);
    const { datos } = await ia.dibujarComponente({ slug, tipo, descripcion, ancho, alto, ejemplos });
    const bien = datos.slug === slug && datos.tipo === tipo && datos.ancho === ancho && datos.alto === alto;
    return { bien, detalle: `${datos.slug}, ${datos.ancho}x${datos.alto}\n${datos.cuadros[0].join("\n")}` };
  },
  // También con una descripción falsa: si contesta que coincide, está leyendo la descripción y no el dibujo.
  "revisar-dibujo": async (ia) => {
    const png = componenteAPng(tina);
    const cierta = (await ia.revisarDibujo({ png, descripcion: tina.descripcion })).datos;
    const falsa = (await ia.revisarDibujo({ png, descripcion: "Pincel delgado de pelo de perro" })).datos;
    return { bien: cierta.coincide && !falsa.coincide, detalle: JSON.stringify({ cierta, falsa }) };
  },
  "reconocer-paso": async (ia) => {
    const { pasoId } = (await ia.reconocerPaso({ aviso: "ya metí las jarras al horno por primera vez", pasos })).datos;
    return { bien: pasoId === "primera-quema", detalle: String(pasoId) };
  },
};

const motor = elegirMotor(process.env);
const pedido = process.argv[2];
const usos = (Object.keys(PRUEBAS) as (keyof typeof PRUEBAS)[]).filter((u) => !pedido || u === pedido);
if (motor.grabado) {
  console.error("Falta IA_API_KEY, o DEMO_MODE está en 1: no se llamó a Claude.");
  process.exitCode = 1;
} else if (!usos.length) {
  console.error(`No existe "${pedido}". Usos: ${Object.keys(PRUEBAS).join(", ")}`);
  process.exitCode = 1;
} else {
  let filas: LlamadaIa[] = [];
  const ia = crearIa({ motor, registrar: async (f) => void filas.push(f) });
  for (const nombre of usos) {
    let resultado: string;
    filas = [];
    try {
      if (motor.modelo(nombre) === MODELO_GRABADO) throw new Error("no tiene modelo: contestaría una grabación");
      const { bien, detalle } = await PRUEBAS[nombre](ia);
      if (!bien) process.exitCode = 1;
      resultado = `${bien ? "BIEN" : "FALLA"} · ${detalle}`;
    } catch (e) {
      process.exitCode = 1;
      const causa = e instanceof ErrorDeIa && e.cause ? ` (${e.cause instanceof Error ? e.cause.message : e.cause})` : "";
      resultado = `FALLA · ${e instanceof Error ? e.message : e}${causa}`;
    }
    const medidas = filas.map((f) => `${f.ms} ms, ${f.tokens ?? "?"} tokens`).join(" + ");
    console.log(`${nombre} · ${motor.modelo(nombre)} · ${medidas} · ${resultado}`);
  }
}
