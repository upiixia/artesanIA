import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { crearApp } from "./app.js";

const HTML = '<!doctype html><html><head><meta charset="utf-8" /><script type="module" src="./assets/a.js"></script></head><body></body></html>';

async function conWeb(basePublica: string | null, usar: (url: string) => Promise<void>) {
  const dirWeb = mkdtempSync(path.join(tmpdir(), "artesania-base-"));
  writeFileSync(path.join(dirWeb, "index.html"), HTML);
  const servidor = crearApp({ almacen: null, dirWeb, basePublica }).listen(0);
  try {
    await usar(`http://127.0.0.1:${(servidor.address() as AddressInfo).port}`);
  } finally {
    servidor.close();
  }
}

test("el_index_lleva_base_en_la_raiz_sin_BASE_PATH", async () => {
  await conWeb(null, async (url) => {
    for (const ruta of ["/", "/mi-pieza/abc", "/lote/3"]) {
      const r = await fetch(url + ruta);
      assert.equal(r.status, 200, ruta);
      assert.match(await r.text(), /<head><base href="\/" \/>/, ruta);
    }
  });
});

test("con_BASE_PATH_no_pone_base_y_acepta_la_ruta_con_o_sin_prefijo", async () => {
  await conWeb("/project-08ba/8473b/", async (url) => {
    const pagina = await (await fetch(`${url}/mi-pieza/abc`)).text();
    assert.doesNotMatch(pagina, /<base /);
    const conPrefijo = await fetch(`${url}/project-08ba/8473b/api/no-existe`);
    assert.equal(conPrefijo.status, 404);
    assert.equal((await conPrefijo.json()).error.codigo, "no-encontrado");
    const sinPrefijo = await fetch(`${url}/api/no-existe`);
    assert.equal(sinPrefijo.status, 404);
    assert.match(await (await fetch(`${url}/project-08ba/8473b/lote/3`)).text(), /assets\/a\.js/);
  });
});
