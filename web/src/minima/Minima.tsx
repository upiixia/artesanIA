import { useEffect, useState } from "react";

type Registro = { id: number; texto: string; creadoEn: string };
type Estado = { tipo: "cargando" } | { tipo: "listo"; registros: Registro[] } | { tipo: "error"; mensaje: string };
type Microfono = "sin-pedir" | "pidiendo" | "concedido" | "negado" | "no-disponible";

async function pedir<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const r = await fetch(ruta, opciones);
  const cuerpo = await r.json().catch(() => null);
  if (!r.ok) throw new Error(cuerpo?.error?.mensaje ?? `El servidor respondió ${r.status}.`);
  return cuerpo as T;
}

const textoMicrofono: Record<Microfono, string> = {
  "sin-pedir": "Todavía no se ha pedido el permiso.",
  pidiendo: "Esperando tu respuesta…",
  concedido: "Permiso concedido. El micrófono funciona aquí.",
  negado: "Permiso negado. Actívalo en los ajustes del navegador para este sitio.",
  "no-disponible": "Este navegador no deja usar el micrófono aquí (hace falta HTTPS).",
};

/** Página mínima del bloque 0: comprueba base de datos y micrófono en la URL pública. */
export function Minima() {
  const [estado, setEstado] = useState<Estado>({ tipo: "cargando" });
  const [guardando, setGuardando] = useState(false);
  const [microfono, setMicrofono] = useState<Microfono>("sin-pedir");

  const cargar = () =>
    pedir<Registro[]>("/api/registros")
      .then((registros) => setEstado({ tipo: "listo", registros }))
      .catch((e: Error) => setEstado({ tipo: "error", mensaje: e.message }));

  useEffect(() => {
    void cargar();
  }, []);

  async function guardar() {
    setGuardando(true);
    try {
      await pedir("/api/registros", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texto: `Prueba desde ${navigator.platform || "un equipo"}` }),
      });
      await cargar();
    } catch (e) {
      setEstado({ tipo: "error", mensaje: (e as Error).message });
    } finally {
      setGuardando(false);
    }
  }

  async function pedirMicrofono() {
    if (!navigator.mediaDevices?.getUserMedia) return setMicrofono("no-disponible");
    setMicrofono("pidiendo");
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
      flujo.getTracks().forEach((pista) => pista.stop());
      setMicrofono("concedido");
    } catch {
      setMicrofono("negado");
    }
  }

  return (
    <main>
      <h1>ArtesanIA</h1>
      <p>Página de prueba: base de datos y micrófono.</p>

      <section aria-labelledby="t-registros">
        <h2 id="t-registros">Base de datos</h2>
        <button type="button" onClick={guardar} disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar un registro"}
        </button>
        <div role="status" aria-live="polite">
          {estado.tipo === "cargando" && <p>Cargando registros…</p>}
          {estado.tipo === "error" && <p className="aviso">No se pudo: {estado.mensaje}</p>}
          {estado.tipo === "listo" && estado.registros.length === 0 && <p>Todavía no hay registros guardados.</p>}
        </div>
        {estado.tipo === "listo" && estado.registros.length > 0 && (
          <ol>
            {estado.registros.map((r) => (
              <li key={r.id}>
                #{r.id} · {r.texto} · {new Date(r.creadoEn).toLocaleString("es-MX")}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="t-microfono">
        <h2 id="t-microfono">Micrófono</h2>
        <button type="button" onClick={pedirMicrofono} disabled={microfono === "pidiendo"}>
          Pedir permiso del micrófono
        </button>
        <p role="status" aria-live="polite" className={microfono === "negado" || microfono === "no-disponible" ? "aviso" : undefined}>
          {textoMicrofono[microfono]}
        </p>
      </section>
    </main>
  );
}
