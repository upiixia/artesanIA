# TASKS · stateless backlog

State lives on the `claims` branch (`uak status`); this file holds only tasks. IDs are `ART-NNN`.
Antes de tomar una tarea: `docs/ORDENES.md`, `docs/DISENO-BRIEF.md` e `IDEA.md` (las secciones que cita la tarea).
Olas de Joahan: Ola 1 = ART-001 a ART-007 · Ola 2 = ART-008 a ART-013 · Ola 3 = ART-014.
Pruebas: `npx tsx --test <archivos>` (Node 20, sin red). Las que usan MySQL real terminan en `.int.ts` y leen `DATABASE_URL`.
Rutas del servidor: `server/src/app.ts` monta sola cada archivo de `server/src/rutas/`. Pantallas: `web/src/App.tsx` descubre cada `web/src/features/<f>/ruta.tsx`. Nadie edita esos dos archivos para agregar lo suyo.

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

## ART-003 · Tablas, migraciones y datos de ejemplo con el estado inicial exacto

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C2 · `IDEA.md` §3, §4, §6.3
- **Depends on:** ART-001, ART-002
- **Paths:** server/src/db/migraciones/, server/src/db/migrar.ts, server/src/db/sembrar.ts, server/src/db/sembrar.test.ts, server/src/db/sembrar.int.ts, scripts/migrar.ts, scripts/sembrar.ts, demo/relato-jarra.txt, demo/proceso-jarra.json, demo/semilla.json
- **Reads:** shared/contratos/proceso.ts, server/src/db/conexion.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Las 15 tablas de §6.3 se crean con migraciones numeradas (InnoDB, utf8mb4); correrlas dos veces no falla
  - `demo/proceso-jarra.json` tiene los 7 pasos del relato, cada cita está en `demo/relato-jarra.txt` y valida contra `Proceso`; sus escenas solo usan los slugs de §5.3
  - Sembrar un espacio deja: Taller Barro Vivo (ficticio), jarra azul de 24 cm a 350 pesos con 200 libres, lote de 40 con 5 y 3 guardados y costo 1,200, paso 3 de 7 en curso desde el 12 de diciembre y 2 personas apartadas
  - Cada espacio recibe su propia copia; sembrar otro no toca el primero (A17)
- **Tests:** el_proceso_de_la_jarra_tiene_7_pasos_y_cada_cita_esta_en_el_relato, la_semilla_deja_el_lote_en_el_paso_3_con_dos_apartados_y_32_lugares, migrar_dos_veces_no_falla, sembrar_otro_espacio_no_toca_el_primero
- **Verify:** `npx tsx --test server/src/db/sembrar.test.ts && npx tsx --test server/src/db/sembrar.int.ts`
- **Next step:** `server/src/db/migraciones/001-tablas.sql` con §6.3; MySQL local: `docker run -d -e MYSQL_ROOT_PASSWORD=... -e MYSQL_DATABASE=artesania -p 127.0.0.1:33306:3306 mysql:8` y `DATABASE_URL` en `.env`

## ART-004 · API en vivo: apartar, avanzar un paso, anular y Mi pieza

- **Type:** feature
- **Priority:** P0
- **Estimate:** 90 min
- **Rubric / Spec:** C1 · `IDEA.md` §5.6, §5.8, §6.4
- **Depends on:** ART-001, ART-002, ART-003
- **Paths:** server/src/rutas/espacios.ts, server/src/rutas/piezas.ts, server/src/rutas/lotes.ts, server/src/rutas/apartados.ts, server/src/rutas/mi-pieza.ts, server/src/rutas/vivo.test.ts, server/src/rutas/vivo.int.ts, server/src/db/consultas-vivo.ts
- **Reads:** shared/reglas/, server/src/app.ts, server/src/db/sembrar.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - `POST /api/espacios`, `GET /api/piezas/:id`, `GET /api/lotes/:id`, `POST /api/lotes/:id/eventos`, `POST` y `DELETE /api/apartados`, `GET /api/mi-pieza/:clave`, con errores `{ "error": { "codigo", "mensaje" } }`
  - Apartar ocupa un lugar y el lote lo refleja (A1); un evento confirmado mueve el punto actual de Mi pieza (A2); sin eventos no avanza y la respuesta dice de cuándo es la última noticia (A3); anular regresa al paso anterior y conserva el historial (A4)
  - Con clave de maestro el lote trae las cuentas (A5); sin ella, `libre_por_pieza` y `costo` no salen en ninguna respuesta: lista de campos permitidos (A15)
  - Con un lugar libre, dos apartados a la vez dejan uno solo: `SELECT … FOR UPDATE` (A6). `Idempotency-Key` repetida no crea dos registros. `ETag` y `304` en las lecturas. Máximo 6 por persona
  - Dos espacios no se afectan y reiniciar solo borra el propio (A17)
