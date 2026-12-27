# Backlog published on claims (uak plan)

Append-only; added to .uak/TASKS.md from main. Why: adding tasks never waits for a PR.
## ART-001 · Página mínima: Express entrega React con Vite, guarda en MySQL y pide el micrófono

- **Type:** setup
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C6 · `IDEA.md` §9 bloque 0, §9.1, §13
- **Depends on:** None
- **Paths:** package.json, package-lock.json, .env.example, server/tsconfig.json, server/src/index.ts, server/src/app.ts, server/src/app.test.ts, server/src/db/conexion.ts, web/index.html, web/vite.config.ts, web/tsconfig.json, web/src/main.tsx, web/src/minima/
- **Freeze-Allowed:** no
- **Acceptance:** `npm install`, `npm run build` y `npm start` dejan un solo proceso que entrega la interfaz compilada y la API en `/api`, Un botón guarda un registro en MySQL y la página muestra los guardados; otro botón pide permiso del micrófono y dice si se concedió, Sin `DATABASE_URL` el servidor arranca y la API responde 503 con `{ "error": { "codigo", "mensaje" } }`, `app.ts` monta cada archivo de `server/src/rutas/` sin editarse; `package.json` ya trae las dependencias de todas las tareas, Persona (Joahan): da Update en Think4ever y prueba desde otro celular en la URL pública. Sin eso no empieza ninguna función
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
- **Acceptance:** `shared/contratos/proceso.ts` y `shared/reglas/` llevan el código de §6.1 y §6.2 tal cual, Los dos ejemplos de §6.1 validan; un componente mal medido, con color fuera de la paleta o con campos de más se rechaza (A11), `cuentas`: 6 jarras pagan el lote, 5 no, 14 dejan 1,600 libres (A5). `puntoActual`: sin eventos no avanza (A3) y anular regresa al paso anterior (A4). `citaExiste`: una frase que no está en el relato da falso (A7)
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
- **Acceptance:** Las 15 tablas de §6.3 se crean con migraciones numeradas (InnoDB, utf8mb4); correrlas dos veces no falla, `demo/proceso-jarra.json` tiene los 7 pasos del relato, cada cita está en `demo/relato-jarra.txt` y valida contra `Proceso`; sus escenas solo usan los slugs de §5.3, Sembrar un espacio deja: Taller Barro Vivo (ficticio), jarra azul de 24 cm a 350 pesos con 200 libres, lote de 40 con 5 y 3 guardados y costo 1,200, paso 3 de 7 en curso desde el 12 de diciembre y 2 personas apartadas, Cada espacio recibe su propia copia; sembrar otro no toca el primero (A17)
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
- **Acceptance:** `POST /api/espacios`, `GET /api/piezas/:id`, `GET /api/lotes/:id`, `POST /api/lotes/:id/eventos`, `POST` y `DELETE /api/apartados`, `GET /api/mi-pieza/:clave`, con errores `{ "error": { "codigo", "mensaje" } }`, Apartar ocupa un lugar y el lote lo refleja (A1); un evento confirmado mueve el punto actual de Mi pieza (A2); sin eventos no avanza y la respuesta dice de cuándo es la última noticia (A3); anular regresa al paso anterior y conserva el historial (A4), Con clave de maestro el lote trae las cuentas (A5); sin ella, `libre_por_pieza` y `costo` no salen en ninguna respuesta: lista de campos permitidos (A15), Con un lugar libre, dos apartados a la vez dejan uno solo: `SELECT … FOR UPDATE` (A6). `Idempotency-Key` repetida no crea dos registros. `ETag` y `304` en las lecturas. Máximo 6 por persona, Dos espacios no se afectan y reiniciar solo borra el propio (A17)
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
- **Acceptance:** Correr `/uak-design-lock` con `docs/DISENO-BRIEF.md`: rondas A y B, ALTO con las 8 capturas, ronda C, ALTO. Tope: 12 variantes y unos 720 mil tokens, `web/DESIGN.md` guarda la dirección elegida y la tabla de recetas con una fila por pantalla (P1 a P6), P3 Mi pieza, P4 El lote y P2 La pieza bloqueadas con capturas en 390x844 y 1280x720; en P3 la escena es lo primero que se ve, `web/src/App.tsx` descubre `web/src/features/*/ruta.tsx`, así ninguna pantalla lo edita, Pasa `design-lint` y el veredicto de `design-critic`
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
- **Acceptance:** `dibujar(ctx, escena, componentes, pieza, tiempoMs)` es pura: mismo tiempo, mismo dibujo, comprobado con cuadros de referencia en tiempos fijos, Movimientos `fijo`, `cuadros`, `sube-baja` y `lado-a-lado`; aspectos de la pieza `materia-prima`, `silueta`, `sin-color` y `color-real`; un faltante se dibuja con su sustituto, Componente `<Escena>`: 10 cuadros por segundo, un solo `requestAnimationFrame`, se detiene fuera de pantalla o con la pestaña oculta, y lleva texto equivalente, Con `prefers-reduced-motion` muestra un cuadro fijo y botones de anterior y siguiente (A18)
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
- **Acceptance:** Un JSON por componente de §5.3: 2 fondos, 2 personas, 7 herramientas y 5 efectos, todos válidos contra `Componente`, Si existe la muestra del equipo (`proceso.js`), se convierte a este formato en lugar de dibujar de cero, Cada slug que usa `demo/proceso-jarra.json` existe en `biblioteca/`, `scripts/ver-componente.ts SLUG` escribe el PNG ampliado 8 veces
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
- **Acceptance:** Recipe: detail · Hero: la escena del paso actual en movimiento, "Paso 3 de 7 · Secando a la sombra", desde cuándo, quién lo confirmó, la frase de la maestra, la línea completa de pasos y los avisos, Consulta cada 3 segundos solo con la pestaña visible; cuando el taller confirma un paso, la escena cambia sin recargar en menos de 5 segundos (A2), Sin avisos del taller dice "Última noticia: hace N días" y no avanza (A3). Estados vacío, cargando, error y "Ejemplo ficticio", En 390x844 y 1280x720 la escena se ve sin desplazarse; con movimiento reducido, cuadro fijo y botones (A18)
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
- **Acceptance:** P4 · Recipe: map + panel · Hero: el horno con 40 lugares que se llenan en vivo; distingue apartados, guardados y libres (A1), P5 · Recipe: flow · Hero: el botón "Empezar siguiente paso"; también anular, lotes abiertos, cuántas personas esperan y las cuentas del lote (A4, A5), Aviso por voz o texto: `POST /api/lotes/:id/interpretar` propone un paso por interfaz con Fake y etiqueta "Respuesta grabada"; la app pregunta y la maestra confirma. Si no lo reconoce, pregunta y no cambia nada (A14); con la IA apagada quedan los botones (A13), Estados vacío, cargando, error y "Ejemplo ficticio"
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
- **Acceptance:** Recipe: detail · Hero: la jarra en 3D que gira, `@google/model-viewer` se carga al acercarse; etiqueta "Escaneo de la pieza real" o "Modelo de ejemplo hecho por el equipo", Precio, medida, cómo se hace y lugares libres. Botón principal: "Apartar" (pide solo un apodo) o "Avísame" (A1), Al terminar la última quema, el dibujo de pixeles se convierte en la pieza en 3D en menos de 1.2 segundos y se puede omitir, "Ver en mi casa" (P1): solo si la realidad aumentada abre en un Android y en un iPhone; si no, solo el 3D, La respuesta de red no trae costo ni lo que le queda a la maestra (A15)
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
- **Acceptance:** P6 · Recipe: flow · Hero: el relato separándose en pasos, cada uno con su frase y su escena, `POST /api/procesos` responde 202; `GET /api/procesos/:id` da pasos, escenas, preguntas y avance; `PATCH` corrige, reordena, reserva o quita; `POST …/aprobar` congela la versión, Transcribir, extraer pasos y dirigir escenas entran por interfaz con su Fake; con `DEMO_MODE=1` o sin llave la pantalla dice "Respuesta grabada", Un paso cuya frase no está en el relato no se guarda (A7). La salida de la IA que no valida contra el esquema no entra, Un faltante muestra la escena completa con su sustituto desde el primer momento (A8), Con la IA apagada se agregan y ordenan los pasos a mano (A13). La cola usa `FOR UPDATE SKIP LOCKED` con vencimiento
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
- **Acceptance:** Recipe: list · Hero: el dibujo nuevo junto a su sustituto, con Aprobar y Descartar, Un trabajo por faltante: valida medidas, colores y caracteres, reintenta una vez con el error exacto y, tras dos fallas, deja el sustituto y la página completa (A11), Al aprobar, el dibujo reemplaza al sustituto sin recargar (A9); en la demo pública se aprueba en la copia de la visita, Un segundo relato que pide el mismo slug o las mismas etiquetas lo reutiliza y no llama a la IA que dibuja (A10), Límites: 2 faltantes por paso, 6 por proceso, 2 trabajos a la vez, 30 segundos y `TOPE_GENERACIONES_DIA`. "Cómo se dibujó" muestra reutilizados y nuevos contados, La IA entra por interfaz con Fake y etiqueta "Respuesta grabada"; no dibuja la pieza, símbolos ni rostros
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
- **Acceptance:** Recipe: flow · Hero: la pregunta con su fuente y su enlace, Cliente `@modelcontextprotocol/sdk` desde el servidor, herramienta `tavily_search` (`search_depth: "basic"`, `max_results: 5`, `country: "Mexico"`), por interfaz con su Fake y etiqueta "Respuesta grabada" sin llave, La consulta lleva oficio, técnica y localidad; nunca nombres, relatos completos ni datos de clientes, Una fuente que menciona un paso que la maestra no dijo produce una pregunta con enlace, no un paso; máximo 3 (A12). Si responde "no" o la salta, no se vuelve a preguntar, Tiempo máximo de 10 segundos; si falla, no hay preguntas y el flujo sigue (A13). Respuestas guardadas 7 días por consulta, El texto de las páginas va delimitado en el prompt y la salida pasa por esquema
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
- **Acceptance:** P1 · Recipe: detail · Hero: una pieza haciéndose (jarra azul, Taller Barro Vivo, paso 3 de 7, secando a la sombra); se arma con la skill `landing-story` y la variante que eligió Joahan, Dos entradas: "Ver la jarra" y "Soy la maestra (demostración)"; abre en ventana privada, sin sesión, y deja recorrer los dos lados (A16). Cifras solo de §10, con su fuente, `docs/entrega/criterios.md`: A1 a A18 probados en la URL pública, cada uno con "pasa", "falla" o "no medido" y el commit, `docs/entrega/ficha.md` con los campos del reglamento y los indicadores medidos; lo no medido dice "no medido", Guion del video de 2 minutos (§12) y video de plan B en `docs/plan-b/`. README de entrega en inglés, Personas: publicar, grabar el video, las 2 capturas del MCP, aceptar la licencia y enviar el formulario
- **Verify:** `npm run build && bash .uak/bin/design-lint && test -s docs/entrega/criterios.md && test -s docs/entrega/ficha.md`
- **Next step:** `web/src/features/inicio/ruta.tsx` con la landing elegida en el design lock
## ART-015 · Datos de ejemplo: relato, proceso de la jarra y estado inicial

