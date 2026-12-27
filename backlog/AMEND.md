# Amended tasks (uak plan --amend)

Append-only; the last section of an ID replaces its section in the backlog. Why: Paths can grow before review.

## ART-003 · Tablas y migraciones numeradas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 30 min
- **Rubric / Spec:** C1 · `IDEA.md` §6.3
- **Depends on:** ART-001
- **Paths:** server/src/db/migraciones/, server/src/db/migrar.ts, server/src/db/migrar.int.test.ts, scripts/migrar.ts
- **Freeze-Allowed:** no
- **Acceptance:** Las 15 tablas de §6.3 con migraciones numeradas (InnoDB, utf8mb4), claves foráneas e índices únicos (`componentes` por espacio y slug, `trabajos.llave_unica`), Correr las migraciones dos veces no falla; `npm start` las corre al arrancar si hay base de datos
- **Tests:** migrar_crea_las_15_tablas, migrar_dos_veces_no_falla
- **Verify:** `npx tsx --test server/src/db/migrar.int.test.ts`
- **Next step:** `server/src/db/migraciones/001-tablas.sql` desde la tabla de §6.3

## ART-004 · API: avanzar un paso, anular y Mi pieza

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §5.6, §6.4
- **Depends on:** ART-001, ART-002, ART-003
- **Uses contract:** ART-016
- **Paths:** server/src/rutas/lotes.ts, server/src/rutas/mi-pieza.ts, server/src/rutas/lotes.test.ts, server/src/db/consultas-lotes.ts
- **Freeze-Allowed:** no
- **Acceptance:** `GET /api/lotes/:id`, `POST /api/lotes/:id/eventos` (empezar, terminar, anular) y `GET /api/mi-pieza/:clave`, con errores `{ "error": { "codigo", "mensaje" } }`, Un evento confirmado mueve el punto actual (A2); sin eventos no avanza y dice de cuándo es la última noticia (A3); anular regresa al paso anterior y conserva el historial (A4), Con clave de maestro el lote trae las cuentas (A5); sin ella no salen `costo` ni `libre_por_pieza` (A15). `Idempotency-Key`, `ETag` y `304`
- **Tests:** confirmar_un_paso_cambia_mi_pieza, sin_avisos_la_pieza_no_avanza_y_dice_la_ultima_noticia, anular_regresa_al_paso_anterior_y_conserva_el_historial, el_lote_publico_no_trae_costo_ni_libre_por_pieza, la_misma_llave_de_idempotencia_no_crea_dos_eventos
- **Verify:** `npx tsx --test server/src/rutas/lotes.test.ts`
- **Next step:** `server/src/rutas/lotes.test.ts` con un almacén Fake en memoria que cumple la interfaz de `consultas-lotes.ts`

## ART-006 · Reproductor: la función pura `dibujar`

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.5
- **Depends on:** ART-001, ART-002
- **Paths:** web/src/lib/motor/dibujar.ts, web/src/lib/motor/dibujar.test.ts, web/src/lib/motor/lienzo.ts
- **Freeze-Allowed:** no
- **Acceptance:** `dibujar(ctx, escena, componentes, pieza, tiempoMs)` sobre 176 × 112: mismo tiempo, mismo dibujo, comprobado con cuadros de referencia en tiempos fijos, Movimientos `fijo`, `cuadros`, `sube-baja` y `lado-a-lado`; luz `interior`, `dia`, `noche` y `fuego`; un faltante se dibuja con su sustituto
- **Tests:** el_mismo_tiempo_da_el_mismo_dibujo, un_componente_de_cuadros_cambia_segun_sus_fps, sube_baja_mueve_la_capa_dentro_de_su_amplitud, un_faltante_se_dibuja_con_su_sustituto
- **Verify:** `npx tsx --test web/src/lib/motor/dibujar.test.ts`
- **Next step:** `web/src/lib/motor/lienzo.ts` (matriz Fake de 176 × 112) y `dibujar.test.ts`

## ART-007 · Biblioteca base: fondos y personas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.3
- **Depends on:** ART-001, ART-002
- **Paths:** biblioteca/fondos/, biblioteca/personas/
- **Freeze-Allowed:** no
- **Acceptance:** `taller-interior` y `patio` (176 × 112) y `persona-sentada` y `persona-de-pie` (genéricas, sin rostro, con 2 cuadros o más), un JSON por componente, válidos contra `Componente`, Si existe la muestra del equipo (`proceso.js`), se convierte en lugar de dibujar de cero
- **Tests:** los_fondos_validan_y_miden_176_por_112, las_personas_validan_y_tienen_mas_de_un_cuadro
- **Verify:** `npx tsx --test biblioteca/fondos/*.test.ts biblioteca/personas/*.test.ts`
- **Next step:** `biblioteca/fondos/fondos.test.ts`; preguntar a Joahan dónde está `proceso.js`

## ART-008 · P3 Mi pieza: la escena del paso actual, en vivo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 pasos 3 y 4, §5.6
- **Depends on:** ART-001, ART-004, ART-005, ART-020
- **Uses contract:** ART-024
- **Paths:** web/src/features/mi-pieza/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: detail · Hero: la escena del paso actual en movimiento, "Paso 3 de 7 · Secando a la sombra", desde cuándo, quién lo confirmó, la frase de la maestra, la línea completa de pasos y los avisos, Consulta cada 3 segundos solo con la pestaña visible; al confirmar el taller, la escena cambia sin recargar en menos de 5 segundos (A2), Sin avisos dice "Última noticia: hace N días" y no avanza (A3). Estados vacío, cargando, error y "Ejemplo ficticio", En 390x844 y 1280x720 la escena se ve sin desplazarse; con movimiento reducido, cuadro fijo y botones (A18)
- **Tests:** muestra_paso_3_de_7_secando_a_la_sombra, cambia_de_escena_cuando_el_taller_confirma_un_paso, sin_avisos_dice_de_cuando_es_la_ultima_noticia
- **Verify:** `npm run build && npx tsx --test web/src/features/mi-pieza/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/mi-pieza/ruta.tsx` desde la pantalla bloqueada de P3

