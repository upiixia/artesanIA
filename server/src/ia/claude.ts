import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { crearMotorGrabado } from "./fakes.js";
import { ErrorDeIa, SALIDAS, type Entradas, type Motor, type Uso } from "./interfaces.js";
import { MODELOS } from "./modelos.js";
import { PROMPTS } from "./prompts/indice.js";

type Mensaje = Anthropic.Beta.Messages.BetaMessage;

/** Lo único del SDK que se usa. Las pruebas ponen aquí uno que no llama a la red. */
export interface ClienteClaude {
  create(
    pedido: Anthropic.Beta.Messages.MessageCreateParamsNonStreaming,
    opciones: { signal: AbortSignal },
  ): Promise<Mensaje>;
}

/** Los datos van en JSON y aparte de las instrucciones; la imagen, como imagen. */
function contenido(entrada: Entradas[Uso]): Anthropic.Beta.Messages.BetaContentBlockParam[] {
  if (!("png" in entrada)) return [{ type: "text", text: JSON.stringify(entrada) }];
  const { png, ...resto } = entrada;
  const data = Buffer.from(png).toString("base64");
  return [
    { type: "image", source: { type: "base64", media_type: "image/png", data } },
    { type: "text", text: JSON.stringify(resto) },
  ];
}

/** Todo lo que se cobró, también los intentos que otro modelo tuvo que relevar. */
function contarTokens({ usage }: Mensaje): number {
  return (usage.iterations?.length ? usage.iterations : [usage]).reduce(
    (suma, u) =>
      suma + u.input_tokens + u.output_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    0,
  );
}

/** El JSON sin validar: eso lo hace `crearIa`. Si no está completo, el error dice por qué: con eso se reintenta. */
function leerSalida({ stop_reason, content }: Mensaje): { salida: unknown; error?: ErrorDeIa } {
  const noSirve = (codigo: ErrorDeIa["codigo"], mensaje: string) => ({
    salida: null,
    error: new ErrorDeIa(codigo, mensaje, `stop_reason: ${stop_reason}`),
  });
  if (stop_reason === "max_tokens") return noSirve("no-valida", "La respuesta se cortó antes de terminar: era demasiado larga");
  if (stop_reason === "schema_enforcement_failed") return noSirve("no-valida", "La respuesta no cumplió la forma pedida");
  if (stop_reason !== "end_turn") return noSirve("no-respondio", "La IA no respondió");
  const texto = content.filter((b) => b.type === "text").at(-1)?.text ?? "";
  try {
    return { salida: JSON.parse(texto) };
  } catch {
    return noSirve("no-valida", "La respuesta no es JSON");
  }
}

type Opciones = { cliente?: ClienteClaude; modelos?: Record<Uso, string | null> };

export function crearMotorClaude(llave: string, { cliente, modelos = MODELOS }: Opciones = {}): Motor {
  const claude: ClienteClaude = cliente ?? new Anthropic({ apiKey: llave, maxRetries: 1 }).beta.messages;
  const grabado = crearMotorGrabado();
  return {
    grabado: false,
    modelo: (uso) => modelos[uso] ?? grabado.modelo(uso),
    async llamar(uso, entrada, senal) {
      const modelo = modelos[uso];
      if (!modelo || uso === "transcribir") return { ...(await grabado.llamar(uso, entrada, senal)), grabada: true };

      // Solo el esquema: si el SDK validara, se perderían los tokens y el error exacto con que se reintenta.
      const { type, schema } = zodOutputFormat(SALIDAS[uso]);
      const mensaje = await claude.create(
        {
          model: modelo,
          max_tokens: 16_000,
          system: PROMPTS[uso as keyof typeof PROMPTS].texto,
          messages: [{ role: "user", content: contenido(entrada) }],
          // Esfuerzo bajo: cada llamada tiene 30 segundos (IDEA.md §5.4).
          output_config: { effort: "low", format: { type, schema } },
          // Si el modelo se niega por error, contesta otro en la misma llamada.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
        },
        { signal: senal },
      );
      return { ...leerSalida(mensaje), tokens: contarTokens(mensaje) };
    },
  };
}
