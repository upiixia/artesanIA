// Contrato de IA: componentes, escenas y pasos. Copiado tal cual de IDEA.md §6.1; si cambia, cambia allá primero.
import { z } from "zod";

const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(40);
const Color = z.string().regex(/^#[0-9a-f]{6}$/);

// Un componente es un dibujo de pixeles en datos: nunca SVG, HTML ni código.
export const Componente = z.object({
  slug: Slug,
  tipo: z.enum(["fondo", "persona", "herramienta", "objeto", "efecto"]),
  descripcion: z.string().min(5).max(160),
  etiquetas: z.array(Slug).min(1).max(12),
  ancho: z.number().int().min(4).max(176),
  alto: z.number().int().min(4).max(112),
  paleta: z.array(Color).min(1).max(12),
  // Cada cuadro es una lista de renglones. "." = transparente; 0-9 y a-b = color de la paleta.
  cuadros: z.array(z.array(z.string().regex(/^[.0-9ab]+$/))).min(1).max(4),
}).strict().superRefine((c, ctx) => {
  c.cuadros.forEach((q, i) => {
    if (q.length !== c.alto || q.some((r) => r.length !== c.ancho))
      ctx.addIssue({ code: "custom", message: `El cuadro ${i} no mide ${c.ancho}x${c.alto}` });
    for (const p of q.join("")) if (p !== "." && parseInt(p, 12) >= c.paleta.length)
      { ctx.addIssue({ code: "custom", message: `Color ${p} fuera de la paleta` }); break; }
  });
});

const Movimiento = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("fijo") }).strict(),
  z.object({ tipo: z.literal("cuadros"), fps: z.number().int().min(1).max(10) }).strict(),
  z.object({ tipo: z.enum(["sube-baja", "lado-a-lado"]), amplitud: z.number().int().min(1).max(24),
             periodoMs: z.number().int().min(300).max(8000) }).strict(),
]);

export const Escena = z.object({
  version: z.literal(1),
  fondo: Slug,
  capas: z.array(z.object({
    componente: Slug, x: z.number().int().min(0).max(175), y: z.number().int().min(0).max(111),
    movimiento: Movimiento,
  }).strict()).max(8),
  // La pieza sale de su propio 3D o foto; aquí solo se dice cómo se ve en este paso.
  pieza: z.object({
    aspecto: z.enum(["oculta", "materia-prima", "silueta", "sin-color", "color-real"]),
    x: z.number().int().min(0).max(175), y: z.number().int().min(0).max(111),
    copias: z.number().int().min(1).max(6),
  }).strict(),
  luz: z.enum(["interior", "dia", "noche", "fuego"]),
  faltantes: z.array(z.object({
    slug: Slug, tipo: z.enum(["herramienta", "objeto", "efecto"]),
    descripcion: z.string().min(5).max(160), sustituto: Slug,
  }).strict()).max(2),
}).strict();

export const Paso = z.object({
  id: Slug, titulo: z.string().min(2).max(40), cita: z.string().min(3).max(280),
  duracionDicha: z.string().max(40).nullable(), reservado: z.boolean(), escena: Escena,
}).strict();
export const Proceso = z.object({ pasos: z.array(Paso).min(2).max(14) }).strict();