## ART-009 · P4 El lote: el horno con 40 lugares que se llenan en vivo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 2, §5.8
- **Depends on:** ART-001, ART-004, ART-005, ART-020
- **Uses contract:** ART-018, ART-021
- **Paths:** web/src/features/lote/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: map + panel · Hero: el horno con 40 lugares, Distingue apartados, guardados y libres; cada lugar apartado lleva el dibujo de la pieza a 15 pixeles, Un apartado hecho en otro equipo aparece en menos de 5 segundos sin recargar (A1). Se ve completo en 1280x720 para proyectar, Estados vacío, cargando, error y "Ejemplo ficticio"
- **Tests:** el_horno_muestra_apartados_guardados_y_libres, un_apartado_nuevo_ocupa_el_siguiente_lugar, con_el_lote_lleno_no_quedan_libres
- **Verify:** `npm run build && npx tsx --test web/src/features/lote/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/lote/ruta.tsx` desde la pantalla bloqueada de P4

## ART-010 · P2 La pieza: precio, medida, cómo se hace y Apartar

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 2
- **Depends on:** ART-001, ART-005, ART-017, ART-018
- **Uses contract:** ART-027
- **Paths:** web/src/features/pieza/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: detail · Hero: la jarra en 3D que gira (el visor llega con ART-027; mientras, su lugar reservado), Precio, medida, cómo se hace (los pasos con su frase) y lugares libres, Botón principal: "Apartar" (pide solo un apodo y lleva a Mi pieza) o "Avísame" cuando no hay lugares (A1), La respuesta de red no trae costo ni lo que le queda a la maestra (A15). Estados vacío, cargando, error y "Ejemplo ficticio"
- **Tests:** apartar_pide_un_apodo_y_lleva_a_mi_pieza, sin_lugares_libres_el_boton_dice_avisame, muestra_los_pasos_con_la_frase_de_la_maestra
- **Verify:** `npm run build && npx tsx --test web/src/features/pieza/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/pieza/ruta.tsx` desde la pantalla bloqueada de P2

## ART-011 · IA por interfaz: usos, Fakes con respuesta grabada y modelos

- **Type:** contract
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.1, §7
- **Depends on:** ART-001, ART-002
- **Uses contract:** ART-015
- **Paths:** server/src/ia/interfaces.ts, server/src/ia/fakes.ts, server/src/ia/fakes.test.ts, server/src/ia/modelos.ts, server/src/ia/proveedor.ts, demo/respuestas/
- **Freeze-Allowed:** no
- **Acceptance:** Una interfaz por uso de §7: transcribir, extraer pasos, dirigir escenas, dibujar componente, revisar dibujo y reconocer paso, Cada una con su Fake que devuelve la respuesta grabada de `demo/respuestas/`; las pruebas no llaman a la red, `proveedor.ts` elige el real o el Fake: con `DEMO_MODE=1` o sin `IA_API_KEY` usa el Fake y marca la respuesta como grabada, para que la pantalla diga "Respuesta grabada", Los nombres de modelo viven solo en `modelos.ts`; cada llamada se registra en `llamadas_ia` (uso, modelo, ms, tokens, válido). Tiempo máximo de 30 segundos
- **Tests:** sin_llave_el_proveedor_usa_el_fake_y_marca_respuesta_grabada, cada_uso_tiene_su_fake_con_respuesta_grabada, una_salida_que_no_valida_contra_el_esquema_se_rechaza
- **Verify:** `npx tsx --test server/src/ia/fakes.test.ts`
- **Next step:** `server/src/ia/interfaces.ts` con los seis usos de §7

## ART-012 · Dibujar un componente nuevo: validar, reintentar y reutilizar

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.3, §5.4
- **Depends on:** ART-001, ART-002, ART-011
- **Uses contract:** ART-028
- **Paths:** server/src/ia/ilustrar.ts, server/src/ia/ilustrar.test.ts
- **Freeze-Allowed:** no
- **Acceptance:** Valida medidas, colores y caracteres; reintenta una vez con el error exacto; tras dos fallas queda el sustituto y el trabajo pasa a `fallido` (A11), Antes de generar busca el mismo slug o las mismas etiquetas: si existe se reutiliza y no se llama a la IA que dibuja (A10), Límites: 2 faltantes por paso, 6 por proceso, 2 a la vez, 30 segundos y `TOPE_GENERACIONES_DIA`. La IA no dibuja la pieza, símbolos ni rostros, Lo que pasa queda en `borrador`, nunca aprobado solo
- **Tests:** un_componente_mal_medido_se_rechaza_y_queda_el_sustituto, se_reintenta_una_vez_con_el_error_exacto, un_segundo_relato_reutiliza_el_componente_y_no_llama_a_la_ia, no_se_pasan_los_limites_de_faltantes
- **Verify:** `npx tsx --test server/src/ia/ilustrar.test.ts`
- **Next step:** `server/src/ia/ilustrar.test.ts` con `demo/tina-de-esmalte.json` como respuesta grabada