- **Type:** contract
- **Priority:** P0
- **Estimate:** 30 min
- **Rubric / Spec:** C2 · `IDEA.md` §3, §4, §5.3
- **Depends on:** ART-001, ART-002
- **Paths:** demo/relato-jarra.txt, demo/proceso-jarra.json, demo/semilla.json, demo/demo.test.ts
- **Freeze-Allowed:** no
- **Acceptance:** `demo/relato-jarra.txt` con el relato de §3 tal cual, `demo/proceso-jarra.json`: 7 pasos, cada cita está en el relato, valida contra `Proceso` y sus escenas solo usan los 16 slugs de §5.3, `demo/semilla.json`: Taller Barro Vivo (ficticio), jarra azul de 24 cm a 350 pesos con 200 libres, lote de 40 con 5 y 3 guardados y costo 1,200, paso 3 de 7 en curso desde el 12 de diciembre y 2 personas apartadas (solo apodos)
- **Tests:** el_proceso_de_la_jarra_tiene_7_pasos_y_valida, cada_cita_esta_en_el_relato, las_escenas_solo_usan_slugs_de_la_biblioteca_base, la_semilla_deja_32_lugares_para_apartar_y_2_apartados
- **Verify:** `npx tsx --test demo/demo.test.ts`
- **Next step:** `demo/relato-jarra.txt` y `demo/demo.test.ts`

## ART-016 · Sembrar una copia de la demo por espacio

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §3, §6.3, §9 ética
- **Depends on:** ART-001, ART-003, ART-015
- **Paths:** server/src/db/sembrar.ts, server/src/db/sembrar.int.test.ts, scripts/sembrar.ts
- **Freeze-Allowed:** no
- **Acceptance:** `sembrar(pool, espacioId)` crea taller, pieza, proceso aprobado con sus 7 pasos, lote, eventos hasta el paso 3 y 2 apartados, desde `demo/semilla.json` y `demo/proceso-jarra.json`, Cada espacio recibe su propia copia con sus claves; sembrar otro no toca el primero (A17). Borrar un espacio borra solo lo suyo
- **Tests:** la_semilla_deja_el_lote_en_el_paso_3_con_dos_apartados, sembrar_otro_espacio_no_toca_el_primero, borrar_un_espacio_borra_solo_lo_suyo
- **Verify:** `npx tsx --test server/src/db/sembrar.int.test.ts`
- **Next step:** `server/src/db/sembrar.int.test.ts` contra el MySQL local

## ART-017 · API: espacios por visita y la pieza pública

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §6.4, §9 ética
- **Depends on:** ART-001, ART-002, ART-003
- **Uses contract:** ART-016
- **Paths:** server/src/rutas/espacios.ts, server/src/rutas/piezas.ts, server/src/rutas/espacios.test.ts, server/src/db/consultas-espacios.ts
- **Freeze-Allowed:** no
- **Acceptance:** `POST /api/espacios` crea la copia de la visita y devuelve sus claves; "Reiniciar" borra solo la propia (A17). Los espacios de visita se borran a las 48 horas, `GET /api/piezas/:id` da pieza, proceso aprobado y lote abierto con lista de campos permitidos: sin `libre_por_pieza` ni `costo` (A15), Sin sesión ni cuenta: todo funciona en ventana privada (A16)
- **Tests:** crear_un_espacio_devuelve_sus_claves, reiniciar_solo_borra_el_espacio_propio, la_pieza_publica_no_trae_libre_por_pieza_ni_costo
- **Verify:** `npx tsx --test server/src/rutas/espacios.test.ts`
- **Next step:** `server/src/rutas/espacios.test.ts` con un almacén Fake en memoria

## ART-018 · API: apartar un lugar sin que dos se queden el mismo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §5.8, §6.4
- **Depends on:** ART-001, ART-002, ART-003
- **Uses contract:** ART-016
- **Paths:** server/src/rutas/apartados.ts, server/src/rutas/apartados.test.ts, server/src/rutas/apartados.int.ts, server/src/db/consultas-apartados.ts
- **Freeze-Allowed:** no
- **Acceptance:** `POST /api/apartados` (solo apodo), `DELETE /api/apartados/:id` y `POST /api/apartados/:id/confirmar`; lugares = capacidad − guardados; máximo 6 por persona; solo hasta el paso límite, Apartar ocupa un lugar y el lote lo refleja (A1). Con un lugar libre, dos a la vez dejan uno solo: `SELECT … FOR UPDATE` sobre el lote (A6), `Idempotency-Key` repetida no crea dos apartados. Sin lugares, la persona queda en la fila con su turno
- **Tests:** apartar_ocupa_un_lugar_y_el_lote_lo_muestra, dos_personas_no_se_quedan_el_ultimo_lugar, nadie_aparta_mas_de_6, la_misma_llave_de_idempotencia_no_crea_dos_apartados
- **Verify:** `npx tsx --test server/src/rutas/apartados.test.ts && npx tsx --test server/src/rutas/apartados.int.ts`
- **Next step:** `apartados.test.ts` con Fake; `dos_personas_no_se_quedan_el_ultimo_lugar` va en `apartados.int.ts` contra MySQL real

## ART-019 · Integración de punta a punta contra MySQL real

- **Type:** integration
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §9.2, §11 A1 a A6
- **Depends on:** ART-001, ART-004, ART-016, ART-017, ART-018
- **Paths:** server/src/integracion/
- **Freeze-Allowed:** yes
- **Acceptance:** Una prueba recorre el camino de la demo con el servidor real y MySQL: crear espacio, apartar, avanzar al horno, leer Mi pieza, anular y revisar las cuentas con 5, 6 y 14 jarras, Deja pasando A1 a A6, A15 y A17 juntos
- **Tests:** el_camino_de_la_demo_pasa_de_punta_a_punta, con_6_se_paga_con_5_no_y_con_14_quedan_1600
- **Verify:** `npx tsx --test server/src/integracion/demo.int.ts`
- **Next step:** `server/src/integracion/demo.int.ts` levantando `crearApp` con el pool real

## ART-020 · Componente Escena: reloj, pausa y movimiento reducido

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C3 · `IDEA.md` §5.5, §9.2
- **Depends on:** ART-001, ART-006
- **Paths:** web/src/lib/motor/Escena.tsx, web/src/lib/motor/reloj.ts, web/src/lib/motor/reloj.test.ts
- **Freeze-Allowed:** no
- **Acceptance:** `<Escena>` pinta con `dibujar` a 10 cuadros por segundo, ampliado sin suavizar, con un solo `requestAnimationFrame` por página, Se detiene fuera de pantalla o con la pestaña oculta. Lleva texto equivalente: "Paso 3 de 7: secando a la sombra", Con `prefers-reduced-motion` muestra un cuadro fijo y botones de anterior y siguiente (A18)
- **Tests:** el_reloj_avanza_a_10_cuadros_por_segundo, se_detiene_con_la_pestana_oculta, con_movimiento_reducido_no_hay_animacion_automatica
- **Verify:** `npm run build && npx tsx --test web/src/lib/motor/reloj.test.ts`
- **Next step:** `web/src/lib/motor/reloj.ts` con reloj inyectable y su prueba

## ART-021 · La pieza en pixeles: 40 de alto, 14 colores y sus aspectos

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.5
- **Depends on:** ART-001, ART-002
- **Paths:** web/src/lib/motor/pieza.ts, web/src/lib/motor/pieza.test.ts
- **Freeze-Allowed:** no
- **Acceptance:** Reduce una imagen (del 3D o de la foto) a 40 pixeles de alto y 14 colores; la misma a 15 pixeles para los lugares del lote, Aspectos `materia-prima`, `silueta`, `sin-color` y `color-real`; en "pintar" el color aparece de arriba hacia abajo según el tiempo, Funciones puras sobre matrices de pixeles, sin DOM
- **Tests:** reduce_a_40_de_alto_y_14_colores_como_maximo, la_silueta_no_tiene_colores_de_la_pieza, al_pintar_el_color_baja_con_el_tiempo
- **Verify:** `npx tsx --test web/src/lib/motor/pieza.test.ts`
- **Next step:** `web/src/lib/motor/pieza.test.ts` con una imagen de prueba de 8 × 8

## ART-022 · Biblioteca base: las 7 herramientas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.3
- **Depends on:** ART-001, ART-002
- **Paths:** biblioteca/herramientas/
- **Freeze-Allowed:** no
- **Acceptance:** `torno`, `mesa`, `pincel`, `repisa`, `horno`, `cubeta` y `herramienta-generica`, un JSON por componente, válidos contra `Componente`, con etiquetas del oficio, Se entiende qué es cada una a 1 metro, ampliada 8 veces. Paleta de la casa, sin letra ni símbolos
- **Tests:** las_7_herramientas_validan_contra_el_contrato, cada_herramienta_tiene_etiquetas_del_oficio
- **Verify:** `npx tsx --test biblioteca/herramientas/*.test.ts`
- **Next step:** `biblioteca/herramientas/herramientas.test.ts` con la lista de 7 slugs

