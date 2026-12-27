# TASKS · stateless backlog

State lives on the `claims` branch (`uak status`). IDs are `ART-NNN`.

**El backlog de ArtesanIA vive completo en `claims` (`Plan-Channel: claims`):** 46 tareas, ART-001 a ART-046, publicadas con `uak plan`. Este archivo no repite ninguna: una tarea escrita aquí y también en `claims` cuenta doble y `uak plan --amend` la rechaza.

- Ver las tareas: `bash .uak/bin/uak status` · una sola: `bash .uak/bin/uak status --task ART-NNN` · el grafo: `bash .uak/bin/uak graph`
- Antes de tomar una: `docs/ORDENES.md`, `docs/DISENO-BRIEF.md` y las secciones de `IDEA.md` que cita la tarea.
- Pruebas: `npx tsx --test <archivos>` (Node 20, sin red). Las que usan MySQL real llevan `.int.` en el nombre y leen `DATABASE_URL`.
- Rutas del servidor: `server/src/app.ts` monta sola cada archivo de `server/src/rutas/` (export por defecto `(deps) => Router`). Pantallas: `web/src/App.tsx` descubre cada `web/src/features/<f>/ruta.tsx`. Nadie edita esos dos archivos para agregar lo suyo.
- Si falta tiempo se recorta en el orden de `IDEA.md` §9: P2, segundo oficio, realidad aumentada, fila, fotos del día y revisión con visión.
- Aquí quedan solo las tres tareas dueñas de archivos compartidos (`OWNERS.md`): ART-001, ART-002 y ART-005. Las demás están solo en `claims`.

## ART-001 · Página mínima: Express entrega React con Vite, guarda en MySQL y pide el micrófono

- **Type:** setup
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C6 · `IDEA.md` §9 bloque 0, §9.1, §13
- **Depends on:** None
- **Paths:** package.json, package-lock.json, .env.example, server/tsconfig.json, server/src/index.ts, server/src/app.ts, server/src/app.test.ts, server/src/db/conexion.ts, web/index.html, web/vite.config.ts, web/tsconfig.json, web/src/main.tsx, web/src/minima/
- **Freeze-Allowed:** no
- **Acceptance:**
  - `npm install`, `npm run build` y `npm start` dejan un solo proceso que entrega la interfaz compilada y la API en `/api`
  - Un botón guarda un registro en MySQL y la página muestra los guardados; otro botón pide permiso del micrófono y dice si se concedió
  - Sin `DATABASE_URL` el servidor arranca y la API responde 503 con `{ "error": { "codigo", "mensaje" } }`
  - `app.ts` monta cada archivo de `server/src/rutas/` sin editarse; `package.json` ya trae las dependencias de todas las tareas
  - Persona (Joahan): da Update en Think4ever y prueba desde otro celular en la URL pública. Sin eso no empieza ninguna función
- **Tests:** guardar_un_registro_lo_devuelve_y_aparece_en_la_lista, un_texto_vacio_o_demasiado_largo_se_rechaza_con_400, sin_base_de_datos_la_api_responde_503_y_no_se_cae
- **Verify:** `npm run build && npx tsx --test server/src/app.test.ts`
- **Next step:** rama `b0-pagina-minima`: ya están `package.json` y las pruebas en rojo; implementar `crearApp` en `server/src/app.ts`

## ART-002 · Contratos zod y reglas puras, con los ejemplos de IDEA como pruebas

- **Type:** contract
- **Priority:** P0
- **Estimate:** 30 min
- **Rubric / Spec:** C4 · `IDEA.md` §6.1, §6.2
- **Depends on:** ART-001
- **Paths:** shared/contratos/, shared/reglas/, demo/tina-de-esmalte.json, demo/paso-esmaltar.json
- **Freeze-Allowed:** no
- **Acceptance:**
  - `shared/contratos/proceso.ts` y `shared/reglas/` llevan el código de §6.1 y §6.2 tal cual
  - Los dos ejemplos de §6.1 validan; un componente mal medido, con color fuera de la paleta o con campos de más se rechaza (A11)
  - `cuentas`: 6 jarras pagan el lote, 5 no, 14 dejan 1,600 libres (A5). `puntoActual`: sin eventos no avanza (A3) y anular regresa al paso anterior (A4). `citaExiste`: una frase que no está en el relato da falso (A7)
- **Tests:** el_componente_y_el_paso_de_ejemplo_validan, un_componente_mal_medido_o_con_campos_de_mas_se_rechaza, seis_jarras_pagan_el_lote_cinco_no_y_catorce_dejan_1600, sin_eventos_la_pieza_no_avanza_y_anular_regresa_un_paso, una_cita_que_no_esta_en_el_relato_no_existe
- **Verify:** `npx tsx --test shared/contratos/*.test.ts shared/reglas/*.test.ts`
- **Next step:** copiar §6.1 a `shared/contratos/proceso.ts` y escribir `proceso.test.ts` con los dos JSON de `demo/`

## ART-005 · Design lock: dirección visual, estructura, piezas de interfaz y P3, P4 y P2 bloqueadas

- **Type:** setup
- **Priority:** P0
- **Estimate:** 90 min
- **Rubric / Spec:** C3 · `docs/DISENO-BRIEF.md` · `IDEA.md` §0 a §4, §5.5 a §5.8, §9.2
- **Depends on:** ART-001
- **Paths:** web/DESIGN.md, web/src/index.css, web/src/lib/ui/, web/src/App.tsx, web/public/design-lock/
- **Freeze-Allowed:** no
- **Test-First:** no (dirección visual: la elige Joahan mirando capturas)
- **Acceptance:**
  - Correr `/uak-design-lock` con `docs/DISENO-BRIEF.md`: rondas A y B, ALTO con las 8 capturas, ronda C, ALTO. Tope: 12 variantes y unos 720 mil tokens
  - `web/DESIGN.md` guarda la dirección elegida y la tabla de recetas con una fila por pantalla (P1 a P6)
  - P3 Mi pieza, P4 El lote y P2 La pieza bloqueadas con capturas en 390x844 y 1280x720; en P3 la escena es lo primero que se ve
  - `web/src/App.tsx` descubre `web/src/features/*/ruta.tsx`, así ninguna pantalla lo edita
  - Pasa `design-lint` y el veredicto de `design-critic`
- **Verify:** `test -s web/DESIGN.md && ls web/public/design-lock/screens/*-1280.png && bash .uak/bin/uak lint`
- **Next step:** `/uak-design-lock` y luego `bash .uak/bin/uak design round --screen landing --n 4 --seed 11 --creativity 3`