## ART-013 · Cliente del MCP de Tavily, por interfaz y con Fake

- **Type:** feature
- **Priority:** P0
- **Estimate:** 45 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.7
- **Depends on:** ART-001
- **Paths:** server/src/mcp/
- **Freeze-Allowed:** no
- **Acceptance:** Cliente `@modelcontextprotocol/sdk` desde el servidor, herramienta `tavily_search` (`search_depth: "basic"`, `max_results: 5`, `country: "Mexico"`); la llave va en el encabezado, nunca en la dirección, Interfaz `Fuentes` con su Fake (una fuente que describe dos quemas); sin `TAVILY_API_KEY` se usa el Fake y la respuesta se marca como grabada, La consulta lleva oficio, técnica y localidad; nunca nombres, relatos completos ni datos de clientes, Tiempo máximo de 10 segundos; si falla devuelve cero fuentes y no lanza (A13). Respuestas guardadas 7 días por consulta
- **Tests:** la_consulta_no_lleva_el_relato_ni_datos_de_clientes, si_el_mcp_falla_o_tarda_devuelve_cero_fuentes, sin_llave_usa_el_fake_y_marca_respuesta_grabada, la_misma_consulta_no_se_repite_en_7_dias
- **Verify:** `npx tsx --test server/src/mcp/*.test.ts`
- **Next step:** `server/src/mcp/fuentes.ts` (interfaz) y `fuentes.fake.ts`

## ART-014 · P1 Inicio: la portada que abre el jurado

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C2 · `IDEA.md` §1, §10, §12
- **Depends on:** ART-001, ART-005
- **Uses contract:** ART-020, ART-024
- **Paths:** web/src/features/inicio/
- **Freeze-Allowed:** yes
- **Test-First:** no (landing: se arma con la skill `landing-story` y la variante que eligió Joahan)
- **Acceptance:** Recipe: detail · Hero: una pieza haciéndose (jarra azul, Taller Barro Vivo, paso 3 de 7, secando a la sombra), Dos entradas: "Ver la jarra" y "Soy la maestra (demostración)"; abre en ventana privada, sin sesión (A16), Cifras solo de §10, cada una con su fuente. Se entiende en 5 segundos en 390x844 y 1280x720
- **Verify:** `npm run build && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/inicio/ruta.tsx` con la landing elegida en el design lock
## ART-003 · Tablas y migraciones numeradas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 30 min
- **Rubric / Spec:** C1 · `IDEA.md` §6.3
- **Depends on:** ART-001
- **Paths:** server/src/db/migraciones/, server/src/db/migrar.ts, server/src/db/migrar.int.test.ts, scripts/migrar.ts, server/src/index.ts
- **Freeze-Allowed:** no
- **Acceptance:** Las 15 tablas de §6.3 con migraciones numeradas (InnoDB, utf8mb4), claves foráneas e índices únicos (`componentes` por espacio y slug, `trabajos.llave_unica`), Correr las migraciones dos veces no falla; `npm start` las corre al arrancar si hay base de datos
- **Tests:** migrar_crea_las_15_tablas, migrar_dos_veces_no_falla
- **Verify:** `npx tsx --test server/src/db/migrar.int.test.ts`
- **Next step:** `server/src/db/migraciones/001-tablas.sql` desde la tabla de §6.3

## ART-048 · Conectar Claude como proveedor de IA (motor real, prompts con version y modelos) (follow-up of ART-011)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-011, ART-049
- **Follow-up of:** ART-011
- **Paths:** server/src/ia/interfaces.ts, server/src/ia/fakes.ts, server/src/ia/fakes.test.ts, server/src/ia/modelos.ts, server/src/ia/proveedor.ts, server/src/ia/claude.ts, server/src/ia/claude.test.ts, server/src/ia/prompts/, scripts/probar-ia.ts, demo/respuestas/
- **Freeze-Allowed:** no
- **Acceptance:** Con IA_API_KEY y sin DEMO_MODE=1 contestan los modelos de Claude, Cada uso manda su prompt con versión y su esquema, y la salida se valida igual que antes, La voz sigue con su respuesta grabada y se marca como grabada, Las pruebas no llaman a la red
- **Tests:** cada_uso_pide_a_claude_con_su_prompt_y_su_esquema, un_uso_sin_modelo_contesta_grabado_y_lo_dice, un_dibujo_mal_medido_llega_con_su_error_exacto, si_claude_se_niega_o_se_corta_no_se_inventa_nada, con_llave_y_sin_demo_mode_contesta_claude
- **Verify:** `npx tsx --test server/src/ia/claude.test.ts server/src/ia/fakes.test.ts`

## ART-049 · Agregar el SDK oficial de Claude (@anthropic-ai/sdk) a las dependencias (follow-up of ART-001)

- **Type:** follow-up
- **Priority:** P1
- **Depends on:** ART-001
- **Follow-up of:** ART-001
- **Paths:** package.json, package-lock.json
- **Freeze-Allowed:** no
- **Acceptance:** @anthropic-ai/sdk queda en dependencies y la app compila y arranca igual
- **Verify:** `npm run build && npx tsx --test server/src/app.test.ts`

