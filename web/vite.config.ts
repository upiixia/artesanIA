import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Rutas relativas: la URL pública puede vivir bajo un prefijo (ver web/src/lib/base/).
  base: "./",
  // La app lee y escribe rutas desde la raíz; estas tres expresiones pasan por el prefijo.
  define: {
    "window.location.pathname": "__artesania.ruta",
    "window.location.origin": "__artesania.origen",
    "window.location.assign": "__artesania.ir",
  },
  build: { outDir: "dist", emptyOutDir: true },
  server: { proxy: { "/api": `http://localhost:${process.env.PORT || 3000}` } },
});
