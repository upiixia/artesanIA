// Se importa antes que nada en main.tsx. Lee el prefijo de <base href> y hace que el resto de
// la app pueda seguir escribiendo rutas desde la raíz:
// - vite.config.ts cambia, al compilar, `window.location.pathname`, `.origin` y `.assign` por
//   las tres entradas de `__artesania` (por eso aquí se usa `document.location`);
// - fetch, history y los atributos href/src/action reciben el prefijo al vuelo.
import { conBase, normalizar, sinBase } from "./base";

const etiqueta = document.querySelector("base[href]");
const BASE = etiqueta ? normalizar(new URL(etiqueta.getAttribute("href")!, document.location.href).pathname) : "/";
const lugar = document.location;
const poner = (ruta: string) => conBase(BASE, ruta);

Object.assign(globalThis, {
  __artesania: {
    get ruta() { return sinBase(BASE, lugar.pathname); },
    get origen() { return lugar.origin + BASE.slice(0, -1); },
    ir: (destino: string | URL) => lugar.assign(poner(String(destino))),
  },
});

if (BASE !== "/") {
  const pedir = window.fetch.bind(window);
  window.fetch = (entrada, opciones) => pedir(typeof entrada === "string" ? poner(entrada) : entrada, opciones);

  for (const nombre of ["pushState", "replaceState"] as const) {
    const original = history[nombre].bind(history);
    history[nombre] = (estado, sinUso, url) => original(estado, sinUso, typeof url === "string" ? poner(url) : url);
  }

  // React escribe href, src y action con setAttribute: así los enlaces ya nacen con el prefijo.
  const ATRIBUTOS = new Set(["href", "src", "action", "poster"]);
  const escribir = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (nombre: string, valor: string) {
    const conPrefijo = ATRIBUTOS.has(nombre.toLowerCase()) && typeof valor === "string" && this.tagName !== "BASE";
    return escribir.call(this, nombre, conPrefijo ? poner(valor) : valor);
  };
}