## ART-023 · Biblioteca base: los 5 efectos animados

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.3
- **Depends on:** ART-001, ART-002
- **Paths:** biblioteca/efectos/
- **Freeze-Allowed:** no
- **Acceptance:** `fuego`, `humo`, `polvo`, `gotas` y `sol-y-luna`, cada uno con 2 a 4 cuadros, válidos contra `Componente`, El fuego es lo único que brilla; el humo sube
- **Tests:** los_5_efectos_validan_contra_el_contrato, cada_efecto_tiene_de_2_a_4_cuadros
- **Verify:** `npx tsx --test biblioteca/efectos/*.test.ts`
- **Next step:** `biblioteca/efectos/efectos.test.ts` con la lista de 5 slugs

## ART-024 · Índice de la biblioteca, carga a la base y `ver-componente`

- **Type:** integration
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.3, §9.1
- **Depends on:** ART-001, ART-007, ART-015, ART-022, ART-023
- **Paths:** biblioteca/indice.ts, biblioteca/indice.test.ts, scripts/ver-componente.ts, server/src/db/sembrar-biblioteca.ts
- **Freeze-Allowed:** no
- **Acceptance:** `biblioteca/indice.ts` exporta los 16 componentes base ya validados; cada slug que usa `demo/proceso-jarra.json` existe, `sembrar-biblioteca.ts` los guarda en `componentes` como `base` y `aprobado`, comunes a todos los espacios, sin duplicar, `scripts/ver-componente.ts SLUG` escribe el PNG ampliado 8 veces
- **Tests:** estan_los_16_slugs_de_la_biblioteca_base, cada_slug_del_proceso_de_la_jarra_existe_en_la_biblioteca, ver_componente_escribe_un_png_8_veces_mas_grande
- **Verify:** `npx tsx --test biblioteca/indice.test.ts`
- **Next step:** `biblioteca/indice.test.ts`

## ART-025 · P5 Mi taller: el botón que avanza, anular y las cuentas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 pasos 4 y 5, §5.6, §5.8
- **Depends on:** ART-001, ART-004, ART-005
- **Uses contract:** ART-026
- **Paths:** web/src/features/taller/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: flow · Hero: el botón "Empezar siguiente paso", Confirmar registra el evento; "Anular" lo deshace con otro evento (A4). Entra con la clave de maestro de la visita, Lotes abiertos, cuántas personas esperan cada pieza y las cuentas: con 6 dice que el lote ya se paga, con 5 no, con 14 dice 1,600 libres (A5), Pasado el tiempo que dijo, pregunta "¿Ya terminó de secar?". Estados vacío, cargando, error y "Ejemplo ficticio"
- **Tests:** empezar_el_siguiente_paso_registra_un_evento, anular_pide_confirmacion_y_registra_otro_evento, con_6_apartadas_dice_que_el_lote_ya_se_paga
- **Verify:** `npm run build && npx tsx --test web/src/features/taller/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/taller/ruta.tsx` contra `POST /api/lotes/:id/eventos`

## ART-026 · Avisar con voz o texto: "ya metí las jarras al horno"

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C4 · `IDEA.md` §4 paso 4, §5.6
- **Depends on:** ART-001, ART-004, ART-005, ART-011
- **Uses contract:** ART-031
- **Paths:** server/src/rutas/interpretar.ts, server/src/ia/reconocer-paso.ts, server/src/ia/reconocer-paso.test.ts, web/src/features/aviso/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: flow · Hero: la pregunta "¿Empezó la primera quema?" con Confirmar, `POST /api/lotes/:id/interpretar` propone un paso de la lista y no cambia nada; solo el botón Confirmar registra el evento, Si no reconoce el paso, pregunta y no cambia nada (A14). Con la IA apagada quedan los botones (A13). Con Fake, la pantalla dice "Respuesta grabada", Límite de peticiones en la ruta
- **Tests:** ya_meti_las_jarras_al_horno_propone_la_primera_quema, si_no_reconoce_el_paso_pregunta_y_no_cambia_nada, interpretar_nunca_registra_un_evento
- **Verify:** `npm run build && npx tsx --test server/src/ia/reconocer-paso.test.ts && bash .uak/bin/design-lint`
- **Next step:** `server/src/ia/reconocer-paso.test.ts` con el Fake de ART-011

## ART-027 · Visor 3D, GLB de la jarra y el paso de pixeles a 3D

- **Type:** feature
- **Priority:** P0
- **Estimate:** 75 min
- **Rubric / Spec:** C5 · `IDEA.md` §4 pasos 5 y 6, §5.9
- **Depends on:** ART-001, ART-021
- **Paths:** web/src/lib/visor3d/, web/public/modelos/, scripts/ajustar-glb.ts
- **Freeze-Allowed:** no
- **Acceptance:** `<Visor3D>` con `@google/model-viewer`, cargado solo al acercarse (no entra en la carga inicial); etiqueta "Escaneo de la pieza real" o "Modelo de ejemplo hecho por el equipo", Al terminar la última quema, el dibujo de pixeles se convierte en la pieza en menos de 1.2 segundos y se puede omitir; con movimiento reducido no hay transición, `scripts/ajustar-glb.ts`: metros, base en y = 0, menos de 10 MB, sin Draco ni WebP, "Ver en mi casa" (P1) solo si la realidad aumentada abre en un Android y en un iPhone; en computadora, un QR
- **Tests:** el_visor_no_se_carga_hasta_acercarse, la_transicion_dura_menos_de_1200_ms_y_se_puede_omitir, un_glb_de_mas_de_10_mb_se_rechaza
- **Verify:** `npm run build && npx tsx --test web/src/lib/visor3d/*.test.ts`
- **Next step:** pedir a Joahan el GLB de la jarra; mientras, un modelo de ejemplo hecho por el equipo con su etiqueta

## ART-028 · Cola de trabajos en la base de datos

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C5 · `IDEA.md` §9.1, §9.3
- **Depends on:** ART-001, ART-003
- **Paths:** server/src/trabajos/
- **Freeze-Allowed:** no
- **Acceptance:** `encolar` con `llave_unica` (no duplica) y un trabajador en el mismo proceso que toma con `FOR UPDATE SKIP LOCKED` y vencimiento: un reinicio no pierde nada, 2 trabajos a la vez como máximo; al fallar guarda el error y los intentos, Si la plataforma no deja procesos en segundo plano, `avanzar()` se puede llamar desde cada consulta de la pantalla
- **Tests:** la_misma_llave_no_encola_dos_veces, dos_trabajadores_no_toman_el_mismo_trabajo, un_trabajo_vencido_se_vuelve_a_tomar, no_corren_mas_de_2_a_la_vez
- **Verify:** `npx tsx --test server/src/trabajos/*.test.ts && npx tsx --test server/src/trabajos/cola.int.ts`
- **Next step:** `server/src/trabajos/cola.test.ts` con un almacén Fake; `dos_trabajadores_no_toman_el_mismo_trabajo` va en `cola.int.ts`

## ART-029 · Del relato a los pasos y las escenas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 75 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.1, §5.2 pasos 2 a 7, §6.4
- **Depends on:** ART-001, ART-002, ART-003, ART-011
- **Uses contract:** ART-028, ART-024
- **Paths:** server/src/proceso/, server/src/ia/prompts/, server/src/rutas/procesos.ts
- **Freeze-Allowed:** no
- **Acceptance:** `POST /api/procesos` responde 202; `GET /api/procesos/:id` da pasos, escenas, preguntas y avance; `PATCH …/pasos/:pasoId` corrige, reordena, reserva o quita; `POST …/aprobar` congela la versión, Un paso cuya frase no está en el relato no se guarda (A7). La salida de la IA que no valida contra el esquema, o que usa un componente que no existe, no entra, Un faltante deja la escena completa con su sustituto desde el primer momento (A8). A la IA solo se le pasan componentes aprobados con etiquetas en común, 40 como máximo, Con la IA apagada se agregan y ordenan pasos a mano, con escena por defecto (A13). Un prompt por uso, con versión
- **Tests:** un_relato_produce_sus_pasos_con_la_frase_exacta, un_paso_con_una_frase_que_no_esta_en_el_relato_no_se_guarda, una_escena_con_un_faltante_se_guarda_con_su_sustituto, con_la_ia_apagada_se_agregan_pasos_a_mano, un_proceso_aprobado_no_se_edita
- **Verify:** `npx tsx --test server/src/proceso/*.test.ts`
- **Next step:** `server/src/proceso/relato.test.ts` con los Fakes de ART-011

## ART-030 · P6 Crear proceso: del relato a los pasos, a la vista

- **Type:** feature
- **Priority:** P0
- **Estimate:** 75 min
- **Rubric / Spec:** C4 · `IDEA.md` §4 paso 1, §9.2 producto
- **Depends on:** ART-001, ART-005, ART-020, ART-029
- **Uses contract:** ART-031, ART-032, ART-033
- **Paths:** web/src/features/proceso/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: flow · Hero: el relato separándose en pasos, cada uno con su frase y su escena, Escribir o grabar el relato, revisar pasos (corregir, reordenar, reservar, quitar) y aprobar. Un botón principal por pantalla, La espera se ve útil: la escena corre con el sustituto y se nombra lo que se está dibujando. Consulta el avance sin recargar, Con Fake dice "Respuesta grabada". Textos con palabras del oficio. Estados vacío, cargando, error y ejemplo
- **Tests:** muestra_cada_paso_con_su_frase, un_paso_reservado_dice_que_el_taller_prefiere_guardarlo, aprobar_pide_confirmacion_y_congela_el_proceso
- **Verify:** `npm run build && npx tsx --test web/src/features/proceso/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/proceso/ruta.tsx` contra `GET /api/procesos/:id`

