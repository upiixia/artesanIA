import type { Escena } from "../../lib/motor/dibujar";

// Lo que la API de Mi pieza devuelve (server/src/rutas/lotes.ts, vistaPublica). Solo se lee; nada se inventa.
export type Punto = {
  estado: "por-empezar" | "en-curso" | "en-pausa" | "lista";
  numero: number;
  total: number;
  pasoId: string | null;
  titulo: string | null;
  desde: string | null;
  confirmo: string;
};
export type PasoLote = { id: string | null; titulo: string | null; cita: string | null; duracionDicha: string | null; reservado: boolean; escena: Escena | null };
export type Aviso = { id: number; texto: string; creadoEn: string; leidoEn: string | null };
export type Lote = {
  id: number;
  estado: string;
  taller: { nombre: string; oficio: string; localidad: string; ficticio: boolean };
  pieza: { id: number; nombre: string; color: string; precio: number; alturaCm: number };
  pasos: PasoLote[];
  punto: Punto;
  ultimaNoticia: string | null;
};
export type RespuestaMiPieza = {
  apodo: string;
  piezas: { apartadoId: number; turno: number; estado: string; lote: Lote }[];
  avisos: Aviso[];
};

export type EstadoPaso = "listo" | "ahora" | "pendiente" | "reservado";
export type PasoVista = {
  id: string | null;
  numero: number;
  texto: string;
  estado: EstadoPaso;
  /** Se puede ver aquí: hecho o el actual, nunca un paso reservado. */
  navegable: boolean;
  cita: string | null;
  escena: Escena | null;
  /**
   * Clave de la escena de este paso. Cambia solo si cambian el paso o su escena: ruta.tsx la usa para
   * conservar el mismo objeto escena entre consultas, así Escena no reinicia la animación en cada 200.
   */
  clave: string;
};
export type PiezaVista = {
  apartadoId: number;
  loteId: number;
  tituloPieza: string;
  taller: string;
  ficticio: boolean;
  estado: Punto["estado"];
  paso: { numero: number; total: number; texto: string };
  desde: string | null;
  confirmo: string | null;
  cita: string | null;
  escena: Escena | null;
  /** Clave de la escena del paso actual (la que se ve por defecto). Cambia solo si cambian el paso o su escena. */
  claveEscena: string;
  pasos: PasoVista[];
  listos: number;
  ahora: number;
  faltan: number;
  avisos: { texto: string; lista: string[] };
};
export type VistaMiPieza = { apodo: string; piezas: PiezaVista[] };

const DIA = 86_400_000;
const RESERVADO = "Hay un paso que el taller prefiere guardar";

const fechaLarga = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" });

/** "Paso 3 de 7 · Secando a la sombra" y sus variantes según en qué va la pieza. */
export function textoDelPunto(p: Punto): string {
  const titulo = p.titulo ?? "";
  switch (p.estado) {
    case "por-empezar":
      return "Todavía no empieza. El taller avisará el primer paso.";
    case "en-curso":
      return titulo ? `Paso ${p.numero} de ${p.total} · ${titulo}` : `Paso ${p.numero} de ${p.total}`;
    case "en-pausa":
      return titulo ? `Terminó el paso ${p.numero} de ${p.total}: ${titulo}` : `Terminó el paso ${p.numero} de ${p.total}`;
    case "lista":
      return "Tu jarra está lista";
  }
}

/** Sin avisos nuevos, la app dice cuándo fue la última noticia del taller. No avanza ni inventa un paso. */
export function textoSinAvisos(ultimaNoticia: string | null, ahora: Date): string {
  if (!ultimaNoticia) return "Aún no hay noticias del taller";
  const dias = Math.floor((ahora.getTime() - new Date(ultimaNoticia).getTime()) / DIA);
  if (dias <= 0) return "Última noticia: hoy";
  if (dias === 1) return "Última noticia: hace 1 día";
  return `Última noticia: hace ${dias} días`;
}

