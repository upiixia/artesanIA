import { useEffect, useState, type ComponentType } from "react";
import { AppShell } from "./lib/ui/Shell";
import { VISTAS_BLOQUEADAS } from "./lib/ui/pantallas/PantallasBloqueadas";
import { GUIA, ROLES, rolDeVista, vistasDelRol, type Rol } from "./lib/ui/roles";

// Cada feature entra sola: su ruta es web/src/features/<carpeta>/ruta.tsx (default export). Ninguna pantalla edita este archivo.
// La dirección de la vista es /<carpeta>/... (por ejemplo /mi-pieza/<clave>); lo que sigue lo lee la propia feature.
// ruta.tsx puede exportar además: `titulo` (texto de la barra), `orden` (número; menor va antes) y `enBarra = false`
// (la vista existe por su dirección pero no aparece en la barra).
type Modulo = { default: ComponentType; titulo?: string; orden?: number; enBarra?: boolean };
const hallazgos = import.meta.glob<Modulo>("./features/*/ruta.tsx", { eager: true });

// Carpetas conocidas: su título, su lugar en la barra y la pantalla bloqueada que sustituyen al existir.
const CONOCIDAS: Record<string, { titulo: string; orden: number; sustituye?: string }> = {
  inicio: { titulo: "Inicio", orden: 0 },
  pieza: { titulo: "La pieza", orden: 1, sustituye: "la-pieza" },
  "mi-pieza": { titulo: "Mi pieza", orden: 2, sustituye: "mi-pieza" },
  lote: { titulo: "El lote", orden: 3, sustituye: "el-lote" },
  taller: { titulo: "Mi taller", orden: 4 },
  proceso: { titulo: "Crear proceso", orden: 5 },
};

type Vista = { id: string; texto: string; orden: number; enBarra: boolean; Componente: ComponentType };

const deFeatures: Vista[] = Object.entries(hallazgos).map(([ruta, modulo]) => {
  const id = ruta.split("/")[2];
  const conocida = CONOCIDAS[id];
  return {
    id,
    texto: modulo.titulo ?? conocida?.titulo ?? id.charAt(0).toUpperCase() + id.slice(1).replaceAll("-", " "),
    orden: modulo.orden ?? conocida?.orden ?? 9,
    enBarra: modulo.enBarra ?? true,
    Componente: modulo.default,
  };
});

// Una pantalla bloqueada solo se ve mientras su feature no existe.
const sustituidas = new Set(deFeatures.flatMap((v) => [v.id, CONOCIDAS[v.id]?.sustituye ?? v.id]));
const bloqueadas: Vista[] = VISTAS_BLOQUEADAS.filter((v) => !sustituidas.has(v.id)).map((v, i) => ({ ...v, orden: 20 + i, enBarra: true }));

const vistas: Vista[] = [...deFeatures, ...bloqueadas].sort((a, b) => a.orden - b.orden);

// La vista que pide la dirección o ?vista=; null en la raíz (la entrada decide con el rol).
const idDeLaDireccion = (): string | null => {
  const primero = window.location.pathname.split("/")[1] ?? "";
  const pedida = new URLSearchParams(window.location.search).get("vista");
  return (vistas.find((v) => v.id === primero) ?? vistas.find((v) => v.id === pedida))?.id ?? null;
};

const conRol = (rol: Rol | undefined, id: string | null): Rol | undefined => (id ? rolDeVista(id) : undefined) ?? rol;

export default function App() {
  const [id, setId] = useState<string | null>(idDeLaDireccion);
  // El rol sale de la dirección; una vista compartida (inicio, avisos…) no lo cambia.
  const [rol, setRol] = useState<Rol | undefined>(() => conRol(undefined, idDeLaDireccion()));

  useEffect(() => {
    const alVolver = () => {
      const nueva = idDeLaDireccion();
      setId(nueva);
      setRol((r) => conRol(r, nueva));
    };
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, []);

  // Las claves privadas viajan en la dirección: al cambiar de vista o de rol se conserva lo que venía después de "?".
  const ir = (destino: string) => window.history.pushState(null, "", `/${destino}${window.location.search}`);
  const elegir = (destino: string) => {
    ir(destino);
    setId(destino);
    setRol((r) => conRol(r, destino));
  };
  const cambiarRol = () => {
    window.history.pushState(null, "", `/${window.location.search}`);
    setId(null);
    setRol(undefined);
  };

  // La raíz es la portada: sus dos botones ("Ver la jarra" y "Soy la maestra") son la elección de rol y crean la demo.
  const destino = id ?? "inicio";
  const actual = vistas.find((v) => v.id === destino) ?? vistas[0];
  // La barra solo muestra las vistas del rol activo (Permisos incluida, aunque no sea de barra por sí sola).
  const deRol = rol ? vistasDelRol(rol) : [];
  // Sin rol, una vista compartida (avisos) deja el camino a la portada.
  const entradas = vistas
    .filter((v) => (rol ? deRol.includes(v.id) : actual.id !== "inicio" && v.id === "inicio"))
    .map((v) => ({ id: v.id, texto: v.texto, activa: v.id === actual.id, onElegir: () => elegir(v.id) }));
  return (
    <AppShell entradas={entradas} rol={rol} alCambiarRol={cambiarRol} guia={GUIA[actual.id]}>
      <actual.Componente />
    </AppShell>
  );
}
