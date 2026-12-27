import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { z } from "zod";
import {
  EntradaSchema,
  FuenteSchema,
  type EntradaFuentes,
  type Fuente,
  type Fuentes,
  type RespuestaFuentes,
} from "./fuentes.js";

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

const ResultadosTavilySchema = z.object({
  results: z
    .array(z.object({ title: z.string(), url: z.string(), content: z.string().optional() }))
    .default([]),
});

// Valida cada resultado por separado: uno malo no tira a los demás.
function fuentesValidas(textoJson: string): Fuente[] {
  const json: unknown = JSON.parse(textoJson);
  const resultados = ResultadosTavilySchema.parse(json).results;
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
