import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => {
  // Think4ever compila con NODE_ENV=development: sin esto se publica el React de desarrollo, que pesa más
  // y repite cada efecto al abrir una pantalla.
  if (command === "build") process.env.NODE_ENV = "production";
  return {
    plugins: [react(), tailwindcss()],
    // Rutas relativas: la URL pública puede vivir bajo un prefijo (ver web/src/lib/base/).
    base: "./",
    // La app lee y escribe rutas desde la raíz; estas tres expresiones pasan por el prefijo.
    // Solo al compilar: el servidor de desarrollo no tiene prefijo y con esto abre en blanco.
    define:
      command === "build"
        ? {
            "window.location.pathname": "__artesania.ruta",
            "window.location.origin": "__artesania.origen",
            "window.location.assign": "__artesania.ir",
          }
        : undefined,
    build: { outDir: "dist", emptyOutDir: true },
    server: { proxy: { "/api": `http://localhost:${process.env.PORT || 3000}` } },
  };
});
