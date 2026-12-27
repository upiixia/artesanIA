import "./lib/base/instalar";
import { StrictMode, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { Minima } from "./minima/Minima";

// Si existe web/src/App.tsx (llega con el design lock) se monta esa; si no, la página mínima.
// Así nadie tiene que editar este archivo.
const apps = import.meta.glob<{ default: ComponentType }>("./App.tsx", { eager: true });
import.meta.glob("./index.css", { eager: true });
import "./tipografia.css";
const App = apps["./App.tsx"]?.default;
if (!App) void import("./minima/minima.css");

createRoot(document.getElementById("raiz")!).render(<StrictMode>{App ? <App /> : <Minima />}</StrictMode>);
