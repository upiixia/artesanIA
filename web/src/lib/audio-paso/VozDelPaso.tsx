import { useEffect, useState } from "react";
import { Boton } from "../ui/Button";
import { crearReproductor, type EstadoVoz, type Opciones } from "./reproductor";

const altavozDelNavegador: Opciones["abrir"] = (url, { alTerminar, alFallar }) => {
  // setAttribute y no new Audio(url): así la URL pasa por el prefijo de instalar.ts.
  const audio = new Audio();
  audio.setAttribute("src", url);
  audio.addEventListener("ended", alTerminar);
  audio.addEventListener("error", alFallar);
  return {
    sonar: () => audio.play(),
    parar() {
      audio.pause();
      audio.currentTime = 0;
    },
  };
};

/** El botón para oír a la maestra en un paso. Sin audio (`url` vacío) no aparece. */
export function VozDelPaso({ url, texto = "Oír al taller" }: { url: string | null; texto?: string }) {
  const [estado, setEstado] = useState<EstadoVoz>("callada");
  const [voz] = useState(() => crearReproductor({ abrir: altavozDelNavegador, alCambiar: setEstado }));
  useEffect(() => {
    setEstado("callada");
    voz.elegir(url);
  }, [voz, url]);
  // Al salir de la pantalla se calla.
  useEffect(() => () => voz.elegir(null), [voz]);

  if (!url) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      <Boton type="button" variante="linea" tamano="sm" onClick={() => void voz.tocar()}>
        {estado === "sonando" ? "Detener la voz" : texto}
      </Boton>
      <p role="status" className="text-base text-text-2 empty:hidden">
        {estado === "fallo" && "No se pudo oír. Revisa tu conexión e inténtalo otra vez."}
      </p>
    </div>
  );
}
