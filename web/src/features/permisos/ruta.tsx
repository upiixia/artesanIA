import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Boton, Enlace } from "../../lib/ui/Button";
import { EncabezadoSeccion, Superficie } from "../../lib/ui/Piezas";
import { EncabezadoVista } from "../../lib/ui/Shell";
import { guardarPermiso, leerPermisos, Rechazo } from "./api";
import { alTocar, procesoDeLaRuta, type Accion, type Permisos, type Respuesta } from "./logica";
import { VistaPermisos, type PropsVista } from "./Vista";

export const titulo = "Permisos";
// Se llega por su dirección (/permisos/<proceso>): la barra ya tiene sus seis entradas.
export const enBarra = false;

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "Algo falló. Vuelve a intentarlo.");

export default function PantallaPermisos() {
  const procesoId = procesoDeLaRuta(window.location.pathname);
  // La clave del taller se escribe aquí y vive solo en la memoria de la pestaña; nunca va en la dirección.
  const [clave, setClave] = useState("");
  const [escrita, setEscrita] = useState("");
  const [datos, setDatos] = useState<Respuesta | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [guardando, setGuardando] = useState<PropsVista["guardando"]>(null);
  const [errores, setErrores] = useState<PropsVista["errores"]>({});
  const [retirado, setRetirado] = useState(false);
  const habiaConfirmacion = useRef(false);

  const olvidarClave = useCallback((mensaje: string) => {
    setDatos(null);
    setClave("");
    setEscrita("");
    setConfirmando(false);
    setAviso(mensaje);
  }, []);

  const entrar = async (nueva: string) => {
    if (procesoId === null) return;
    setClave(nueva);
    setAviso(null);
    setCargando(true);
    try {
      setDatos(await leerPermisos(procesoId, nueva));
    } catch (e) {
      // Sin conexión la clave escrita se queda: solo se borra si el taller no la acepta.
      if (e instanceof Rechazo && (e.estado === 401 || e.estado === 403)) olvidarClave(e.message);
      else setAviso(mensajeDe(e));
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (confirmando) {
      // En el teléfono los botones quedan bajo la orilla: se trae la pregunta entera y luego el foco.
      document.getElementById("retiro")?.scrollIntoView({ block: "nearest" });
      document.getElementById("titulo-retiro")?.focus({ preventScroll: true });
    }
    // Al cerrar la pregunta, el foco vuelve a la primera respuesta que quede en su lugar.
    else if (habiaConfirmacion.current) document.querySelector<HTMLButtonElement>("fieldset button")?.focus();
    habiaConfirmacion.current = confirmando;
  }, [confirmando]);

  const tocar = async (accion: Accion) => {
    setRetirado(false);
    const toque = alTocar(accion);
    if ("confirmar" in toque) return setConfirmando(true);
    if (procesoId === null) return;
    const cual = Object.keys(toque.cambio)[0] as keyof Permisos;
    setGuardando(cual);
    setErrores({});
    try {
      setDatos(await guardarPermiso(procesoId, clave, toque.cambio));
      setConfirmando(false);
      setRetirado(accion === "confirmar-retiro");
    } catch (e) {
      if (e instanceof Rechazo && (e.estado === 401 || e.estado === 403)) olvidarClave(e.message);
      else setErrores({ [cual]: mensajeDe(e) });
    } finally {
      setGuardando(null);
    }
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (escrita.trim()) void entrar(escrita.trim());
  };

  return (
    <div className="flex flex-col gap-8">
      <EncabezadoVista titulo="Tus permisos" apoyo="Son dos permisos distintos: puedes dar uno, los dos o ninguno. Si no tocas nada, todo se queda como está." />
      {procesoId === null ? (
        <Superficie className="flex max-w-[60ch] flex-col items-start gap-4">
          <p className="text-lg text-text">Falta decir de qué proceso son los permisos. Abre esta página desde tu taller.</p>
          <Enlace href="/taller">Ir a Mi taller</Enlace>
        </Superficie>
      ) : datos ? (
        <VistaPermisos datos={datos} confirmando={confirmando} guardando={guardando} errores={errores} retirado={retirado}
          onAccion={(a) => void tocar(a)} onCancelar={() => setConfirmando(false)} />
      ) : (
        <Superficie className="max-w-[560px]">
          <form onSubmit={enviar} className="flex flex-col items-start gap-4">
            <label htmlFor="clave-taller">
              <EncabezadoSeccion titulo="La clave de tu taller" />
            </label>
            <p className="text-lg text-text-2">Solo quien tiene la clave puede dar o quitar estos permisos.</p>
            <input id="clave-taller" type="password" autoComplete="off" value={escrita} onChange={(e) => setEscrita(e.target.value)}
              className="min-h-[52px] w-full rounded-[var(--radius-md)] border border-line bg-bg px-4 text-lg text-text" />
            {aviso && <p role="alert" className="text-lg font-semibold text-bad">{aviso}</p>}
            <Boton type="submit" disabled={cargando || !escrita.trim()}>{cargando ? "Abriendo…" : "Ver mis permisos"}</Boton>
          </form>
        </Superficie>
      )}
    </div>
  );
}
