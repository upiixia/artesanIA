"""El recorrido de la demo en un navegador real, con dos personas a la vez.

Contra la app publicada:   E2E_URL=https://... python3 e2e/recorrido.py
En esta máquina:           DATABASE_URL=mysql://... python3 e2e/recorrido.py   (compila y levanta el servidor)

Necesita `pip install playwright` y `playwright install chromium`. Si ese Chromium se atora, E2E_NAVEGADOR=msedge (o chrome) usa el
navegador instalado. Cada corrida crea su propia copia de la demo:
no toca la de nadie. Las capturas quedan en .uak-shots/ART-037/ (o en E2E_CAPTURAS).
"""
import os
import re
import shutil
import socket
import subprocess
import time
import unittest
import urllib.request
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
CAPTURAS = Path(os.environ.get("E2E_CAPTURAS", RAIZ / ".uak-shots" / "ART-037"))
TAMANOS = {"390": {"width": 390, "height": 844}, "1280": {"width": 1280, "height": 720}}
LIMITE_S = 5
PASO = re.compile(r"Paso (\d+) de (\d+)")


def puerto_libre():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def levantar():
    """El servidor compilado de esta copia del repo, con respuestas grabadas. Devuelve la dirección y el proceso."""
    if not os.environ.get("DATABASE_URL"):
        raise SystemExit("Falta E2E_URL (la app publicada) o DATABASE_URL (para levantarla aquí).")
    subprocess.run([shutil.which("npm") or "npm", "run", "build"], cwd=RAIZ, check=True, stdout=subprocess.DEVNULL)
    puerto = puerto_libre()
    servidor = subprocess.Popen(
        ["node", "server/dist/server/src/index.js"], cwd=RAIZ, stdout=subprocess.DEVNULL,
        env={**os.environ, "PORT": str(puerto), "DEMO_MODE": "1"},
    )
    url = f"http://127.0.0.1:{puerto}"
    for _ in range(100):
        try:
            urllib.request.urlopen(f"{url}/api/salud", timeout=2)
            return url, servidor
        except OSError:
            if servidor.poll() is not None:
                break
            time.sleep(0.2)
    servidor.kill()
    raise SystemExit("El servidor no arrancó. Revisa DATABASE_URL.")


def parar(servidor):
    servidor.terminate()
    servidor.wait(10)