function estadoDelPaso(i: number, numero: number, punto: Punto, reservado: boolean): EstadoPaso {
  if (reservado) return "reservado";
  // numero es base 1: el paso actual tiene índice numero - 1.
  if (i < numero - 1) return "listo";
  if (i === numero - 1) {
    if (punto.estado === "en-curso") return "ahora";
    if (punto.estado === "en-pausa" || punto.estado === "lista") return "listo";
  }
  return "pendiente";
}

/** Tu jarra ya está lista: la última quema se ve sin llamas ni humo, con luz de día. */
export function escenaDeLista(escena: Escena): Escena {
  const sinFuego = escena.capas.filter((c) => c.componente !== "fuego" && c.componente !== "humo");
  return { ...escena, capas: sinFuego, luz: escena.luz === "fuego" ? "dia" : escena.luz };
}

function escenaDePaso(escena: Escena | null, esUltimaDeLista: boolean): Escena | null {
  return escena && esUltimaDeLista ? escenaDeLista(escena) : escena;
}

function vistaDePieza(apartadoId: number, lote: Lote, avisos: Aviso[], ahora: Date): PiezaVista {
  const { punto, pasos } = lote;
  const idx = Math.min(Math.max(punto.numero - 1, 0), pasos.length - 1);
  const actual = pasos[idx];
  const lista: PasoVista[] = pasos.map((p, i) => {
    const estado = estadoDelPaso(i, punto.numero, punto, p.reservado);
    return {
      id: p.reservado ? null : p.id,
      numero: i + 1,
      texto: p.reservado ? RESERVADO : p.titulo ?? "",
      estado,
      navegable: !p.reservado && (estado === "listo" || estado === "ahora"),
      cita: p.reservado ? null : p.cita,
      escena: p.reservado ? null : escenaDePaso(p.escena, punto.estado === "lista" && i === idx),
      clave: `${p.id ?? i}:${JSON.stringify(p.reservado ? null : escenaDePaso(p.escena, punto.estado === "lista" && i === idx))}`,
    };
  });
  const claveEscena = `${actual?.id ?? "ninguno"}:${JSON.stringify(escenaDePaso(actual?.escena ?? null, punto.estado === "lista"))}`;
  const nombre = lote.pieza.nombre;
  return {
    apartadoId,
    loteId: lote.id,
    tituloPieza: `Tu ${nombre.charAt(0).toLowerCase()}${nombre.slice(1)}`,
    taller: lote.taller.nombre,
    ficticio: lote.taller.ficticio,
    estado: punto.estado,
    paso: { numero: punto.numero, total: punto.total, texto: textoDelPunto(punto) },
    desde: punto.desde ? `desde el ${fechaLarga.format(new Date(punto.desde))}` : null,
    confirmo: punto.desde ? `Lo confirmó ${punto.confirmo}` : null,
    cita: actual?.reservado ? null : actual?.cita ?? null,
    escena: actual?.reservado ? null : escenaDePaso(actual?.escena ?? null, punto.estado === "lista"),
    claveEscena,
    pasos: lista,
    listos: lista.filter((p) => p.estado === "listo").length,
    ahora: lista.filter((p) => p.estado === "ahora").length,
    faltan: lista.filter((p) => p.estado === "pendiente").length,
    avisos: { texto: textoSinAvisos(lote.ultimaNoticia, ahora), lista: avisos.map((a) => a.texto) },
  };
}

/** Del JSON de la API a lo que pinta la pantalla. Función pura: el reloj entra como `ahora`. */
export function vistaDeMiPieza(respuesta: RespuestaMiPieza, ahora: Date): VistaMiPieza {
  return {
    apodo: respuesta.apodo,
    piezas: respuesta.piezas.map((p) => vistaDePieza(p.apartadoId, p.lote, respuesta.avisos, ahora)),
  };
}