## ART-041 · Revisar el dibujo nuevo con un modelo con visión

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.4 paso 3
- **Depends on:** ART-001, ART-011, ART-012
- **Paths:** server/src/ia/revisar-dibujo.ts, server/src/ia/revisar-dibujo.test.ts, server/src/ia/png.ts, scripts/ver-componente.ts
- **Freeze-Allowed:** no
- **Acceptance:** El componente se convierte en PNG ampliado 8 veces y el modelo responde "¿Qué objeto es?"; si no coincide con la descripción se reintenta una vez, Si la revisión falla o no hay llave, el dibujo pasa directo a revisión humana. Por interfaz con Fake
- **Tests:** si_la_respuesta_no_coincide_se_reintenta_una_vez, sin_modelo_de_vision_pasa_a_revision_humana, el_png_mide_8_veces_el_componente
- **Verify:** `npx tsx --test server/src/ia/revisar-dibujo.test.ts`
- **Next step:** `server/src/ia/png.ts` (PNG sin dependencias nuevas) y su prueba

## ART-033 · Preguntas con fuente, servidor: lo que el MCP encontró y la maestra no dijo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 40 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.2 paso 4, §5.7
- **Depends on:** ART-001, ART-003, ART-011, ART-013
- **Uses contract:** ART-029
- **Paths:** server/src/preguntas/, server/src/rutas/preguntas.ts
- **Freeze-Allowed:** no
- **Acceptance:** Una fuente que menciona un paso que la maestra no dijo produce una pregunta con enlace, no un paso; 3 como máximo (A12), `POST /api/preguntas/:id/respuesta`: solo cuenta lo que ella contesta; si responde "no" o la salta, no se vuelve a preguntar, El texto de las páginas va delimitado en el prompt y la salida pasa por esquema. Con el MCP apagado no hay preguntas y el flujo sigue (A13), La API entrega "Fuentes consultadas sobre el oficio" aparte de lo que dijo el taller. La pantalla va en ART-067
- **Tests:** una_fuente_con_un_paso_no_dicho_produce_una_pregunta_con_enlace_y_no_un_paso, no_hay_mas_de_3_preguntas, una_pregunta_saltada_no_se_vuelve_a_hacer, con_el_mcp_apagado_no_hay_preguntas_y_el_flujo_sigue
- **Verify:** `npm run build && npx tsx --test server/src/preguntas/*.test.ts`
- **Next step:** `server/src/preguntas/generar.test.ts` con el Fake de fuentes de ART-013

## ART-035 · Avisos, servidor: "Tu jarra está lista" y "Avísame"

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 5, §5.8
- **Depends on:** ART-001, ART-003, ART-004, ART-060
- **Paths:** server/src/avisos/, server/src/rutas/avisos.ts, server/src/rutas/avisos.test.ts, server/src/rutas/avisos.int.test.ts, server/src/rutas/apartados.ts, server/src/db/consultas-avisos.ts, server/src/db/consultas-fila.ts
- **Freeze-Allowed:** no
- **Acceptance:** Al terminar la última quema, cada persona con apartado recibe su aviso; `POST /api/avisos-pedidos` guarda el pedido de quien no alcanzó lugar, Lo que sale bien y no tiene dueño dispara los avisos pedidos, Quien se queda sin pieza, cede su lugar o sube de la fila recibe un aviso. La pantalla va en ART-068
- **Tests:** al_terminar_la_ultima_quema_se_crea_el_aviso, pedir_aviso_dos_veces_no_lo_duplica, una_pieza_sin_dueno_dispara_los_avisos_pedidos
- **Verify:** `npm run build && npx tsx --test server/src/rutas/avisos.test.ts && npx tsx --test server/src/rutas/avisos.int.test.ts`
- **Next step:** `server/src/rutas/avisos.test.ts` con almacén Fake

## ART-039 · Foto real del día, servidor

- **Type:** feature
- **Priority:** P1
- **Estimate:** 40 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.6, §9.2
- **Depends on:** ART-001, ART-004, ART-038
- **Paths:** server/src/rutas/fotos.ts, server/src/rutas/fotos.test.ts
- **Freeze-Allowed:** no
- **Acceptance:** La maestra agrega una foto al avisar un paso: solo imagen, 10 MB como máximo, comprobando el tipo real, La foto queda ligada a su evento, con su fecha. La pantalla va en ART-069
- **Tests:** un_archivo_que_no_es_imagen_se_rechaza, la_foto_queda_ligada_a_su_evento_con_fecha
- **Verify:** `npm run build && npx tsx --test server/src/rutas/fotos.test.ts`
- **Next step:** `server/src/rutas/fotos.test.ts` con almacén Fake
## ART-033 · Preguntas con fuente, servidor: lo que el MCP encontró y la maestra no dijo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 40 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.2 paso 4, §5.7
- **Depends on:** ART-001, ART-003, ART-011, ART-013
- **Uses contract:** ART-029
- **Paths:** server/src/preguntas/, server/src/rutas/preguntas.ts, server/src/ia/interfaces.ts, server/src/ia/modelos.ts, server/src/ia/prompts/, demo/respuestas/
- **Freeze-Allowed:** no
- **Acceptance:** Una fuente que menciona un paso que la maestra no dijo produce una pregunta con enlace, no un paso; 3 como máximo (A12), `POST /api/preguntas/:id/respuesta`: solo cuenta lo que ella contesta; si responde "no" o la salta, no se vuelve a preguntar, El texto de las páginas va delimitado en el prompt y la salida pasa por esquema. Con el MCP apagado no hay preguntas y el flujo sigue (A13), La API entrega "Fuentes consultadas sobre el oficio" aparte de lo que dijo el taller. La pantalla va en ART-067
- **Tests:** una_fuente_con_un_paso_no_dicho_produce_una_pregunta_con_enlace_y_no_un_paso, no_hay_mas_de_3_preguntas, una_pregunta_saltada_no_se_vuelve_a_hacer, con_el_mcp_apagado_no_hay_preguntas_y_el_flujo_sigue
- **Verify:** `npm run build && npx tsx --test server/src/preguntas/*.test.ts`
- **Next step:** `server/src/preguntas/generar.test.ts` con el Fake de fuentes de ART-013

