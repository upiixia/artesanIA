import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Minima } from "./minima/Minima";
import "./minima/minima.css";

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <Minima />
  </StrictMode>,
);