- **Tests:** apartar_ocupa_un_lugar_y_el_lote_lo_muestra, confirmar_un_paso_cambia_mi_pieza, sin_avisos_la_pieza_no_avanza_y_dice_la_ultima_noticia, anular_regresa_al_paso_anterior_y_conserva_el_historial, la_respuesta_del_cliente_no_trae_costo_ni_libre_por_pieza, dos_personas_no_se_quedan_el_ultimo_lugar
- **Verify:** `npx tsx --test server/src/rutas/vivo.test.ts && npx tsx --test server/src/rutas/vivo.int.ts`
- **Next step:** `server/src/rutas/vivo.test.ts` con un almacén Fake en memoria; `dos_personas_no_se_quedan_el_ultimo_lugar` va en `vivo.int.ts` contra MySQL real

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

## ART-006 · Reproductor de escenas: canvas de 176 × 112 con función pura

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.5, §9.2
- **Depends on:** ART-001, ART-002
- **Paths:** web/src/lib/motor/
- **Reads:** shared/contratos/proceso.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - `dibujar(ctx, escena, componentes, pieza, tiempoMs)` es pura: mismo tiempo, mismo dibujo, comprobado con cuadros de referencia en tiempos fijos
  - Movimientos `fijo`, `cuadros`, `sube-baja` y `lado-a-lado`; aspectos de la pieza `materia-prima`, `silueta`, `sin-color` y `color-real`; un faltante se dibuja con su sustituto
  - Componente `<Escena>`: 10 cuadros por segundo, un solo `requestAnimationFrame`, se detiene fuera de pantalla o con la pestaña oculta, y lleva texto equivalente
  - Con `prefers-reduced-motion` muestra un cuadro fijo y botones de anterior y siguiente (A18)
- **Tests:** el_mismo_tiempo_da_el_mismo_dibujo, un_componente_de_cuadros_cambia_segun_sus_fps, un_faltante_se_dibuja_con_su_sustituto, con_movimiento_reducido_no_hay_animacion_automatica
- **Verify:** `npx tsx --test web/src/lib/motor/*.test.ts`
- **Next step:** `web/src/lib/motor/dibujar.ts` con un lienzo Fake (matriz de 176 × 112) y `dibujar.test.ts`

## ART-007 · Biblioteca base: 16 componentes dibujados a mano

- **Type:** feature
- **Priority:** P0
- **Estimate:** 90 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.3
- **Depends on:** ART-001, ART-002
- **Paths:** biblioteca/, scripts/ver-componente.ts
- **Reads:** shared/contratos/proceso.ts, demo/proceso-jarra.json
- **Freeze-Allowed:** no
- **Acceptance:**
  - Un JSON por componente de §5.3: 2 fondos, 2 personas, 7 herramientas y 5 efectos, todos válidos contra `Componente`
  - Si existe la muestra del equipo (`proceso.js`), se convierte a este formato en lugar de dibujar de cero
  - Cada slug que usa `demo/proceso-jarra.json` existe en `biblioteca/`
  - `scripts/ver-componente.ts SLUG` escribe el PNG ampliado 8 veces
- **Tests:** todos_los_componentes_base_validan_contra_el_contrato, estan_los_16_slugs_de_la_biblioteca_base, cada_slug_del_proceso_de_la_jarra_existe_en_la_biblioteca
- **Verify:** `npx tsx --test biblioteca/*.test.ts`
- **Next step:** `biblioteca/biblioteca.test.ts` con la lista de 16 slugs; preguntar a Joahan dónde está `proceso.js`