## ART-031 · Nota de voz: grabar en el navegador y transcribir

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C3 · `IDEA.md` §5.2 paso 1, §9.2
- **Depends on:** ART-001, ART-011
- **Paths:** web/src/lib/voz/, server/src/rutas/transcribir.ts, server/src/rutas/transcribir.test.ts
- **Freeze-Allowed:** no
- **Acceptance:** `<Grabadora>`: pide el micrófono, graba, deja oír y enviar; si se niega el permiso o falla, queda el campo de texto, `POST /api/transcribir`: solo audio, 10 MB como máximo, comprobando el tipo real; límite de peticiones; el audio no se guarda después de transcribir, Por interfaz con Fake; sin llave dice "Respuesta grabada"
- **Tests:** un_archivo_que_no_es_audio_se_rechaza, mas_de_10_mb_se_rechaza, el_audio_no_se_guarda_despues_de_transcribir, sin_permiso_de_microfono_queda_el_texto
- **Verify:** `npm run build && npx tsx --test server/src/rutas/transcribir.test.ts`
- **Next step:** `server/src/rutas/transcribir.test.ts` con el Fake de ART-011

## ART-032 · Aprobar o descartar un dibujo nuevo y "Cómo se dibujó"

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.3, §5.4
- **Depends on:** ART-001, ART-003, ART-005, ART-012
- **Uses contract:** ART-028
- **Paths:** server/src/rutas/componentes.ts, server/src/rutas/componentes.test.ts, web/src/features/dibujos/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: list · Hero: el dibujo nuevo junto a su sustituto, con Aprobar y Descartar, `POST /api/componentes/:id/decision`: al aprobar, el dibujo reemplaza al sustituto sin recargar (A9). En la demo pública se aprueba en la copia de la visita, no en la biblioteca común, "Cómo se dibujó": "De 14 componentes, 12 ya existían y 2 se dibujaron para esta pieza", con números contados (A10)
- **Tests:** al_aprobar_el_dibujo_reemplaza_al_sustituto, aprobar_en_una_visita_no_cambia_la_biblioteca_comun, cuenta_reutilizados_y_nuevos
- **Verify:** `npm run build && npx tsx --test server/src/rutas/componentes.test.ts && bash .uak/bin/design-lint`
- **Next step:** `server/src/rutas/componentes.test.ts` con almacén Fake

