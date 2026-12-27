import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { z } from "zod";
import {
  EntradaSchema,
  FuenteSchema,
  type EntradaFuentes,
  type Fuente,
  type RespuestaFuentes,
} from "./esquemas.js";
import type { Fuentes } from "./fuentes.js";

const URL_MCP = "https://mcp.tavily.com/mcp/";
const TIEMPO_MAXIMO_MS = 10_000;
const MAXIMO_RESULTADOS = 5;
const LARGO_EXTRACTO = 500;

export interface ClienteMcp {
  llamarHerramienta(nombre: string, argumentos: Record<string, unknown>): Promise<unknown>;
  cerrar(): Promise<void>;
}

export type OpcionesTavily = {
  apiKey: string;
  crearCliente?: (apiKey: string) => Promise<ClienteMcp>;
  tiempoMaximoMs?: number;
};

// La llave va solo en el encabezado Authorization; nunca en la dirección (quedaría en los registros).
export function configuracionTransporte(apiKey: string) {
  return {
    url: URL_MCP,
    opciones: { requestInit: { headers: { Authorization: `Bearer ${apiKey}` } } },
  };
}

async function crearClienteReal(apiKey: string): Promise<ClienteMcp> {
  const { url, opciones } = configuracionTransporte(apiKey);
  const cliente = new Client({ name: "artesania", version: "0.0.1" });
  await cliente.connect(new StreamableHTTPClientTransport(new URL(url), opciones));
  return {
    llamarHerramienta: (nombre, argumentos) => cliente.callTool({ name: nombre, arguments: argumentos }),
    cerrar: () => cliente.close(),
  };
}

const RespuestaMcpSchema = z.object({
  content: z.array(z.object({ type: z.literal("text"), text: z.string() })),
});

// Cada resultado se valida aparte: uno sin url o con url inválida no tumba a los demás.
const ResultadoJsonSchema = z.object({ title: z.string(), url: z.string(), content: z.string().optional() });
const ResultadosTavilySchema = z.object({ results: z.array(z.unknown()).default([]) });

type ResultadoCrudo = { title: string; url: string; content?: string };

// Formato de tavily-mcp 0.2.22 (texto plano): "Detailed Results:" y por resultado
// "Title: ...", "URL: ...", "Content: ..." (el contenido puede ocupar varias líneas).
// Guiado por la descripción del revisor: el paquete no está instalado en este worktree.
function resultadosDeTextoPlano(texto: string): ResultadoCrudo[] {
  const bloques = texto.split(/\n\s*\n(?=Title:)/);
  const resultados: ResultadoCrudo[] = [];
  for (const bloque of bloques) {
    const titulo = /^Title:\s*(.*)$/m.exec(bloque)?.[1];
    const url = /^URL:\s*(.*)$/m.exec(bloque)?.[1];
    if (titulo === undefined || url === undefined) continue;
    const contenido = /^Content:\s*([\s\S]*)$/m.exec(bloque)?.[1]?.trim();
    resultados.push({ title: titulo.trim(), url: url.trim(), content: contenido });
  }
  return resultados;
}

function resultadosDeJson(texto: string): ResultadoCrudo[] {
  const resultados: ResultadoCrudo[] = [];
  for (const item of ResultadosTavilySchema.parse(JSON.parse(texto)).results) {
    const valido = ResultadoJsonSchema.safeParse(item);
    if (valido.success) resultados.push(valido.data);
  }
  return resultados;
}

// Acepta JSON o texto plano. Valida cada resultado por separado: uno malo no tira a los demás.
function fuentesValidas(texto: string): Fuente[] {
  let resultados: ResultadoCrudo[];
  try {
    resultados = resultadosDeJson(texto);
  } catch {
    resultados = resultadosDeTextoPlano(texto);
  }
  const fuentes: Fuente[] = [];
  for (const r of resultados) {
    const valida = FuenteSchema.safeParse({
      titulo: r.title,
      url: r.url,
      extracto: (r.content ?? "").slice(0, LARGO_EXTRACTO),
    });
    if (valida.success) fuentes.push(valida.data);
  }
  return fuentes.slice(0, MAXIMO_RESULTADOS);
}

function conTiempoMaximo<T>(promesa: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rechaza) => {
    timer = setTimeout(() => rechaza(new Error("tiempo agotado")), ms);
  });
  return Promise.race([promesa, limite]).finally(() => clearTimeout(timer));
}

export function crearFuentesTavily(opciones: OpcionesTavily): Fuentes {
  const crear = opciones.crearCliente ?? crearClienteReal;
  const tiempo = opciones.tiempoMaximoMs ?? TIEMPO_MAXIMO_MS;

  async function buscarEnMcp(entrada: EntradaFuentes): Promise<Fuente[]> {
    const cliente = await crear(opciones.apiKey);
    try {
      const respuesta = await cliente.llamarHerramienta("tavily_search", {
        query: `${entrada.oficio} ${entrada.tecnica} ${entrada.localidad}`,
        search_depth: "basic",
        max_results: MAXIMO_RESULTADOS,
        country: "Mexico",
      });
      const contenido = RespuestaMcpSchema.safeParse(respuesta);
      if (!contenido.success) return [];
      const texto = contenido.data.content[0]?.text ?? "";
      return fuentesValidas(texto);
    } finally {
      void cliente.cerrar().catch(() => {});
    }
  }

  return {
    async buscar(entrada: EntradaFuentes): Promise<RespuestaFuentes> {
      try {
        const limpia = EntradaSchema.parse(entrada);
        const fuentes = await conTiempoMaximo(buscarEnMcp(limpia), tiempo);
        return { fuentes, grabada: false };
      } catch {
        // Falla, tarda o llega algo inválido: cero fuentes y el flujo sigue. Nunca se lanza el error ni se registra la llave.
        return { fuentes: [], grabada: false };
      }
    },
  };
}