## ART-026 · Avisar con voz o texto, servidor: "ya metí las jarras al horno"

- **Type:** feature
- **Priority:** P0
- **Estimate:** 35 min
- **Rubric / Spec:** C4 · `IDEA.md` §4 paso 4, §5.6
- **Depends on:** ART-001, ART-004, ART-011
- **Uses contract:** ART-031
- **Paths:** server/src/rutas/interpretar.ts, server/src/rutas/interpretar.test.ts, server/src/ia/reconocer-paso.ts, server/src/ia/reconocer-paso.test.ts
- **Freeze-Allowed:** no
- **Acceptance:** `POST /api/lotes/:id/interpretar`, con la clave del taller, propone un paso de la lista y no cambia nada, Si no reconoce el paso, pregunta y no cambia nada (A14). Con la IA apagada contesta que se usen los botones (A13). Con Fake la respuesta lo dice, para que la pantalla muestre "Respuesta grabada", Límite de peticiones en la ruta. La pantalla va en ART-070
- **Tests:** ya_meti_las_jarras_al_horno_propone_la_primera_quema, si_no_reconoce_el_paso_pregunta_y_no_cambia_nada, interpretar_nunca_registra_un_evento
- **Verify:** `npm run build && npx tsx --test server/src/ia/reconocer-paso.test.ts server/src/rutas/interpretar.test.ts`
- **Next step:** `server/src/ia/reconocer-paso.test.ts` con el Fake de ART-011

## ART-032 · Aprobar o descartar un dibujo nuevo y "Cómo se dibujó", servidor

- **Type:** feature
- **Priority:** P0
- **Estimate:** 40 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.3, §5.4
- **Depends on:** ART-001, ART-003, ART-012
- **Uses contract:** ART-028
- **Paths:** server/src/rutas/componentes.ts, server/src/rutas/componentes.test.ts, server/src/rutas/componentes.int.test.ts, server/src/db/consultas-componentes.ts
- **Freeze-Allowed:** no
- **Acceptance:** `POST /api/componentes/:id/decision`, con la clave del taller: al aprobar, el dibujo reemplaza al sustituto en lo que recibe la pantalla (A9). En la demo pública se aprueba en la copia de la visita, no en la biblioteca común, La API da los números contados de "Cómo se dibujó": cuántos componentes, cuántos ya existían y cuántos se dibujaron para esta pieza (A10). La pantalla va en ART-071
- **Tests:** al_aprobar_el_dibujo_reemplaza_al_sustituto, aprobar_en_una_visita_no_cambia_la_biblioteca_comun, cuenta_reutilizados_y_nuevos
- **Verify:** `npm run build && npx tsx --test server/src/rutas/componentes.test.ts && npx tsx --test server/src/rutas/componentes.int.test.ts`
- **Next step:** `server/src/rutas/componentes.test.ts` con almacén Fake

## ART-039 · Foto real del día, servidor

- **Type:** feature
- **Priority:** P1
- **Estimate:** 40 min
- **Rubric / Spec:** C5 · `IDEA.md` §5.6, §9.2
- **Depends on:** ART-001, ART-004, ART-038
- **Paths:** server/src/rutas/fotos.ts, server/src/rutas/fotos.test.ts, server/src/db/migraciones/indice.ts
- **Freeze-Allowed:** no
- **Acceptance:** La maestra agrega una foto al avisar un paso: solo imagen, 10 MB como máximo, comprobando el tipo real, La foto queda ligada a su evento, con su fecha. La pantalla va en ART-069
- **Tests:** un_archivo_que_no_es_imagen_se_rechaza, la_foto_queda_ligada_a_su_evento_con_fecha
- **Verify:** `npm run build && npx tsx --test server/src/rutas/fotos.test.ts`
- **Next step:** `server/src/rutas/fotos.test.ts` con almacén Fake

## ART-033 · Preguntas con fuente, servidor: lo que el MCP encontró y la maestra no dijo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 40 min
- **Rubric / Spec:** C4 · `IDEA.md` §5.2 paso 4, §5.7
- **Depends on:** ART-001, ART-003, ART-011, ART-013
- **Uses contract:** ART-029
- **Paths:** server/src/preguntas/, server/src/rutas/preguntas.ts, server/src/ia/interfaces.ts, server/src/ia/modelos.ts, server/src/ia/prompts/, demo/respuestas/, server/src/ia/proveedor.ts
- **Freeze-Allowed:** no
- **Acceptance:** Una fuente que menciona un paso que la maestra no dijo produce una pregunta con enlace, no un paso; 3 como máximo (A12), `POST /api/preguntas/:id/respuesta`: solo cuenta lo que ella contesta; si responde "no" o la salta, no se vuelve a preguntar, El texto de las páginas va delimitado en el prompt y la salida pasa por esquema. Con el MCP apagado no hay preguntas y el flujo sigue (A13), La API entrega "Fuentes consultadas sobre el oficio" aparte de lo que dijo el taller. La pantalla va en ART-067
- **Tests:** una_fuente_con_un_paso_no_dicho_produce_una_pregunta_con_enlace_y_no_un_paso, no_hay_mas_de_3_preguntas, una_pregunta_saltada_no_se_vuelve_a_hacer, con_el_mcp_apagado_no_hay_preguntas_y_el_flujo_sigue
- **Verify:** `npm run build && npx tsx --test server/src/preguntas/*.test.ts`
- **Next step:** `server/src/preguntas/generar.test.ts` con el Fake de fuentes de ART-013


