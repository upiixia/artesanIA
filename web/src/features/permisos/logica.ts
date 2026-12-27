// Los dos permisos de la maestra (IDEA.md §9). Sin React ni red: todo se prueba con node:test.
export type Permisos = { publicar: boolean; biblioteca: boolean };
export type Respuesta = { procesoId: number; permisos: Permisos; soloEnTuCopia: boolean };
export type Accion = "publicar" | "retirar-relato" | "confirmar-retiro" | "compartir" | "dejar-de-compartir";
export type Toque = { confirmar: true } | { cambio: Partial<Permisos> };

/** Cada toque lleva un solo permiso: dar uno nunca da el otro. Retirar el relato primero pregunta. */
export function alTocar(accion: Accion): Toque {
  switch (accion) {
    case "publicar": return { cambio: { publicar: true } };
    case "retirar-relato": return { confirmar: true };
    case "confirmar-retiro": return { cambio: { publicar: false } };
    case "compartir": return { cambio: { biblioteca: true } };
    case "dejar-de-compartir": return { cambio: { biblioteca: false } };
  }
}

/** La dirección es /permisos/<número del proceso>. */
export function procesoDeLaRuta(ruta: string): number | null {
  const m = /^\/permisos\/([1-9]\d{0,14})\/?$/.exec(ruta);
  return m ? Number(m[1]) : null;
}
