import { ErrorDeIa, type Ilustrador, type Respuesta, type RevisorDeDibujos } from "./interfaces.js";
import { componenteAPng } from "./png.js";

/**
 * Un ilustrador que enseña cada dibujo a un modelo con visión antes de entregarlo (IDEA.md §5.4, paso 3).
 * Si no se entiende, lo rechaza con el motivo: `crearIlustrador` reintenta una vez y, a la segunda, deja el sustituto.
 * La revisión solo puede rechazar. Si falla o es grabada, el dibujo pasa directo a la persona, que es quien aprueba.
 *
 * Uso: crearIlustrador({ ia: conRevision(ia), galeria, topeDiario })
 */
export function conRevision(ia: Ilustrador & RevisorDeDibujos): Ilustrador {
  return {
    async dibujarComponente(pedido) {
      const dibujo = await ia.dibujarComponente(pedido);
      const { slug, tipo, ancho, alto } = dibujo.datos;
      // Lo que no es lo pedido lo rechaza el ilustrador con su propio error: no se paga una revisión.
      if (slug !== pedido.slug || tipo !== pedido.tipo || ancho !== pedido.ancho || alto !== pedido.alto) return dibujo;

      const png = componenteAPng(dibujo.datos);
      let opinion: Respuesta<"revisar-dibujo">;
      try {
        opinion = await ia.revisarDibujo({ png, descripcion: pedido.descripcion });
      } catch (e) {
        if (e instanceof ErrorDeIa) return dibujo;
        throw e;
      }
      if (opinion.grabada || opinion.datos.coincide) return dibujo;
      throw new ErrorDeIa("no-valida", `El dibujo parece "${opinion.datos.objeto}" y debe verse como "${pedido.descripcion}"`);
    },
  };
}