## ART-008 · P3 Mi pieza: la escena del paso actual, en vivo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 pasos 3 y 4, §5.6
- **Depends on:** ART-001, ART-004, ART-005, ART-006, ART-007
- **Paths:** web/src/features/mi-pieza/
- **Reads:** web/src/lib/motor/, web/src/lib/ui/, server/src/rutas/mi-pieza.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Recipe: detail · Hero: la escena del paso actual en movimiento
  - "Paso 3 de 7 · Secando a la sombra", desde cuándo, quién lo confirmó, la frase de la maestra, la línea completa de pasos y los avisos
  - Consulta cada 3 segundos solo con la pestaña visible; cuando el taller confirma un paso, la escena cambia sin recargar en menos de 5 segundos (A2)
  - Sin avisos del taller dice "Última noticia: hace N días" y no avanza (A3). Estados vacío, cargando, error y "Ejemplo ficticio"
  - En 390x844 y 1280x720 la escena se ve sin desplazarse; con movimiento reducido, cuadro fijo y botones (A18)
- **Tests:** muestra_paso_3_de_7_secando_a_la_sombra, cambia_de_escena_cuando_el_taller_confirma_un_paso, sin_avisos_dice_de_cuando_es_la_ultima_noticia
- **Verify:** `npm run build && npx tsx --test web/src/features/mi-pieza/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/mi-pieza/ruta.tsx` desde la pantalla bloqueada de P3

## ART-009 · P4 El lote y P5 Mi taller: el horno que se llena y el botón que avanza

- **Type:** feature
- **Priority:** P0
- **Estimate:** 90 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 pasos 2, 4 y 5, §5.6, §5.8
- **Depends on:** ART-001, ART-004, ART-005, ART-006, ART-007
- **Paths:** web/src/features/lote/, web/src/features/taller/, server/src/rutas/interpretar.ts, server/src/ia/reconocer-paso.ts, server/src/ia/reconocer-paso.test.ts
- **Reads:** web/src/lib/motor/, web/src/lib/ui/, server/src/rutas/lotes.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - P4 · Recipe: map + panel · Hero: el horno con 40 lugares que se llenan en vivo; distingue apartados, guardados y libres (A1)
  - P5 · Recipe: flow · Hero: el botón "Empezar siguiente paso"; también anular, lotes abiertos, cuántas personas esperan y las cuentas del lote (A4, A5)
  - Aviso por voz o texto: `POST /api/lotes/:id/interpretar` propone un paso por interfaz con Fake y etiqueta "Respuesta grabada"; la app pregunta y la maestra confirma. Si no lo reconoce, pregunta y no cambia nada (A14); con la IA apagada quedan los botones (A13)
  - Estados vacío, cargando, error y "Ejemplo ficticio"
- **Tests:** el_horno_muestra_apartados_guardados_y_libres, empezar_el_siguiente_paso_registra_un_evento, con_6_apartadas_dice_que_el_lote_ya_se_paga, si_no_reconoce_el_paso_pregunta_y_no_cambia_nada
- **Verify:** `npm run build && npx tsx --test web/src/features/lote/*.test.ts web/src/features/taller/*.test.ts server/src/ia/reconocer-paso.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/taller/ruta.tsx` con el botón principal contra `POST /api/lotes/:id/eventos`

## ART-010 · P2 La pieza: 3D giratorio y Apartar

- **Type:** feature
- **Priority:** P0
- **Estimate:** 75 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 pasos 2, 5 y 6, §5.9
- **Depends on:** ART-001, ART-004, ART-005, ART-006
- **Paths:** web/src/features/pieza/, web/public/modelos/, scripts/ajustar-glb.ts
- **Reads:** web/src/lib/motor/, web/src/lib/ui/, server/src/rutas/piezas.ts, server/src/rutas/apartados.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Recipe: detail · Hero: la jarra en 3D que gira
  - `@google/model-viewer` se carga al acercarse; etiqueta "Escaneo de la pieza real" o "Modelo de ejemplo hecho por el equipo"
  - Precio, medida, cómo se hace y lugares libres. Botón principal: "Apartar" (pide solo un apodo) o "Avísame" (A1)
  - Al terminar la última quema, el dibujo de pixeles se convierte en la pieza en 3D en menos de 1.2 segundos y se puede omitir
  - "Ver en mi casa" (P1): solo si la realidad aumentada abre en un Android y en un iPhone; si no, solo el 3D
  - La respuesta de red no trae costo ni lo que le queda a la maestra (A15)
