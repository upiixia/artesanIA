import { useState, type ComponentType } from "react";
import { AppShell } from "./lib/ui/Shell";
import { VISTAS_BLOQUEADAS } from "./lib/ui/pantallas/PantallasBloqueadas";

// Cada feature entra sola: su ruta es web/src/features/<nombre>/ruta.tsx (default export).
// Así ninguna pantalla edita este archivo. Mientras una feature no exista, se ve la pantalla bloqueada de la misma vista.
const hallazgos = import.meta.glob<{ default: ComponentType }>("./features/*/ruta.tsx", { eager: true });

type Vista = { id: string; texto: string; Componente: ComponentType };

const deFeatures: Vista[] = Object.entries(hallazgos).map(([ruta, modulo]) => {
  const nombre = ruta.split("/")[2];
  return { id: nombre, texto: nombre, Componente: modulo.default };
});

const vistas: Vista[] = [...deFeatures, ...VISTAS_BLOQUEADAS];

export default function App() {
  const pedida = new URLSearchParams(window.location.search).get("vista");
  const [id, setId] = useState(() => vistas.find((v) => v.id === pedida)?.id ?? vistas[0].id);
  const actual = vistas.find((v) => v.id === id) ?? vistas[0];
  return (
    <AppShell
      entradas={vistas.map((v) => ({
        id: v.id,
        texto: v.texto,
        activa: v.id === actual.id,
        onElegir: () => setId(v.id),
      }))}
    >
      <actual.Componente />
    </AppShell>
  );
}