## ART-033 · Preguntas con fuente: lo que el MCP encontró y la maestra no dijo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.2 paso 4, §5.7
- **Depends on:** ART-001, ART-003, ART-005, ART-011, ART-013
- **Uses contract:** ART-029
- **Paths:** server/src/preguntas/, server/src/rutas/preguntas.ts, web/src/features/preguntas/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: flow · Hero: la pregunta con su fuente y su enlace, Una fuente que menciona un paso que la maestra no dijo produce una pregunta con enlace, no un paso; 3 como máximo (A12), `POST /api/preguntas/:id/respuesta`: solo cuenta lo que ella contesta; si responde "no" o la salta, no se vuelve a preguntar, El texto de las páginas va delimitado en el prompt y la salida pasa por esquema. Con el MCP apagado no hay preguntas y el flujo sigue (A13), "Fuentes consultadas sobre el oficio" aparte de lo que dijo el taller
- **Tests:** una_fuente_con_un_paso_no_dicho_produce_una_pregunta_con_enlace_y_no_un_paso, no_hay_mas_de_3_preguntas, una_pregunta_saltada_no_se_vuelve_a_hacer, con_el_mcp_apagado_no_hay_preguntas_y_el_flujo_sigue
- **Verify:** `npm run build && npx tsx --test server/src/preguntas/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `server/src/preguntas/generar.test.ts` con el Fake de fuentes de ART-013

## ART-034 · Entrega: criterios probados en la URL pública, ficha, video y README

- **Type:** demo
- **Priority:** P0
- **Estimate:** 90 min
- **Rubric / Spec:** C6 · `IDEA.md` §8, §11, §12
- **Depends on:** ART-001, ART-008, ART-009, ART-010, ART-014, ART-025
- **Uses contract:** ART-030, ART-032, ART-033
- **Paths:** docs/entrega/, docs/plan-b/, README.md
- **Freeze-Allowed:** yes
- **Test-First:** no (documentos de entrega y prueba manual en la URL pública)
- **Acceptance:** `docs/entrega/criterios.md`: A1 a A18 probados en la URL pública, cada uno con "pasa", "falla" o "no medido" y el commit, `docs/entrega/ficha.md` con los campos del reglamento, los indicadores de §8 medidos y las fuentes de §10; lo no medido dice "no medido", Guion del video de 2 minutos (§12) y video de plan B en `docs/plan-b/`. README de entrega en inglés, con las IA y librerías usadas y para qué, Personas: publicar, grabar el video, las 2 capturas del MCP, Living Blueprint, aceptar la licencia y enviar el formulario
- **Verify:** `test -s docs/entrega/criterios.md && test -s docs/entrega/ficha.md && test -s README.md`
- **Next step:** `docs/entrega/criterios.md` con la tabla A1 a A18

## ART-035 · Avisos: "Tu jarra está lista" y "Avísame"

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 5, §5.8
- **Depends on:** ART-001, ART-003, ART-004, ART-005
- **Paths:** server/src/rutas/avisos.ts, server/src/rutas/avisos.test.ts, web/src/features/avisos/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: list · Hero: el aviso "Tu jarra está lista", Al terminar la última quema, cada persona con apartado recibe su aviso; `POST /api/avisos-pedidos` guarda el pedido de quien no alcanzó lugar, Lo que sale bien y no tiene dueño dispara los avisos pedidos
- **Tests:** al_terminar_la_ultima_quema_se_crea_el_aviso, pedir_aviso_dos_veces_no_lo_duplica, una_pieza_sin_dueno_dispara_los_avisos_pedidos
- **Verify:** `npm run build && npx tsx --test server/src/rutas/avisos.test.ts && bash .uak/bin/design-lint`
- **Next step:** `server/src/rutas/avisos.test.ts` con almacén Fake

## ART-036 · Segundo oficio: un tapete de lana, para probar que el motor es general

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C5 · `IDEA.md` §3, §8 indicador 2
- **Depends on:** ART-001, ART-024, ART-029
- **Paths:** demo/relato-tapete.txt, demo/tapete/
- **Freeze-Allowed:** no
- **Acceptance:** `demo/relato-tapete.txt` con pasos que la cerámica no tiene y su respuesta grabada en `demo/tapete/`, marcada "Ejemplo ficticio", El proceso del tapete reutiliza componentes de la jarra; el porcentaje reutilizado se cuenta, no se estima, Se presenta como "Prueba el motor con otro oficio", aparte del taller
- **Tests:** el_relato_del_tapete_produce_su_propio_proceso, el_tapete_reutiliza_componentes_de_la_jarra
- **Verify:** `npx tsx --test demo/tapete/*.test.ts`
- **Next step:** `demo/relato-tapete.txt`

## ART-037 · Prueba del recorrido en un navegador real, con dos pantallas

- **Type:** integration
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4, §11 A1, A2, A16, A18
- **Depends on:** ART-001, ART-008, ART-009, ART-010, ART-025
- **Paths:** e2e/
- **Freeze-Allowed:** yes
- **Acceptance:** Playwright con dos contextos: en uno Carmen aparta y abre Mi pieza; en el otro la maestra empieza el siguiente paso; la escena de Carmen cambia en menos de 5 segundos sin recargar (A1, A2), Corre en ventana privada, sin sesión (A16), en 390x844 y 1280x720, y con movimiento reducido (A18). Acepta la dirección por variable, para correrla contra la URL pública, Guarda capturas en `.uak-shots/`
- **Tests:** carmen_aparta_y_su_pieza_aparece_en_el_lote, la_maestra_avanza_y_mi_pieza_cambia_en_menos_de_5_segundos, con_movimiento_reducido_no_hay_animacion_automatica
- **Verify:** `python3 e2e/recorrido.py`
- **Next step:** `e2e/recorrido.py` con `sync_playwright` y dos contextos

## ART-038 · Límite de peticiones y cabeceras de seguridad

- **Type:** feature
- **Priority:** P1
- **Estimate:** 30 min
- **Rubric / Spec:** C4 · `IDEA.md` §9.2 código
- **Depends on:** ART-001
- **Paths:** server/src/seguridad/
- **Freeze-Allowed:** no
- **Acceptance:** `limitar({ ventanaMs, maximo })`: middleware en memoria por dirección y ruta, que responde 429 con `{ "error": { "codigo", "mensaje" } }` en español, `tipoReal(buffer)`: reconoce imagen y audio por sus primeros bytes, no por la extensión, Sin dependencias nuevas; lo usan las rutas que llaman a la IA
- **Tests:** pasado_el_maximo_responde_429, la_ventana_se_reinicia_con_el_tiempo, un_png_renombrado_a_mp3_no_pasa_como_audio
- **Verify:** `npx tsx --test server/src/seguridad/*.test.ts`
- **Next step:** `server/src/seguridad/limitar.test.ts` con reloj inyectable


## ART-039 · Foto real del día junto al dibujo del paso

- **Type:** feature
- **Priority:** P1
- **Estimate:** 60 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.6, §9.2
- **Depends on:** ART-001, ART-004, ART-005, ART-038
- **Paths:** server/src/rutas/fotos.ts, server/src/rutas/fotos.test.ts, web/src/features/foto-del-dia/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: detail · Hero: la foto del taller con su fecha, La maestra agrega una foto al avisar un paso: solo imagen, 10 MB como máximo, comprobando el tipo real, La pantalla distingue "Dibujo del paso" y "Foto del taller, 12 de diciembre"
- **Tests:** un_archivo_que_no_es_imagen_se_rechaza, la_foto_queda_ligada_a_su_evento_con_fecha, sin_foto_solo_se_ve_el_dibujo_del_paso
- **Verify:** `npm run build && npx tsx --test server/src/rutas/fotos.test.ts && bash .uak/bin/design-lint`
- **Next step:** `server/src/rutas/fotos.test.ts` con almacén Fake

## ART-040 · Fila y reconfirmación al llegar al paso límite

- **Type:** feature
- **Priority:** P1
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §5.8
- **Depends on:** ART-001, ART-004, ART-018
- **Paths:** server/src/fila/
- **Freeze-Allowed:** no
- **Acceptance:** Al llegar al paso que eligió la maestra, cada persona confirma si sigue; si no, su lugar pasa al siguiente de la fila, Si una pieza se rompe se cubre con las guardadas; si no alcanzan, esa persona queda primera en el siguiente lote, si quiere, Reglas como funciones puras con prueba; nada cambia sin un botón
- **Tests:** quien_no_confirma_cede_su_lugar_al_siguiente_de_la_fila, una_pieza_rota_se_cubre_con_las_guardadas, sin_guardadas_la_persona_queda_primera_en_el_siguiente_lote
- **Verify:** `npx tsx --test server/src/fila/*.test.ts`
- **Next step:** `server/src/fila/reglas.test.ts`

## ART-041 · Revisar el dibujo nuevo con un modelo con visión

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.4 paso 3
- **Depends on:** ART-001, ART-011, ART-012
- **Paths:** server/src/ia/revisar-dibujo.ts, server/src/ia/revisar-dibujo.test.ts, server/src/ia/png.ts
- **Freeze-Allowed:** no
- **Acceptance:** El componente se convierte en PNG ampliado 8 veces y el modelo responde "¿Qué objeto es?"; si no coincide con la descripción se reintenta una vez, Si la revisión falla o no hay llave, el dibujo pasa directo a revisión humana. Por interfaz con Fake
- **Tests:** si_la_respuesta_no_coincide_se_reintenta_una_vez, sin_modelo_de_vision_pasa_a_revision_humana, el_png_mide_8_veces_el_componente
- **Verify:** `npx tsx --test server/src/ia/revisar-dibujo.test.ts`
- **Next step:** `server/src/ia/png.ts` (PNG sin dependencias nuevas) y su prueba

## ART-042 · Recorrer los pasos hechos y ver apagados los que faltan

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C3 · `IDEA.md` §5.6
- **Depends on:** ART-001, ART-005, ART-020
- **Paths:** web/src/lib/linea-de-pasos/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: detail · Hero: la línea completa de pasos, `<LineaDePasos>`: los pasos hechos se pueden volver a ver; los que faltan aparecen apagados, con su nombre; un paso reservado dice "Hay un paso que el taller prefiere guardar", Si la maestra dijo cuánto tarda, se muestra "suele tardar dos semanas", nunca como promesa ni fecha de entrega, Operable con teclado, foco visible y botones de 48 px o más. La usan Mi pieza, La pieza y Crear proceso
- **Tests:** los_pasos_que_faltan_estan_apagados_y_no_se_abren, un_paso_reservado_no_muestra_su_escena, la_duracion_dicha_se_muestra_como_suele_tardar
- **Verify:** `npm run build && npx tsx --test web/src/lib/linea-de-pasos/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/lib/linea-de-pasos/estado.ts` (función pura) y su prueba

## ART-043 · Modo demostración completo: todo corre sin internet ni llaves

- **Type:** integration
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 plan B, §7
- **Depends on:** ART-001, ART-011, ART-013, ART-029
- **Uses contract:** ART-012, ART-026, ART-033
- **Paths:** server/src/demo/
- **Freeze-Allowed:** yes
- **Acceptance:** Con `DEMO_MODE=1` el relato de la jarra produce su proceso, sus preguntas y un dibujo nuevo solo con respuestas grabadas, sin una sola llamada a la red, Toda respuesta grabada llega marcada, para que la pantalla diga "Respuesta grabada", Con `DEMO_MODE` apagado y llaves puestas, un relato nuevo produce su propio proceso y no usa grabaciones
- **Tests:** con_demo_mode_no_hay_ninguna_llamada_a_la_red, toda_respuesta_grabada_llega_marcada, sin_demo_mode_no_se_usan_grabaciones
- **Verify:** `npx tsx --test server/src/demo/*.test.ts`
- **Next step:** `server/src/demo/demo.test.ts` con un `fetch` Fake que falla si alguien lo llama

## ART-044 · Notificaciones del navegador cuando el taller avanza

- **Type:** feature
- **Priority:** P2
- **Estimate:** 45 min
- **Rubric / Spec:** C3 · `IDEA.md` §9 bloque 11
- **Depends on:** ART-001, ART-008, ART-035
- **Paths:** web/src/lib/notificaciones/
- **Freeze-Allowed:** no
- **Acceptance:** Pide el permiso solo cuando la persona toca "Avísame aquí"; si lo niega, la app sigue igual, Con Mi pieza abierta en segundo plano, un paso nuevo dispara una notificación con el nombre del paso
- **Tests:** no_se_pide_permiso_sin_un_toque, un_paso_nuevo_dispara_una_notificacion, sin_permiso_no_se_notifica_y_no_falla
- **Verify:** `npm run build && npx tsx --test web/src/lib/notificaciones/*.test.ts`
- **Next step:** `web/src/lib/notificaciones/notificar.ts` con la API del navegador inyectable

## ART-045 · La voz de la maestra en cada paso

- **Type:** feature
- **Priority:** P2
- **Estimate:** 60 min
- **Rubric / Spec:** C5 · `IDEA.md` §9 bloque 11, §9 ética
- **Depends on:** ART-001, ART-029, ART-031, ART-042
- **Paths:** server/src/rutas/audio-paso.ts, server/src/rutas/audio-paso.test.ts, web/src/lib/audio-paso/
- **Freeze-Allowed:** no
- **Acceptance:** La maestra da permiso aparte para publicar su voz en un paso; sin ese permiso el audio no se guarda, Cada paso con audio tiene un botón para oírlo; nunca suena solo. Puede retirarlo
- **Tests:** sin_permiso_el_audio_no_se_guarda, retirar_el_audio_lo_borra, el_audio_nunca_suena_solo
- **Verify:** `npm run build && npx tsx --test server/src/rutas/audio-paso.test.ts`
- **Next step:** `server/src/rutas/audio-paso.test.ts` con almacén Fake

## ART-046 · Permisos de la maestra: publicar el proceso y compartir sus dibujos

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C4 · `IDEA.md` §9 ética y datos
- **Depends on:** ART-001, ART-003, ART-005, ART-029
- **Paths:** server/src/rutas/permisos.ts, server/src/rutas/permisos.test.ts, web/src/features/permisos/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: flow · Hero: las dos preguntas de permiso, por separado, La app pide permiso aparte para publicar el proceso y para usar sus componentes en la biblioteca común; sin el segundo, sus dibujos se quedan en su espacio, Puede retirar el relato: el proceso deja de verse en público y los lotes en curso conservan su versión congelada
- **Tests:** sin_permiso_de_biblioteca_los_dibujos_no_salen_de_su_espacio, retirar_el_relato_oculta_el_proceso_publico, los_dos_permisos_se_guardan_por_separado
- **Verify:** `npm run build && npx tsx --test server/src/rutas/permisos.test.ts && bash .uak/bin/design-lint`
- **Next step:** `server/src/rutas/permisos.test.ts` con almacén Fake

## ART-047 · npm start corre las migraciones al arrancar si hay base de datos (follow-up of ART-001)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-001
- **Follow-up of:** ART-001
- **Paths:** package.json, package-lock.json, .env.example, server/tsconfig.json, server/src/index.ts, server/src/app.ts, server/src/app.test.ts, server/src/db/conexion.ts, web/index.html, web/vite.config.ts, web/tsconfig.json, web/src/main.tsx, web/src/minima/
- **Freeze-Allowed:** no
- **Acceptance:**
  - npm start corre las migraciones al arrancar si hay base de datos
- **Verify:** `npm run build && npx tsx --test server/src/app.test.ts`

## ART-048 · Conectar Claude como proveedor de IA (motor real, prompts con version y modelos) (follow-up of ART-011)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-011
- **Follow-up of:** ART-011
- **Paths:** server/src/ia/interfaces.ts, server/src/ia/fakes.ts, server/src/ia/fakes.test.ts, server/src/ia/modelos.ts, server/src/ia/proveedor.ts, demo/respuestas/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Conectar Claude como proveedor de IA (motor real, prompts con version y modelos)
- **Verify:** `npx tsx --test server/src/ia/fakes.test.ts`

## ART-049 · Agregar el SDK oficial de Claude (@anthropic-ai/sdk) a las dependencias (follow-up of ART-001)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-001
- **Follow-up of:** ART-001
- **Paths:** package.json, package-lock.json, .env.example, server/tsconfig.json, server/src/index.ts, server/src/app.ts, server/src/app.test.ts, server/src/db/conexion.ts, web/index.html, web/vite.config.ts, web/tsconfig.json, web/src/main.tsx, web/src/minima/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Agregar el SDK oficial de Claude (@anthropic-ai/sdk) a las dependencias
- **Verify:** `npm run build && npx tsx --test server/src/app.test.ts`

## ART-050 · La base trabaja en hora UTC y el registro de errores no guarda claves privadas (follow-up of ART-001)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-001
- **Follow-up of:** ART-001
- **Paths:** package.json, package-lock.json, .env.example, server/tsconfig.json, server/src/index.ts, server/src/app.ts, server/src/app.test.ts, server/src/db/conexion.ts, web/index.html, web/vite.config.ts, web/tsconfig.json, web/src/main.tsx, web/src/minima/
- **Freeze-Allowed:** no
- **Acceptance:**
  - La base trabaja en hora UTC y el registro de errores no guarda claves privadas
- **Verify:** `npm run build && npx tsx --test server/src/app.test.ts`

## ART-051 · Avisos del taller: fecha con mínimo, clave antes que cuerpo y paso reservado sin identificador visible (follow-up of ART-004)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-004
- **Follow-up of:** ART-004
- **Paths:** server/src/rutas/lotes.ts, server/src/rutas/mi-pieza.ts, server/src/rutas/lotes.test.ts, server/src/db/consultas-lotes.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Avisos del taller: fecha con mínimo, clave antes que cuerpo y paso reservado sin identificador visible
- **Verify:** `npx tsx --test server/src/rutas/lotes.test.ts`

## ART-052 · El motor grabado devuelve cada escena con el id del paso que se le dio, por orden (follow-up of ART-011)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-011
- **Follow-up of:** ART-011
- **Paths:** server/src/ia/interfaces.ts, server/src/ia/fakes.ts, server/src/ia/fakes.test.ts, server/src/ia/modelos.ts, server/src/ia/proveedor.ts, demo/respuestas/
- **Freeze-Allowed:** no
- **Acceptance:**
  - El motor grabado devuelve cada escena con el id del paso que se le dio, por orden
- **Verify:** `npx tsx --test server/src/ia/fakes.test.ts`
## ART-060 · Conectar la fila: piezas rotas y lugares sin confirmar, con la base y sus rutas

- **Type:** feature
- **Priority:** P1
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §5.8
- **Depends on:** ART-017, ART-018, ART-040, ART-051
- **Paths:** server/src/db/migraciones/, server/src/db/consultas-fila.ts, server/src/db/consultas-apartados.ts, server/src/db/consultas-lotes.ts, server/src/db/consultas-espacios.ts, server/src/rutas/fila.ts, server/src/rutas/fila.test.ts, server/src/rutas/fila.int.test.ts, server/src/rutas/apartados.ts, server/src/rutas/lotes.ts, server/src/rutas/piezas.ts
- **Freeze-Allowed:** no
- **Acceptance:** `lotes` guarda cuántas piezas van rotas en total, en una migración nueva, Solo la maestra, con su clave y un botón, registra rotas y cierra la lista de quienes no confirmaron, con el lote bloqueado y las reglas de `server/src/fila/`, Si no alcanzan las guardadas por rotura ni las que no tienen dueño, se queda sin pieza quien apartó al último y las del puesto no se tocan (decidido por Cristopher), Apartar, el lote y la pieza descuentan las rotas al decir cuántos lugares quedan
- **Tests:** registrar_rotas_deja_sin_pieza_al_ultimo_en_apartar, el_lugar_de_una_pieza_rota_no_se_puede_apartar, cerrar_la_lista_pasa_los_lugares_a_la_fila, sin_la_clave_del_taller_no_se_registra_nada
- **Verify:** `npx tsx --test server/src/rutas/fila.test.ts && npx tsx --test server/src/rutas/fila.int.test.ts`
- **Next step:** `server/src/rutas/fila.test.ts` con un almacén Fake

## ART-061 · La prueba de la demo no se cuelga si el servidor muere (follow-up of ART-019)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-019
- **Follow-up of:** ART-019
- **Paths:** server/src/integracion/
- **Freeze-Allowed:** no
- **Acceptance:**
  - La prueba de la demo no se cuelga si el servidor muere
- **Verify:** `npx tsx --test server/src/integracion/demo.int.ts`

## ART-062 · Las etiquetas del encargo se normalizan antes de comparar y guardar (follow-up of ART-012)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-012
- **Follow-up of:** ART-012
- **Paths:** server/src/ia/ilustrar.ts, server/src/ia/ilustrar.test.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Las etiquetas del encargo se normalizan antes de comparar y guardar
- **Verify:** `npx tsx --test server/src/ia/ilustrar.test.ts`

## ART-063 · La pieza publica no delata el paso reservado, reiniciar dos veces no deja copias sueltas y sus consultas se prueban en MySQL (follow-up of ART-017)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-017
- **Follow-up of:** ART-017
- **Paths:** server/src/rutas/espacios.ts, server/src/rutas/piezas.ts, server/src/rutas/espacios.test.ts, server/src/db/consultas-espacios.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - La pieza publica no delata el paso reservado, reiniciar dos veces no deja copias sueltas y sus consultas se prueban en MySQL
- **Verify:** `npx tsx --test server/src/rutas/espacios.test.ts`

## ART-064 · El lote y Mi pieza no dicen cual es el paso reservado (follow-up of ART-051)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-051
- **Follow-up of:** ART-051
- **Paths:** server/src/rutas/lotes.ts, server/src/rutas/mi-pieza.ts, server/src/rutas/lotes.test.ts, server/src/db/consultas-lotes.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - El lote y Mi pieza no dicen cual es el paso reservado
- **Verify:** `npx tsx --test server/src/rutas/lotes.test.ts`

## ART-065 · Al reordenar los pasos, cada uno conserva su escena grabada (follow-up of ART-052)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-052
- **Follow-up of:** ART-052
- **Paths:** server/src/ia/interfaces.ts, server/src/ia/fakes.ts, server/src/ia/fakes.test.ts, server/src/ia/modelos.ts, server/src/ia/proveedor.ts, demo/respuestas/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Al reordenar los pasos, cada uno conserva su escena grabada
- **Verify:** `npx tsx --test server/src/ia/fakes.test.ts`

## ART-066 · La prueba de la demo detecta los datos privados por su valor, no solo por su nombre (follow-up of ART-061)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-061
- **Follow-up of:** ART-061
- **Paths:** server/src/integracion/
- **Freeze-Allowed:** no
- **Acceptance:**
  - La prueba de la demo detecta los datos privados por su valor, no solo por su nombre
- **Verify:** `npx tsx --test server/src/integracion/demo.int.ts`
## ART-067 · Preguntas con fuente, pantalla

- **Type:** feature
- **Priority:** P0
- **Estimate:** 30 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.2 paso 4, §5.7
- **Depends on:** ART-005, ART-033
- **Paths:** web/src/features/preguntas/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: flow · Hero: la pregunta con su fuente y su enlace, La maestra contesta, dice que no o la salta; con el MCP apagado no se ve nada roto, "Fuentes consultadas sobre el oficio" se ve aparte de lo que dijo el taller
- **Tests:** la_pregunta_muestra_su_fuente_con_enlace, sin_preguntas_no_se_ve_la_seccion
- **Verify:** `npm run build && npx tsx --test web/src/features/preguntas/*.test.ts* && bash .uak/bin/design-lint`
- **Next step:** prueba de la vista en `web/src/features/preguntas/`

## ART-068 · Avisos, pantalla: "Tu jarra está lista" y "Avísame"

- **Type:** feature
- **Priority:** P1
- **Estimate:** 30 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 5, §5.8
- **Depends on:** ART-005, ART-035
- **Paths:** web/src/features/avisos/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: list · Hero: el aviso "Tu jarra está lista", Quien no alcanzó lugar puede tocar "Avísame" y ve que su pedido quedó guardado
- **Tests:** el_aviso_mas_reciente_se_ve_primero, avisame_dice_que_el_pedido_quedo_guardado
- **Verify:** `npm run build && npx tsx --test web/src/features/avisos/*.test.ts* && bash .uak/bin/design-lint`
- **Next step:** prueba de la vista en `web/src/features/avisos/`

## ART-069 · Foto del día, pantalla: junto al dibujo del paso

- **Type:** feature
- **Priority:** P1
- **Estimate:** 30 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.6, §9.2
- **Depends on:** ART-005, ART-039
- **Paths:** web/src/features/foto-del-dia/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: detail · Hero: la foto del taller con su fecha, La pantalla distingue "Dibujo del paso" y "Foto del taller, 12 de diciembre"
- **Tests:** sin_foto_solo_se_ve_el_dibujo_del_paso, la_foto_se_distingue_del_dibujo_y_dice_su_fecha
- **Verify:** `npm run build && npx tsx --test web/src/features/foto-del-dia/*.test.ts* && bash .uak/bin/design-lint`
- **Next step:** prueba de la vista en `web/src/features/foto-del-dia/`
## ART-070 · Avisar con voz o texto, pantalla

- **Type:** feature
- **Priority:** P0
- **Estimate:** 30 min
- **Rubric / Spec:** C4 · `IDEA.md` §4 paso 4, §5.6
- **Depends on:** ART-005, ART-026
- **Uses contract:** ART-031
- **Paths:** web/src/features/aviso/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: flow · Hero: la pregunta "¿Empezó la primera quema?" con Confirmar, Solo el botón Confirmar registra el evento. Con la IA apagada quedan los botones (A13). Con Fake la pantalla dice "Respuesta grabada"
- **Tests:** solo_confirmar_registra_el_evento, con_respuesta_grabada_la_pantalla_lo_dice
- **Verify:** `npm run build && npx tsx --test web/src/features/aviso/*.test.ts* && bash .uak/bin/design-lint`
- **Next step:** prueba de la vista en `web/src/features/aviso/`

## ART-071 · Aprobar o descartar un dibujo nuevo y "Cómo se dibujó", pantalla

- **Type:** feature
- **Priority:** P0
- **Estimate:** 30 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.3, §5.4
- **Depends on:** ART-005, ART-032
- **Paths:** web/src/features/dibujos/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: list · Hero: el dibujo nuevo junto a su sustituto, con Aprobar y Descartar, Al aprobar, el dibujo reemplaza al sustituto sin recargar (A9), "Cómo se dibujó" enseña los números contados que da la API (A10)
- **Tests:** aprobar_cambia_el_dibujo_sin_recargar, como_se_dibujo_dice_los_numeros_contados
- **Verify:** `npm run build && npx tsx --test web/src/features/dibujos/*.test.ts* && bash .uak/bin/design-lint`
- **Next step:** prueba de la vista en `web/src/features/dibujos/`

## ART-072 · Los dibujos que faltan se mandan a dibujar solos y quedan como borrador (follow-up of ART-029)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-029
- **Follow-up of:** ART-029
- **Paths:** server/src/proceso/, server/src/ia/prompts/, server/src/rutas/procesos.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Los dibujos que faltan se mandan a dibujar solos y quedan como borrador
- **Verify:** `npx tsx --test server/src/proceso/*.test.ts`

## ART-073 · La pieza, el lote y Mi pieza entregan los dibujos aprobados que faltaban (follow-up of ART-004)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-004
- **Follow-up of:** ART-004
- **Paths:** server/src/rutas/lotes.ts, server/src/rutas/mi-pieza.ts, server/src/rutas/lotes.test.ts, server/src/db/consultas-lotes.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - La pieza, el lote y Mi pieza entregan los dibujos aprobados que faltaban
- **Verify:** `npx tsx --test server/src/rutas/lotes.test.ts`

## ART-074 · DEMO_MODE con espacios tampoco usa la red al buscar fuentes (follow-up of ART-013)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-013
- **Follow-up of:** ART-013
- **Paths:** server/src/mcp/
- **Freeze-Allowed:** no
- **Acceptance:**
  - DEMO_MODE con espacios tampoco usa la red al buscar fuentes
- **Verify:** `npx tsx --test server/src/mcp/*.test.ts`

## ART-075 · La revision de datos privados cubre confirmar, cancelar, abrir y reiniciar la copia (follow-up of ART-066)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-066
- **Follow-up of:** ART-066
- **Paths:** server/src/integracion/
- **Freeze-Allowed:** no
- **Acceptance:**
  - La revision de datos privados cubre confirmar, cancelar, abrir y reiniciar la copia
- **Verify:** `npx tsx --test server/src/integracion/demo.int.ts`
## ART-076 · Prueba el motor con otro oficio, pantalla

- **Type:** feature
- **Priority:** P1
- **Estimate:** 30 min
- **Rubric / Spec:** C5 · `IDEA.md` §3, §8 indicador 2
- **Depends on:** ART-005, ART-020, ART-036
- **Paths:** web/src/features/otro-oficio/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: detail · Hero: el tapete recorriendo sus propios pasos, Se presenta como "Prueba el motor con otro oficio", aparte del taller, con "Ejemplo ficticio" y "Respuesta grabada" a la vista, Enseña cuántos dibujos reutiliza de la jarra con la cuenta de `demo/tapete/contar.ts`, nunca un número escrito a mano
- **Tests:** el_tapete_se_presenta_aparte_del_taller, el_porcentaje_sale_de_la_cuenta
- **Verify:** `npm run build && npx tsx --test web/src/features/otro-oficio/*.test.ts* && bash .uak/bin/design-lint`
- **Next step:** prueba de la vista en `web/src/features/otro-oficio/`

## ART-077 · Permisos de la maestra, pantalla

- **Type:** feature
- **Priority:** P1
- **Estimate:** 30 min
- **Rubric / Spec:** C4 · `IDEA.md` §9 ética y datos
- **Depends on:** ART-005, ART-046
- **Paths:** web/src/features/permisos/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: flow · Hero: las dos preguntas de permiso, por separado, Ninguna viene marcada de antemano, Retirar el relato pide confirmación y dice qué pasa con los lotes en curso
- **Tests:** los_dos_permisos_se_preguntan_por_separado, retirar_el_relato_pide_confirmacion
- **Verify:** `npm run build && npx tsx --test web/src/features/permisos/*.test.ts* && bash .uak/bin/design-lint`
- **Next step:** prueba de la vista en `web/src/features/permisos/`

## ART-078 · Con DEMO_MODE el relato del tapete contesta con sus propias grabaciones (follow-up of ART-065)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-065
- **Follow-up of:** ART-065
- **Paths:** server/src/ia/interfaces.ts, server/src/ia/fakes.ts, server/src/ia/fakes.test.ts, server/src/ia/modelos.ts, server/src/ia/proveedor.ts, demo/respuestas/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Con DEMO_MODE el relato del tapete contesta con sus propias grabaciones
- **Verify:** `npx tsx --test server/src/ia/fakes.test.ts`

## ART-079 · La maestra puede quitar la foto de un aviso (follow-up of ART-039)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-039
- **Follow-up of:** ART-039
- **Paths:** server/src/rutas/fotos.ts, server/src/rutas/fotos.test.ts, server/src/db/migraciones/indice.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - La maestra puede quitar la foto de un aviso
- **Verify:** `npm run build && npx tsx --test server/src/rutas/fotos.test.ts`

## ART-080 · Una respuesta grabada siempre se dice grabada al interpretar un aviso (follow-up of ART-026)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-026
- **Follow-up of:** ART-026
- **Paths:** server/src/rutas/interpretar.ts, server/src/rutas/interpretar.test.ts, server/src/ia/reconocer-paso.ts, server/src/ia/reconocer-paso.test.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Una respuesta grabada siempre se dice grabada al interpretar un aviso
- **Verify:** `npm run build && npx tsx --test server/src/ia/reconocer-paso.test.ts server/src/rutas/interpretar.test.ts`

## ART-081 · La barra de vistas deja alcanzar las cinco pantallas en 390 px (follow-up of ART-005)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-005
- **Follow-up of:** ART-005
- **Paths:** web/DESIGN.md, web/src/index.css, web/src/lib/ui/, web/src/App.tsx, web/public/design-lock/
- **Freeze-Allowed:** no
- **Acceptance:**
  - La barra de vistas deja alcanzar las cinco pantallas en 390 px
- **Verify:** `test -s web/DESIGN.md && ls web/public/design-lock/screens/*-1280.png && bash .uak/bin/uak lint`

## ART-082 · Mi taller abre el lote de la demostracion cuando la direccion no trae lotes (follow-up of ART-025)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-025
- **Follow-up of:** ART-025
- **Paths:** web/src/features/taller/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Mi taller abre el lote de la demostracion cuando la direccion no trae lotes
- **Verify:** `npm run build && npx tsx --test web/src/features/taller/*.test.ts && bash .uak/bin/design-lint`

## ART-083 · La pieza entrega los dibujos aprobados de su proceso (follow-up of ART-063)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-063
- **Follow-up of:** ART-063
- **Paths:** server/src/rutas/espacios.ts, server/src/rutas/piezas.ts, server/src/rutas/espacios.test.ts, server/src/db/consultas-espacios.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - La pieza entrega los dibujos aprobados de su proceso
- **Verify:** `npx tsx --test server/src/rutas/espacios.test.ts`

## ART-084 · El lote abre el lote de la demostracion desde la barra y dice en que paso va (follow-up of ART-009)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-009
- **Follow-up of:** ART-009
- **Paths:** web/src/features/lote/
- **Freeze-Allowed:** no
- **Acceptance:**
  - El lote abre el lote de la demostracion desde la barra y dice en que paso va
- **Verify:** `npm run build && npx tsx --test web/src/features/lote/*.test.ts && bash .uak/bin/design-lint`

## ART-085 · La barra de vistas cabe completa en el celular (follow-up of ART-005)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-005
- **Follow-up of:** ART-005
- **Paths:** web/DESIGN.md, web/src/index.css, web/src/lib/ui/, web/src/App.tsx, web/public/design-lock/
- **Freeze-Allowed:** no
- **Acceptance:**
  - La barra de vistas cabe completa en el celular
- **Verify:** `test -s web/DESIGN.md && ls web/public/design-lock/screens/*-1280.png && bash .uak/bin/uak lint`

## ART-086 · Mi taller deja avisar con voz o texto y subir la foto del dia (follow-up of ART-025)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-025
- **Follow-up of:** ART-025
- **Paths:** web/src/features/taller/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Mi taller deja avisar con voz o texto y subir la foto del dia
- **Verify:** `npm run build && npx tsx --test web/src/features/taller/*.test.ts && bash .uak/bin/design-lint`

## ART-087 · Con seis vistas la barra deja ver que se desliza y trae la activa a la vista (follow-up of ART-081)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-081
- **Follow-up of:** ART-081
- **Paths:** web/DESIGN.md, web/src/index.css, web/src/lib/ui/, web/src/App.tsx, web/public/design-lock/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Con seis vistas la barra deja ver que se desliza y trae la activa a la vista
- **Verify:** `test -s web/DESIGN.md && ls web/public/design-lock/screens/*-1280.png && bash .uak/bin/uak lint`

## ART-088 · Mi pieza ensena la foto del dia y deja pedir avisos en el navegador (follow-up of ART-008)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-008
- **Follow-up of:** ART-008
- **Paths:** web/src/features/mi-pieza/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Mi pieza ensena la foto del dia y deja pedir avisos en el navegador
- **Verify:** `npm run build && npx tsx --test web/src/features/mi-pieza/*.test.ts && bash .uak/bin/design-lint`

## ART-089 · Mi taller deja publicar la voz de cada paso (monta PublicarVoz, despues de ART-045) (follow-up of ART-086)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-086
- **Follow-up of:** ART-086
- **Paths:** web/src/features/taller/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Mi taller deja publicar la voz de cada paso (monta PublicarVoz, despues de ART-045)
- **Verify:** `npm run build && npx tsx --test web/src/features/taller/*.test.ts && bash .uak/bin/design-lint`

## ART-090 · Mi pieza deja oir al taller en cada paso (monta VozDelPaso, despues de ART-045 y ART-088) (follow-up of ART-008)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-008
- **Follow-up of:** ART-008
- **Paths:** web/src/features/mi-pieza/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Mi pieza deja oir al taller en cada paso (monta VozDelPaso, despues de ART-045 y ART-088)
- **Verify:** `npm run build && npx tsx --test web/src/features/mi-pieza/*.test.ts && bash .uak/bin/design-lint`

## ART-091 · Un doble toque en Aprobar el proceso no aprueba sin leer la confirmacion (follow-up of ART-030)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-030
- **Follow-up of:** ART-030
- **Paths:** web/src/features/proceso/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Un doble toque en Aprobar el proceso no aprueba sin leer la confirmacion
- **Verify:** `npm run build && npx tsx --test web/src/features/proceso/*.test.ts && bash .uak/bin/design-lint`

## ART-092 · La foto de un paso reservado no dice que la ve quien aparto (follow-up of ART-069)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-069
- **Follow-up of:** ART-069
- **Paths:** web/src/features/foto-del-dia/
- **Freeze-Allowed:** no
- **Acceptance:**
  - La foto de un paso reservado no dice que la ve quien aparto
- **Verify:** `npm run build && npx tsx --test web/src/features/foto-del-dia/*.test.ts* && bash .uak/bin/design-lint`
## ART-093 · La app funciona bajo el prefijo de la URL pública de Think4ever

- **Type:** bug
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** Publicación en Think4ever · `IDEA.md`
- **Depends on:** None
- **Paths:** web/vite.config.ts, web/src/main.tsx, web/src/lib/base/, web/src/features/inicio/ruta.tsx, server/src/app.ts, server/src/base.test.ts
- **Freeze-Allowed:** yes
- **Acceptance:** Servida detrás de un proxy con prefijo (`/project-x/y/`) que inyecta `<base href>`, la portada carga, las llamadas a la API llegan, la barra y los enlaces navegan dentro del prefijo y una dirección profunda (`/mi-pieza/<clave>`) abre al recargar, En la raíz (`/`), sin prefijo, todo sigue igual
- **Tests:** deja_igual_la_ruta_sin_prefijo, pone_el_prefijo_a_una_ruta_desde_la_raiz, no_pone_el_prefijo_dos_veces, quita_el_prefijo_de_la_direccion, no_toca_direcciones_de_otro_sitio, el_index_lleva_base_en_la_raiz_sin_BASE_PATH
- **Verify:** `npm run build && npx tsx --test web/src/lib/base/*.test.ts server/src/base.test.ts`

## ART-094 · Una direccion profunda abre al recargar aunque el base del proxy llegue tarde (follow-up of ART-093)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-093
- **Follow-up of:** ART-093
- **Paths:** web/vite.config.ts, web/src/main.tsx, web/src/lib/base/, web/src/features/inicio/ruta.tsx, server/src/app.ts, server/src/base.test.ts
- **Freeze-Allowed:** no
- **Acceptance:**
  - Una direccion profunda abre al recargar aunque el base del proxy llegue tarde
- **Verify:** `npm run build && npx tsx --test web/src/lib/base/*.test.ts server/src/base.test.ts`
## ART-095 · Los títulos y el nombre de la app usan una letra redonda y hogareña

- **Type:** feature
- **Priority:** P1
- **Estimate:** 20 min
- **Rubric / Spec:** Diseño · pedido de Joahan (persona responsable) a las 05:10
- **Depends on:** None
- **Paths:** web/src/tipografia.css, web/src/main.tsx
- **Freeze-Allowed:** yes
- **Test-First:** no (solo cambia una variable de CSS; la prueba es la captura en navegador)
- **Acceptance:** Recipe: flow · Hero: titular de la portada. El nombre de la app y los títulos (`font-display`) se ven en Fredoka, la letra redonda de la ronda R2 v1; el texto de lectura no cambia, Los títulos caben sin desbordar a 390 y 1280
- **Verify:** `npm run build && bash .uak/bin/design-lint`
## ART-096 · La portada se ve más cálida: color de acento, escena más grande y pixel art con más detalle

- **Type:** feature
- **Priority:** P1
- **Estimate:** 60 min
- **Rubric / Spec:** Diseño · pedido de Joahan (persona responsable) a las 05:20: "a lo mejor el azul no queda tan bien, los pixel arts podrían ser más bonitos, la landing también podría ser más bonita"
- **Depends on:** None
- **Paths:** web/src/index.css, web/DESIGN.md, web/src/features/inicio/, web/src/lib/ui/taller/
- **Freeze-Allowed:** yes
- **Test-First:** no (cambio visual: tokens de color, maquetación de la portada y dibujo; la prueba son las capturas y la crítica de diseño; las pruebas existentes de inicio siguen pasando)
- **Acceptance:** Recipe: flow · Hero: la escena del taller. En la portada la escena ocupa al menos 40 % de la primera vista a 1280x720 y no corta ningún objeto; a 390 y 360 no hay desborde horizontal, El color de acento de botones y enlaces es cálido y pasa contraste AA (4.5:1) sobre el fondo y con su texto; la jarra azul del ejemplo sigue siendo azul, La escena del taller tiene más detalle (luz, sombras, objetos) sin perder nitidez de pixel art ni animarse con movimiento reducido, Las demás pantallas siguen legibles con el acento nuevo; `web/DESIGN.md` nombra el acento y la letra de títulos (Fredoka)
- **Verify:** `npm run build && npx tsx --test web/src/features/inicio/*.test.ts && bash .uak/bin/design-lint && bash .uak/bin/uak lint`

## ART-097 · Flujo claro por rol: la entrada pregunta quien eres (clienta o maestra del taller); cada rol ve solo sus vistas y sus acciones (clienta: La pieza, Mi pieza, El lote; maestra: Mi taller, Crear proceso, Permisos); en cada vista se entiende que puede hacer y cual es el siguiente paso (follow-up of ART-005)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-005
- **Follow-up of:** ART-005
- **Paths:** web/DESIGN.md, web/src/index.css, web/src/lib/ui/, web/src/App.tsx, web/public/design-lock/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Flujo claro por rol: la entrada pregunta quien eres (clienta o maestra del taller); cada rol ve solo sus vistas y sus acciones (clienta: La pieza, Mi pieza, El lote; maestra: Mi taller, Crear proceso, Permisos); en cada vista se entiende que puede hacer y cual es el siguiente paso
- **Verify:** `test -s web/DESIGN.md && ls web/public/design-lock/screens/*-1280.png && bash .uak/bin/uak lint`

## ART-098 · Video demo de maximo 2 minutos con el guion de IDEA.md seccion 12: recorrido por rol (maestra y clienta) en la URL publica, archivo en docs/plan-b/ y enlace en docs/entrega/ficha.md (follow-up of ART-034)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-034
- **Follow-up of:** ART-034
- **Paths:** docs/entrega/, docs/plan-b/, README.md
- **Freeze-Allowed:** no
- **Acceptance:**
  - Video demo de maximo 2 minutos con el guion de IDEA.md seccion 12: recorrido por rol (maestra y clienta) en la URL publica, archivo en docs/plan-b/ y enlace en docs/entrega/ficha.md
- **Verify:** `test -s docs/entrega/criterios.md && test -s docs/entrega/ficha.md && test -s README.md`

## ART-099 · La pieza crea dos copias de la demo en la primera visita (dos POST /api/espacios) y aparta en la que responde al final: crear una sola (compartir la promesa en curso); e2e/recorrido.py falla por esto en la URL publica (follow-up of ART-010)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-010
- **Follow-up of:** ART-010
- **Paths:** web/src/features/pieza/
- **Freeze-Allowed:** no
- **Acceptance:**
  - La pieza crea dos copias de la demo en la primera visita (dos POST /api/espacios) y aparta en la que responde al final: crear una sola (compartir la promesa en curso); e2e/recorrido.py falla por esto en la URL publica
- **Verify:** `npm run build && npx tsx --test web/src/features/pieza/*.test.ts && bash .uak/bin/design-lint`

## ART-100 · La jarra azul sigue azul en El lote aunque cambie el color de los botones (follow-up of ART-009)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-009
- **Follow-up of:** ART-009
- **Paths:** web/src/features/lote/
- **Freeze-Allowed:** no
- **Acceptance:**
  - La jarra azul sigue azul en El lote aunque cambie el color de los botones
- **Verify:** `npm run build && npx tsx --test web/src/features/lote/*.test.ts && bash .uak/bin/design-lint`

## ART-101 · La pagina publica se compila en modo de produccion aunque Think4ever compile en modo de desarrollo, y el servidor de desarrollo abre (follow-up of ART-047)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-047
- **Follow-up of:** ART-047
- **Paths:** package.json, package-lock.json, .env.example, server/tsconfig.json, server/src/index.ts, server/src/app.ts, server/src/app.test.ts, server/src/db/conexion.ts, web/index.html, web/vite.config.ts, web/tsconfig.json, web/src/main.tsx, web/src/minima/
- **Freeze-Allowed:** no
- **Acceptance:**
  - La pagina publica se compila en modo de produccion aunque Think4ever compile en modo de desarrollo, y el servidor de desarrollo abre
- **Verify:** `npm run build && npx tsx --test server/src/app.test.ts`

## ART-102 · En celular, Apartar se ve sin deslizar: la linea guia del rol se oculta en pantallas chicas (follow-up of ART-097)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-097
- **Follow-up of:** ART-097
- **Paths:** web/DESIGN.md, web/src/index.css, web/src/lib/ui/, web/src/App.tsx, web/public/design-lock/
- **Freeze-Allowed:** no
- **Acceptance:**
  - En celular, Apartar se ve sin deslizar: la linea guia del rol se oculta en pantallas chicas
- **Verify:** `test -s web/DESIGN.md && ls web/public/design-lock/screens/*-1280.png && bash .uak/bin/uak lint`

## ART-103 · Portada mas creativa y clara: la escena del taller como protagonista, los dos caminos (clienta y maestra) evidentes, y la historia de la pieza contada paso a paso con los dibujos del taller (follow-up of ART-096)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-096
- **Follow-up of:** ART-096
- **Paths:** web/src/index.css, web/DESIGN.md, web/src/features/inicio/, web/src/lib/ui/taller/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Portada mas creativa y clara: la escena del taller como protagonista, los dos caminos (clienta y maestra) evidentes, y la historia de la pieza contada paso a paso con los dibujos del taller
- **Verify:** `npm run build && npx tsx --test web/src/features/inicio/*.test.ts && bash .uak/bin/design-lint && bash .uak/bin/uak lint`

## ART-104 · Portada mas creativa y clara (features/inicio): la escena del taller como protagonista, los dos caminos (clienta y maestra) evidentes, y la historia de la pieza contada paso a paso con los dibujos del taller (follow-up of ART-014)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-014
- **Follow-up of:** ART-014
- **Paths:** web/src/features/inicio/
- **Freeze-Allowed:** no
- **Acceptance:**
  - Portada mas creativa y clara (features/inicio): la escena del taller como protagonista, los dos caminos (clienta y maestra) evidentes, y la historia de la pieza contada paso a paso con los dibujos del taller
- **Verify:** `npm run build && bash .uak/bin/design-lint`