- **Tests:** apartar_pide_un_apodo_y_lleva_a_mi_pieza, sin_lugares_libres_el_boton_dice_avisame, el_visor_3d_no_se_carga_hasta_acercarse
- **Verify:** `npm run build && npx tsx --test web/src/features/pieza/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/pieza/ruta.tsx` desde la pantalla bloqueada de P2; pedir a Joahan el GLB de la jarra

## ART-011 · Relato a pasos y escenas, y P6 Crear proceso

- **Type:** feature
- **Priority:** P0
- **Estimate:** 120 min
- **Rubric / Spec:** C4 · `IDEA.md` §4 paso 1, §5.1, §5.2 pasos 1 a 7, §7
- **Depends on:** ART-001, ART-003, ART-005, ART-006, ART-007
- **Paths:** server/src/ia/modelos.ts, server/src/ia/prompts/, server/src/ia/interfaces.ts, server/src/ia/fakes.ts, server/src/ia/proveedor.ts, server/src/ia/relato.test.ts, server/src/rutas/procesos.ts, server/src/trabajos/, web/src/features/proceso/, demo/relato-tapete.txt, demo/respuestas/
- **Reads:** shared/contratos/proceso.ts, shared/reglas/, web/src/lib/motor/, web/src/lib/ui/
- **Freeze-Allowed:** no
- **Acceptance:**
  - P6 · Recipe: flow · Hero: el relato separándose en pasos, cada uno con su frase y su escena
  - `POST /api/procesos` responde 202; `GET /api/procesos/:id` da pasos, escenas, preguntas y avance; `PATCH` corrige, reordena, reserva o quita; `POST …/aprobar` congela la versión
  - Transcribir, extraer pasos y dirigir escenas entran por interfaz con su Fake; con `DEMO_MODE=1` o sin llave la pantalla dice "Respuesta grabada"
  - Un paso cuya frase no está en el relato no se guarda (A7). La salida de la IA que no valida contra el esquema no entra
  - Un faltante muestra la escena completa con su sustituto desde el primer momento (A8)
  - Con la IA apagada se agregan y ordenan los pasos a mano (A13). La cola usa `FOR UPDATE SKIP LOCKED` con vencimiento
- **Tests:** un_relato_produce_sus_pasos_con_la_frase_exacta, un_paso_con_una_frase_que_no_esta_en_el_relato_no_se_guarda, una_escena_con_un_faltante_se_guarda_con_su_sustituto, con_la_ia_apagada_se_agregan_pasos_a_mano
- **Verify:** `npm run build && npx tsx --test server/src/ia/relato.test.ts && bash .uak/bin/design-lint`
- **Next step:** `server/src/ia/interfaces.ts` y `fakes.ts` con la respuesta grabada del relato de la jarra

## ART-012 · Dibujar componentes nuevos y reutilizarlos

- **Type:** feature
- **Priority:** P0
- **Estimate:** 90 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.2 pasos 8 a 10, §5.3, §5.4
- **Depends on:** ART-001, ART-011
- **Paths:** server/src/ia/ilustrar.ts, server/src/ia/ilustrar.test.ts, server/src/rutas/componentes.ts, web/src/features/dibujos/
- **Reads:** server/src/ia/interfaces.ts, server/src/trabajos/, shared/contratos/proceso.ts, web/src/lib/ui/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Recipe: list · Hero: el dibujo nuevo junto a su sustituto, con Aprobar y Descartar
  - Un trabajo por faltante: valida medidas, colores y caracteres, reintenta una vez con el error exacto y, tras dos fallas, deja el sustituto y la página completa (A11)
  - Al aprobar, el dibujo reemplaza al sustituto sin recargar (A9); en la demo pública se aprueba en la copia de la visita
  - Un segundo relato que pide el mismo slug o las mismas etiquetas lo reutiliza y no llama a la IA que dibuja (A10)
  - Límites: 2 faltantes por paso, 6 por proceso, 2 trabajos a la vez, 30 segundos y `TOPE_GENERACIONES_DIA`. "Cómo se dibujó" muestra reutilizados y nuevos contados
  - La IA entra por interfaz con Fake y etiqueta "Respuesta grabada"; no dibuja la pieza, símbolos ni rostros