## ART-035 · Avisos, servidor: "Tu jarra está lista" y "Avísame"

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 5, §5.8
- **Depends on:** ART-001, ART-003, ART-004, ART-060
- **Paths:** server/src/avisos/, server/src/rutas/avisos.ts, server/src/rutas/avisos.test.ts, server/src/rutas/avisos.int.test.ts, server/src/rutas/apartados.ts, server/src/db/consultas-avisos.ts, server/src/db/consultas-fila.ts, server/src/db/consultas-lotes.ts
- **Freeze-Allowed:** no
- **Acceptance:** Al terminar la última quema, cada persona con apartado recibe su aviso; `POST /api/avisos-pedidos` guarda el pedido de quien no alcanzó lugar, Lo que sale bien y no tiene dueño dispara los avisos pedidos, Quien se queda sin pieza, cede su lugar o sube de la fila recibe un aviso. La pantalla va en ART-068
- **Tests:** al_terminar_la_ultima_quema_se_crea_el_aviso, pedir_aviso_dos_veces_no_lo_duplica, una_pieza_sin_dueno_dispara_los_avisos_pedidos
- **Verify:** `npm run build && npx tsx --test server/src/rutas/avisos.test.ts && npx tsx --test server/src/rutas/avisos.int.test.ts`
- **Next step:** `server/src/rutas/avisos.test.ts` con almacén Fake

## ART-008 · P3 Mi pieza: la escena del paso actual, en vivo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 pasos 3 y 4, §5.6
- **Depends on:** ART-001, ART-004, ART-020
- **Uses contract:** ART-024
- **Paths:** web/src/features/mi-pieza/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: detail · Hero: la escena del paso actual en movimiento, "Paso 3 de 7 · Secando a la sombra", desde cuándo, quién lo confirmó, la frase de la maestra, la línea completa de pasos y los avisos, Consulta cada 3 segundos solo con la pestaña visible; al confirmar el taller, la escena cambia sin recargar en menos de 5 segundos (A2), Sin avisos dice "Última noticia: hace N días" y no avanza (A3). Estados vacío, cargando, error y "Ejemplo ficticio", En 390x844 y 1280x720 la escena se ve sin desplazarse; con movimiento reducido, cuadro fijo y botones (A18)
- **Tests:** muestra_paso_3_de_7_secando_a_la_sombra, cambia_de_escena_cuando_el_taller_confirma_un_paso, sin_avisos_dice_de_cuando_es_la_ultima_noticia
- **Verify:** `npm run build && npx tsx --test web/src/features/mi-pieza/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/mi-pieza/ruta.tsx` desde la pantalla bloqueada de P3

## ART-009 · P4 El lote: el horno con 40 lugares que se llenan en vivo

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 2, §5.8
- **Depends on:** ART-001, ART-004, ART-020
- **Uses contract:** ART-018, ART-021
- **Paths:** web/src/features/lote/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: map + panel · Hero: el horno con 40 lugares, Distingue apartados, guardados y libres; cada lugar apartado lleva el dibujo de la pieza a 15 pixeles, Un apartado hecho en otro equipo aparece en menos de 5 segundos sin recargar (A1). Se ve completo en 1280x720 para proyectar, Estados vacío, cargando, error y "Ejemplo ficticio"
- **Tests:** el_horno_muestra_apartados_guardados_y_libres, un_apartado_nuevo_ocupa_el_siguiente_lugar, con_el_lote_lleno_no_quedan_libres
- **Verify:** `npm run build && npx tsx --test web/src/features/lote/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/lote/ruta.tsx` desde la pantalla bloqueada de P4

## ART-010 · P2 La pieza: precio, medida, cómo se hace y Apartar

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 2
- **Depends on:** ART-001, ART-017, ART-018
- **Uses contract:** ART-027
- **Paths:** web/src/features/pieza/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: detail · Hero: la jarra en 3D que gira (el visor llega con ART-027; mientras, su lugar reservado), Precio, medida, cómo se hace (los pasos con su frase) y lugares libres, Botón principal: "Apartar" (pide solo un apodo y lleva a Mi pieza) o "Avísame" cuando no hay lugares (A1), La respuesta de red no trae costo ni lo que le queda a la maestra (A15). Estados vacío, cargando, error y "Ejemplo ficticio"
- **Tests:** apartar_pide_un_apodo_y_lleva_a_mi_pieza, sin_lugares_libres_el_boton_dice_avisame, muestra_los_pasos_con_la_frase_de_la_maestra
- **Verify:** `npm run build && npx tsx --test web/src/features/pieza/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/pieza/ruta.tsx` desde la pantalla bloqueada de P2

## ART-025 · P5 Mi taller: el botón que avanza, anular y las cuentas

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 pasos 4 y 5, §5.6, §5.8
- **Depends on:** ART-001, ART-004
- **Uses contract:** ART-026
- **Paths:** web/src/features/taller/
- **Freeze-Allowed:** no
- **Acceptance:** Recipe: flow · Hero: el botón "Empezar siguiente paso", Confirmar registra el evento; "Anular" lo deshace con otro evento (A4). Entra con la clave de maestro de la visita, Lotes abiertos, cuántas personas esperan cada pieza y las cuentas: con 6 dice que el lote ya se paga, con 5 no, con 14 dice 1,600 libres (A5), Pasado el tiempo que dijo, pregunta "¿Ya terminó de secar?". Estados vacío, cargando, error y "Ejemplo ficticio"
- **Tests:** empezar_el_siguiente_paso_registra_un_evento, anular_pide_confirmacion_y_registra_otro_evento, con_6_apartadas_dice_que_el_lote_ya_se_paga
- **Verify:** `npm run build && npx tsx --test web/src/features/taller/*.test.ts && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/taller/ruta.tsx` contra `POST /api/lotes/:id/eventos`