class Recorrido(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Con addClassCleanup, cada recurso se libera aunque setUpClass falle a mitad (unittest no llama tearDownClass entonces).
        # Se apilan en orden inverso: navegador, Playwright y, al final, el servidor.
        cls.url = os.environ.get("E2E_URL", "").rstrip("/")
        if not cls.url:
            cls.url, cls.servidor = levantar()
            cls.addClassCleanup(parar, cls.servidor)
        cls.pw = sync_playwright().start()
        cls.addClassCleanup(cls.pw.stop)
        cls.navegador = cls.pw.chromium.launch(channel=os.environ.get("E2E_NAVEGADOR") or None)
        cls.addClassCleanup(cls.navegador.close)
        CAPTURAS.mkdir(parents=True, exist_ok=True)

    def ventana(self, tamano, movimiento="no-preference"):
        """Una ventana privada: sin sesión, sin cookies y sin nada guardado (A16)."""
        contexto = self.navegador.new_context(viewport=TAMANOS[tamano], reduced_motion=movimiento)
        contexto.set_default_timeout(10_000)
        self.addCleanup(contexto.close)
        pagina = contexto.new_page()
        errores = []
        pagina.on("pageerror", lambda e: errores.append(str(e)))
        self.addCleanup(lambda: self.assertEqual(errores, []))
        return pagina

    def foto(self, pagina, nombre):
        pagina.screenshot(path=CAPTURAS / f"{nombre}.png", full_page=True)

    def abrir_la_pieza(self, tamano, movimiento="no-preference"):
        """Carmen abre La pieza. Devuelve su página y la copia de la demo que se creó para ella."""
        carmen = self.ventana(tamano, movimiento)
        with carmen.expect_response(lambda r: r.url.endswith("/api/espacios") and r.request.method == "POST") as creada:
            carmen.goto(f"{self.url}/pieza")
        demo = creada.value.json()
        carmen.get_by_label("Tu apodo").fill("Carmen")
        return carmen, demo

    def tocar_apartar(self, carmen):
        """Aparta y espera Mi pieza. Devuelve el momento del toque."""
        momento = time.monotonic()
        carmen.get_by_role("button", name="Apartar", exact=True).click()
        carmen.wait_for_url(re.compile(r"/mi-pieza/[^/?]+"))
        expect(carmen.get_by_text(PASO).first).to_be_visible()
        return momento

    def apartar(self, tamano, movimiento="no-preference"):
        carmen, demo = self.abrir_la_pieza(tamano, movimiento)
        self.tocar_apartar(carmen)
        return carmen, demo

    def paso(self, pagina):
        return int(PASO.search(pagina.get_by_text(PASO).first.inner_text()).group(1))

    def dibujo(self, pagina):
        return pagina.locator("canvas").first.evaluate("c => c.toDataURL()")

    def avisar(self, maestra, boton, pregunta):
        """La maestra toca el botón del lote y confirma. Devuelve el momento en que confirmó."""
        maestra.get_by_role("button", name=boton).click()
        dialogo = maestra.get_by_role("dialog")
        expect(dialogo.get_by_text(re.compile(rf"^¿{pregunta}")).first).to_be_visible()
        momento = time.monotonic()
        dialogo.get_by_role("button", name="Sí, confirmar").click()
        expect(dialogo).to_be_hidden()
        return momento

    def test_carmen_aparta_y_su_pieza_aparece_en_el_lote(self):
        for tamano in TAMANOS:
            with self.subTest(tamano):
                carmen, demo = self.abrir_la_pieza(tamano)
                self.foto(carmen, f"la-pieza-{tamano}")
                lote = self.ventana(tamano)
                lote.goto(f"{self.url}/lote/{demo['lotes'][0]['id']}")
                expect(lote.get_by_text("Lupita").first).to_be_visible()
                expect(lote.get_by_text("Carmen")).to_have_count(0)

                toque = self.tocar_apartar(carmen)
                expect(lote.get_by_text("Carmen").first).to_be_visible(timeout=LIMITE_S * 1000)
                tardo = time.monotonic() - toque
                self.assertLess(tardo, LIMITE_S)
                print(f"\n{tamano}: la pieza apareció en el lote {tardo:.1f} s después de apartar")
                self.assertEqual(carmen.context.cookies(), [])
                self.foto(carmen, f"mi-pieza-{tamano}")
                self.foto(lote, f"el-lote-{tamano}")

    def test_la_maestra_avanza_y_mi_pieza_cambia_en_menos_de_5_segundos(self):
        for tamano in TAMANOS:
            with self.subTest(tamano):
                carmen, demo = self.apartar(tamano, "reduce")
                antes, dibujo = self.paso(carmen), self.dibujo(carmen)
                carmen.evaluate("window.sinRecargar = true")

                maestra = self.ventana(tamano)
                maestra.goto(f"{self.url}/taller?lotes={demo['lotes'][0]['id']}")
                maestra.get_by_label("Clave del taller").fill(demo["taller"]["claveMaestro"])
                maestra.get_by_role("button", name="Entrar").click()
                self.avisar(maestra, "Marcar como terminado", "Terminó")
                confirmado = self.avisar(maestra, "Empezar siguiente paso", "Empezó")
                carmen.bring_to_front()
                expect(carmen.get_by_text(re.compile(rf"Paso {antes + 1} de \d+")).first).to_be_visible(timeout=LIMITE_S * 1000)
                tardo = time.monotonic() - confirmado
                self.assertLess(tardo, LIMITE_S)
                print(f"\n{tamano}: Mi pieza cambió {tardo:.1f} s después de confirmar")

                self.assertNotEqual(self.dibujo(carmen), dibujo, "La escena no cambió")
                self.assertTrue(carmen.evaluate("window.sinRecargar === true"), "La página se recargó")
                self.foto(maestra, f"mi-taller-{tamano}")
                self.foto(carmen, f"mi-pieza-avanzo-{tamano}")

    def test_con_movimiento_reducido_no_hay_animacion_automatica(self):
        for movimiento, se_mueve in (("reduce", False), ("no-preference", True)):
            with self.subTest(movimiento):
                carmen, _ = self.apartar("390", movimiento)
                carmen.locator("canvas").first.scroll_into_view_if_needed()
                vistos = set()
                for _ in range(8):
                    vistos.add(self.dibujo(carmen))
                    carmen.wait_for_timeout(300)
                self.assertEqual(len(vistos) > 1, se_mueve, f"{len(vistos)} dibujos distintos")


if __name__ == "__main__":
    unittest.main(verbosity=2)
