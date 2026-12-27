// Avisos del navegador cuando el taller avanza (ART-044). Sin React, para probarlo con node:test.
// Sin service worker: solo avisa mientras la página sigue abierta.

export type Permiso = "default" | "granted" | "denied";
export type EstadoAvisos = "por-pedir" | "sin-respuesta" | "activo" | "negado" | "sin-soporte" | "fallo";
export type Notificacion = { titulo: string; cuerpo: string; tag: string };

/** Lo que se usa del navegador; en las pruebas entra un Fake. */
export interface Navegador {
  soporta(): boolean;
  permiso(): Permiso;
  pedirPermiso(): Promise<Permiso>;
  oculta(): boolean;
  /** Puede lanzar: en Android `new Notification` da TypeError. */
  mostrar(n: Notificacion): void;
}

export type PasoAvisable = { pieza: string; numero: number; total: number; nombre: string | null; reservado: boolean };
export type Vistos = ReadonlyMap<string, number>;

const RESERVADO = "Hay un paso que el taller prefiere guardar";
const PRUEBA: Notificacion = { titulo: "ArtesanIA", cuerpo: "Listo. Aquí te avisamos cuando el taller avance.", tag: "artesania-listo" };

export function navegadorReal(): Navegador {
  const soporta = () => typeof window !== "undefined" && "Notification" in window;
  return {
    soporta,
    permiso: () => (soporta() ? Notification.permission : "denied"),
    async pedirPermiso() {
      // Un Safari viejo no devuelve promesa: se vuelve a leer la propiedad.
      await Notification.requestPermission();
      return Notification.permission;
    },
    oculta: () => document.visibilityState === "hidden",
    mostrar({ titulo, cuerpo, tag }) {
      const aviso = new Notification(titulo, { body: cuerpo, tag });
      aviso.onclick = () => {
        window.focus();
        aviso.close();
      };
    },
  };
}

/** Lo que se muestra al cargar. Solo lee: nunca pide el permiso. */
export function estadoInicial(nav: Navegador): EstadoAvisos {
  if (!nav.soporta()) return "sin-soporte";
  const permiso = nav.permiso();
  return permiso === "granted" ? "activo" : permiso === "denied" ? "negado" : "por-pedir";
}

/**
 * Para el toque en "Avísame aquí": es lo único que pide el permiso. Con permiso, manda un aviso de prueba:
 * así un Android que no deja usar `new Notification` se nota al momento y no cuando ya se fue.
 */
export async function activarAvisos(nav: Navegador): Promise<EstadoAvisos> {
  if (!nav.soporta()) return "sin-soporte";
  try {
    // Sin await antes de pedir: el navegador exige que salga directo del toque.
    const permiso = nav.permiso() === "default" ? await nav.pedirPermiso() : nav.permiso();
    if (permiso === "denied") return "negado";
    if (permiso !== "granted") return "sin-respuesta";
    nav.mostrar(PRUEBA);
    return "activo";
  } catch {
    return "fallo";
  }
}

type Objeto = Record<string, unknown>;
const objeto = (v: unknown): Objeto => (typeof v === "object" && v !== null ? (v as Objeto) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Lee la respuesta de GET /api/mi-pieza/:clave. Lo que no tenga la forma esperada se ignora. */
export function pasosDeRespuesta(cuerpo: unknown): PasoAvisable[] {
  return lista(objeto(cuerpo).piezas).flatMap((entrada) => {
    const { apartadoId, lote } = objeto(entrada);
    const { numero, total } = objeto(objeto(lote).punto);
    if (typeof apartadoId !== "number" || typeof numero !== "number" || typeof total !== "number") return [];
    const paso = objeto(lista(objeto(lote).pasos)[numero - 1]);
    const reservado = paso.reservado === true;
    const nombre = !reservado && typeof paso.titulo === "string" && paso.titulo ? paso.titulo : null;
    return [{ pieza: String(apartadoId), numero, total, nombre, reservado }];
  });
}

/**
 * Compara lo de antes con lo de ahora. Es nuevo solo un paso más adelante que el mayor ya visto de esa pieza:
 * la primera vez no hay nada nuevo, y corregir un aviso del taller no repite el mismo paso.
 */
export function compararPasos(vistos: Vistos | null, actuales: PasoAvisable[]): { nuevos: PasoAvisable[]; vistos: Vistos } {
  const siguientes = new Map(vistos);
  const nuevos: PasoAvisable[] = [];
  for (const paso of actuales) {
    const antes = vistos?.get(paso.pieza);
    if (antes !== undefined && paso.numero > antes) nuevos.push(paso);
    siguientes.set(paso.pieza, Math.max(paso.numero, antes ?? 0));
  }
  return { nuevos, vistos: siguientes };
}

export function textoDelAviso({ pieza, numero, total, nombre, reservado }: PasoAvisable): Notificacion {
  const cuerpo = reservado ? RESERVADO : `Paso ${numero} de ${total}${nombre ? `: ${nombre}` : ""}`;
  return { titulo: "El taller avanzó", cuerpo, tag: `artesania-paso-${pieza}-${numero}` };
}

/** Recibe cada respuesta de la consulta y avisa solo con permiso y con la página en segundo plano. */
export function crearVigia(nav: Navegador): { observar(cuerpo: unknown): "ok" | "fallo" } {
  let vistos: Vistos | null = null;
  return {
    observar(cuerpo) {
      const actuales = pasosDeRespuesta(cuerpo);
      if (actuales.length === 0) return "ok";
      const cambio = compararPasos(vistos, actuales);
      vistos = cambio.vistos;
      // Lo que se ve con la página al frente queda como visto, sin aviso.
      if (!nav.soporta() || nav.permiso() !== "granted" || !nav.oculta()) return "ok";
      try {
        for (const paso of cambio.nuevos) nav.mostrar(textoDelAviso(paso));
        return "ok";
      } catch {
        return "fallo";
      }
    },
  };
}