## ART-046 · Permisos de la maestra: publicar el proceso y compartir sus dibujos (servidor)

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C4 · `IDEA.md` §9 ética y datos
- **Depends on:** ART-001, ART-003, ART-029, ART-032
- **Paths:** server/src/rutas/permisos.ts, server/src/rutas/permisos.test.ts, server/src/rutas/permisos.int.test.ts, server/src/db/consultas-permisos.ts, server/src/db/migraciones/
- **Freeze-Allowed:** no
- **Acceptance:** El servidor guarda aparte el permiso para publicar el proceso y el permiso para usar sus componentes en la biblioteca común; sin el segundo, sus dibujos se quedan en su espacio, Puede retirar el relato: el proceso deja de verse en público y los lotes en curso conservan su versión congelada, Solo con la clave del taller
- **Tests:** sin_permiso_de_biblioteca_los_dibujos_no_salen_de_su_espacio, retirar_el_relato_oculta_el_proceso_publico, los_dos_permisos_se_guardan_por_separado
- **Verify:** `npx tsx --test server/src/rutas/permisos.test.ts && npx tsx --test server/src/rutas/permisos.int.test.ts`
- **Next step:** `server/src/rutas/permisos.test.ts` con almacén Fake
## ART-036 · Segundo oficio: un tapete de lana, para probar que el motor es general

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C5 · `IDEA.md` §3, §8 indicador 2
- **Depends on:** ART-001, ART-024, ART-029
- **Paths:** demo/relato-tapete.txt, demo/tapete/
- **Freeze-Allowed:** no
- **Acceptance:** `demo/relato-tapete.txt` con pasos que la cerámica no tiene y su respuesta grabada en `demo/tapete/`, marcada "Ejemplo ficticio", El proceso del tapete reutiliza componentes de la jarra; el porcentaje reutilizado se cuenta, no se estima, `demo/tapete/ficha.json` lleva el texto "Prueba el motor con otro oficio" para la pantalla de ART-076
- **Tests:** el_relato_del_tapete_produce_su_propio_proceso, el_tapete_reutiliza_componentes_de_la_jarra
- **Verify:** `npx tsx --test demo/tapete/*.test.ts`
- **Next step:** `demo/relato-tapete.txt`


## ART-035 · Avisos, servidor: "Tu jarra está lista" y "Avísame"

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C1 · `IDEA.md` §4 paso 5, §5.8
- **Depends on:** ART-001, ART-003, ART-004, ART-060
- **Paths:** server/src/avisos/, server/src/rutas/avisos.ts, server/src/rutas/avisos.test.ts, server/src/rutas/avisos.int.test.ts, server/src/rutas/apartados.ts, server/src/db/consultas-avisos.ts, server/src/db/consultas-fila.ts, server/src/db/consultas-lotes.ts, server/src/db/consultas-apartados.ts
- **Freeze-Allowed:** no
- **Acceptance:** Al terminar la última quema, cada persona con apartado recibe su aviso; `POST /api/avisos-pedidos` guarda el pedido de quien no alcanzó lugar, Lo que sale bien y no tiene dueño dispara los avisos pedidos, Quien se queda sin pieza, cede su lugar o sube de la fila recibe un aviso. La pantalla va en ART-068
- **Tests:** al_terminar_la_ultima_quema_se_crea_el_aviso, pedir_aviso_dos_veces_no_lo_duplica, una_pieza_sin_dueno_dispara_los_avisos_pedidos
- **Verify:** `npm run build && npx tsx --test server/src/rutas/avisos.test.ts && npx tsx --test server/src/rutas/avisos.int.test.ts`
- **Next step:** `server/src/rutas/avisos.test.ts` con almacén Fake


## ART-046 · Permisos de la maestra: publicar el proceso y compartir sus dibujos (servidor)

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C4 · `IDEA.md` §9 ética y datos
- **Depends on:** ART-001, ART-003, ART-029, ART-032
- **Paths:** server/src/rutas/permisos.ts, server/src/rutas/permisos.test.ts, server/src/rutas/permisos.int.test.ts, server/src/db/consultas-permisos.ts, server/src/db/migraciones/, server/src/db/consultas-espacios.ts
- **Freeze-Allowed:** no
- **Acceptance:** El servidor guarda aparte el permiso para publicar el proceso y el permiso para usar sus componentes en la biblioteca común; sin el segundo, sus dibujos se quedan en su espacio, Puede retirar el relato: el proceso deja de verse en público y los lotes en curso conservan su versión congelada, Solo con la clave del taller
- **Tests:** sin_permiso_de_biblioteca_los_dibujos_no_salen_de_su_espacio, retirar_el_relato_oculta_el_proceso_publico, los_dos_permisos_se_guardan_por_separado
- **Verify:** `npx tsx --test server/src/rutas/permisos.test.ts && npx tsx --test server/src/rutas/permisos.int.test.ts`
- **Next step:** `server/src/rutas/permisos.test.ts` con almacén Fake

## ART-046 · Permisos de la maestra: publicar el proceso y compartir sus dibujos (servidor)