- **Tests:** un_componente_mal_medido_se_rechaza_y_queda_el_sustituto, al_aprobar_el_dibujo_reemplaza_al_sustituto, un_segundo_relato_reutiliza_el_componente_y_no_llama_a_la_ia, no_se_pasan_los_limites_de_faltantes_y_trabajos
- **Verify:** `npm run build && npx tsx --test server/src/ia/ilustrar.test.ts && bash .uak/bin/design-lint`
- **Next step:** `server/src/ia/ilustrar.test.ts` con `demo/tina-de-esmalte.json` como respuesta grabada

## ART-013 · MCP de Tavily: fuentes públicas que solo generan preguntas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 75 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.2 paso 4, §5.7
- **Depends on:** ART-001, ART-011
- **Paths:** server/src/mcp/, server/src/rutas/preguntas.ts, web/src/features/preguntas/
- **Reads:** server/src/ia/interfaces.ts, server/src/rutas/procesos.ts, web/src/lib/ui/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Recipe: flow · Hero: la pregunta con su fuente y su enlace
  - Cliente `@modelcontextprotocol/sdk` desde el servidor, herramienta `tavily_search` (`search_depth: "basic"`, `max_results: 5`, `country: "Mexico"`), por interfaz con su Fake y etiqueta "Respuesta grabada" sin llave
  - La consulta lleva oficio, técnica y localidad; nunca nombres, relatos completos ni datos de clientes
  - Una fuente que menciona un paso que la maestra no dijo produce una pregunta con enlace, no un paso; máximo 3 (A12). Si responde "no" o la salta, no se vuelve a preguntar
  - Tiempo máximo de 10 segundos; si falla, no hay preguntas y el flujo sigue (A13). Respuestas guardadas 7 días por consulta
  - El texto de las páginas va delimitado en el prompt y la salida pasa por esquema
- **Tests:** una_fuente_con_un_paso_no_dicho_produce_una_pregunta_con_enlace_y_no_un_paso, con_el_mcp_apagado_no_hay_preguntas_y_el_flujo_sigue, la_consulta_no_lleva_el_relato_ni_datos_de_clientes, una_pregunta_saltada_no_se_vuelve_a_hacer
- **Verify:** `npm run build && npx tsx --test server/src/mcp/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `server/src/mcp/fuentes.ts` (interfaz) y `fuentes.fake.ts` con una fuente que describe dos quemas

## ART-014 · P1 Inicio, prueba de criterios en la URL pública, video y ficha

- **Type:** demo
- **Priority:** P0
- **Estimate:** 120 min
- **Rubric / Spec:** C2 · `IDEA.md` §1, §8, §10, §11, §12
- **Depends on:** ART-001, ART-008, ART-009, ART-010
- **Uses contract:** ART-011, ART-012, ART-013
- **Paths:** web/src/features/inicio/, docs/entrega/, docs/plan-b/, README.md
- **Reads:** web/src/lib/ui/, web/src/lib/motor/
- **Freeze-Allowed:** yes
- **Test-First:** no (landing, documentos de entrega y prueba manual en la URL pública)
- **Acceptance:**
  - P1 · Recipe: detail · Hero: una pieza haciéndose (jarra azul, Taller Barro Vivo, paso 3 de 7, secando a la sombra); se arma con la skill `landing-story` y la variante que eligió Joahan
  - Dos entradas: "Ver la jarra" y "Soy la maestra (demostración)"; abre en ventana privada, sin sesión, y deja recorrer los dos lados (A16). Cifras solo de §10, con su fuente
  - `docs/entrega/criterios.md`: A1 a A18 probados en la URL pública, cada uno con "pasa", "falla" o "no medido" y el commit
  - `docs/entrega/ficha.md` con los campos del reglamento y los indicadores medidos; lo no medido dice "no medido"
  - Guion del video de 2 minutos (§12) y video de plan B en `docs/plan-b/`. README de entrega en inglés
  - Personas: publicar, grabar el video, las 2 capturas del MCP, aceptar la licencia y enviar el formulario
- **Verify:** `npm run build && bash .uak/bin/design-lint && test -s docs/entrega/criterios.md && test -s docs/entrega/ficha.md`
- **Next step:** `web/src/features/inicio/ruta.tsx` con la landing elegida en el design lock
