import { useEffect, useState } from "react";
import { cargarFotoConClave, direccionDeFoto, type FotoDeAviso } from "./logica";

/** La dirección que un <img> puede mostrar, o null mientras no haya. */
export function useSrcDeFoto(foto: FotoDeAviso | null, clave?: string): string | null {
  const direccion = foto ? direccionDeFoto(foto) : null;
  const [traida, setTraida] = useState<{ de: string; src: string } | null>(null);
  useEffect(() => {
    if (!direccion || !clave) return;
    const soltar = cargarFotoConClave(direccion, clave, (src) => src && setTraida({ de: direccion, src }));
    return () => {
      soltar();
      setTraida(null);
    };
  }, [direccion, clave]);
  if (!clave) return direccion;
  return traida && traida.de === direccion ? traida.src : null;
}