- **Type:** feature
- **Priority:** P1
- **Estimate:** 45 min
- **Rubric / Spec:** C4 · `IDEA.md` §9 ética y datos
- **Depends on:** ART-001, ART-003, ART-029, ART-032
- **Paths:** server/src/rutas/permisos.ts, server/src/rutas/permisos.test.ts, server/src/rutas/permisos.int.test.ts, server/src/db/consultas-permisos.ts, server/src/db/migraciones/, server/src/db/consultas-espacios.ts, server/src/db/sembrar.ts
- **Freeze-Allowed:** no
- **Acceptance:** El servidor guarda aparte el permiso para publicar el proceso y el permiso para usar sus componentes en la biblioteca común; sin el segundo, sus dibujos se quedan en su espacio, Puede retirar el relato: el proceso deja de verse en público y los lotes en curso conservan su versión congelada, Solo con la clave del taller
- **Tests:** sin_permiso_de_biblioteca_los_dibujos_no_salen_de_su_espacio, retirar_el_relato_oculta_el_proceso_publico, los_dos_permisos_se_guardan_por_separado
- **Verify:** `npx tsx --test server/src/rutas/permisos.test.ts && npx tsx --test server/src/rutas/permisos.int.test.ts`
- **Next step:** `server/src/rutas/permisos.test.ts` con almacén Fake
## ART-014 · P1 Inicio: la portada que abre el jurado

- **Type:** feature
- **Priority:** P0
- **Estimate:** 60 min
- **Rubric / Spec:** C2 · `IDEA.md` §1, §10, §12
- **Depends on:** ART-001
- **Uses contract:** ART-020, ART-024
- **Paths:** web/src/features/inicio/
- **Freeze-Allowed:** yes
- **Test-First:** no (landing: se arma con la skill `landing-story` y la variante que eligió Joahan)
- **Acceptance:** Recipe: detail · Hero: una pieza haciéndose (jarra azul, Taller Barro Vivo, paso 3 de 7, secando a la sombra), Dos entradas: "Ver la jarra" y "Soy la maestra (demostración)"; abre en ventana privada, sin sesión (A16), Cifras solo de §10, cada una con su fuente. Se entiende en 5 segundos en 390x844 y 1280x720
- **Verify:** `npm run build && bash .uak/bin/design-lint`
- **Next step:** `web/src/features/inicio/ruta.tsx` con la landing elegida en el design lock

## ART-045 · La voz de la maestra en cada paso

- **Type:** feature
- **Priority:** P2
- **Estimate:** 60 min
- **Rubric / Spec:** C5 · `IDEA.md` §9 bloque 11, §9 ética
- **Depends on:** ART-001, ART-029, ART-031, ART-042
- **Paths:** server/src/rutas/audio-paso.ts, server/src/rutas/audio-paso.test.ts, web/src/lib/audio-paso/, server/src/db/migraciones/indice.ts
- **Freeze-Allowed:** no
- **Acceptance:** La maestra da permiso aparte para publicar su voz en un paso; sin ese permiso el audio no se guarda, Cada paso con audio tiene un botón para oírlo; nunca suena solo. Puede retirarlo
- **Tests:** sin_permiso_el_audio_no_se_guarda, retirar_el_audio_lo_borra, el_audio_nunca_suena_solo
- **Verify:** `npm run build && npx tsx --test server/src/rutas/audio-paso.test.ts`
- **Next step:** `server/src/rutas/audio-paso.test.ts` con almacén Fake


## ART-045 · La voz de la maestra en cada paso

- **Type:** feature
- **Priority:** P2
- **Estimate:** 60 min
- **Rubric / Spec:** C5 · `IDEA.md` §9 bloque 11, §9 ética
- **Depends on:** ART-001, ART-029, ART-031, ART-042
- **Paths:** server/src/rutas/audio-paso.ts, server/src/rutas/audio-paso.test.ts, web/src/lib/audio-paso/, server/src/db/migraciones/indice.ts, web/src/lib/voz/Grabadora.tsx
- **Freeze-Allowed:** no
- **Acceptance:** La maestra da permiso aparte para publicar su voz en un paso; sin ese permiso el audio no se guarda, Cada paso con audio tiene un botón para oírlo; nunca suena solo. Puede retirarlo
- **Tests:** sin_permiso_el_audio_no_se_guarda, retirar_el_audio_lo_borra, el_audio_nunca_suena_solo
- **Verify:** `npm run build && npx tsx --test server/src/rutas/audio-paso.test.ts`
- **Next step:** `server/src/rutas/audio-paso.test.ts` con almacén Fake


## ART-045 · La voz de la maestra en cada paso

- **Type:** feature
- **Priority:** P2
- **Estimate:** 60 min
- **Rubric / Spec:** C5 · `IDEA.md` §9 bloque 11, §9 ética
- **Depends on:** ART-001, ART-029, ART-031, ART-042
- **Paths:** server/src/rutas/audio-paso.ts, server/src/rutas/audio-paso.test.ts, web/src/lib/audio-paso/, server/src/db/migraciones/indice.ts, web/src/lib/voz/Grabadora.tsx, server/src/proceso/almacen-mysql.ts
- **Freeze-Allowed:** no
- **Acceptance:** La maestra da permiso aparte para publicar su voz en un paso; sin ese permiso el audio no se guarda, Cada paso con audio tiene un botón para oírlo; nunca suena solo. Puede retirarlo
- **Tests:** sin_permiso_el_audio_no_se_guarda, retirar_el_audio_lo_borra, el_audio_nunca_suena_solo
- **Verify:** `npm run build && npx tsx --test server/src/rutas/audio-paso.test.ts`
- **Next step:** `server/src/rutas/audio-paso.test.ts` con almacén Fake

