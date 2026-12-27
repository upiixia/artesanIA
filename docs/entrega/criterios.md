# Criterios de aceptación · A1 a A18

Los criterios completos están en `IDEA.md` §11.

**En la URL pública:** los 18 están **no medidos**. La app todavía no tiene dirección pública. Después de publicar, una persona repite esta tabla y anota el commit.

**En una computadora del equipo:** el commit probado es `b284367`. Esta corrida fue sin MySQL y sin navegador (esta máquina no tiene MySQL ni dirección pública). Pruebas de código, con `npx tsx --test`:
- Suite completa sin MySQL (`*.test.ts` menos `*.int.test.ts`): **339 pasan, 0 fallan**.
- Los 13 archivos de pruebas relacionados con los criterios (sin MySQL): **97 pasan, 0 fallan**.
- Las pruebas con MySQL (`*.int.test.ts`) y `e2e/recorrido.py` **no se corrieron** aquí.

"Pasa" quiere decir que se vio pasar en esa corrida. "No medido" quiere decir que no se pudo medir en esta corrida y que no hay un dato verificable de otra. La columna "Con qué" dice si fue en un navegador, contra MySQL o en una prueba de código.

| # | Criterio | URL pública | En el equipo | Con qué |
|---|---|---|---|---|
| A1 | Lo apartado aparece en el lote en menos de 5 s, sin recargar | no medido | no medido | Navegador, dos ventanas, 390 y 1280 (`e2e/recorrido.py`). No corrido aquí. No hay registro del tiempo que se midió antes. |
| A2 | La maestra confirma y Mi pieza cambia en menos de 5 s | no medido | no medido | Navegador, dos ventanas, 390 y 1280 (`e2e/recorrido.py`). No corrido aquí. No hay registro del tiempo que se midió antes. |
| A3 | Sin avisos la pieza no avanza y dice de cuándo es la última noticia | no medido | pasa | `sin_avisos_la_pieza_no_avanza_y_dice_la_ultima_noticia` (prueba de código) |
| A4 | Anular regresa un paso y conserva el historial | no medido | pasa | `anular_regresa_al_paso_anterior_y_conserva_el_historial` (prueba de código) |
| A5 | Con 6 apartadas el lote se paga; con 5, no; con 14 quedan 1,600 libres | no medido | no medido aquí (sin MySQL) | MySQL: `con_6_se_paga_con_5_no_y_con_14_quedan_1600` (no corrida). Prueba de código que cubre la regla con 5, 6 y 14 apartados: `el_lote_publico_no_trae_costo_ni_libre_por_pieza` (pasa). |
| A6 | Dos personas no se quedan el último lugar | no medido | pasa | `dos_personas_no_se_quedan_el_ultimo_lugar` (prueba de código con almacén simulado; la prueba con MySQL, `apartados.int.ts`, no se corrió) |
| A7 | Un paso sin su frase en el relato no se guarda | no medido | pasa | `un_paso_con_una_frase_que_no_esta_en_el_relato_no_se_guarda` (prueba de código) |
| A8 | Si falta una herramienta, la escena sale con su sustituto | no medido | pasa | `una_escena_con_un_faltante_se_guarda_con_su_sustituto` (prueba de código) |
| A9 | Al aprobar el dibujo reemplaza al sustituto sin recargar | no medido | pasa | `aprobar_cambia_el_dibujo_sin_recargar`, `al_aprobar_el_dibujo_reemplaza_al_sustituto` (prueba de código; la primera revisa la lógica, no el navegador) |
| A10 | Un segundo relato reutiliza la herramienta y no llama a la IA | no medido | pasa | `un_segundo_relato_reutiliza_el_componente_y_no_llama_a_la_ia` (prueba de código) |
| A11 | Un componente mal medido se rechaza y la página sigue completa | no medido | pasa | `un_componente_mal_medido_se_rechaza_y_queda_el_sustituto` (prueba de código: tamaño y tipo). Color no revisado en esta corrida. |
| A12 | Una fuente con un paso no dicho produce una pregunta con enlace | no medido | pasa, con fuentes grabadas | `una_fuente_con_un_paso_no_dicho_produce_una_pregunta_con_enlace_y_no_un_paso` (prueba de código) |
| A13 | Con el MCP o la IA apagados, el flujo se completa a mano | no medido | pasa | `con_el_mcp_apagado_no_hay_preguntas_y_el_flujo_sigue`, `con_la_ia_apagada_se_agregan_pasos_a_mano` (prueba de código) |
| A14 | Si no reconoce el paso avisado, pregunta y no cambia nada | no medido | pasa | `si_no_reconoce_el_paso_pregunta_y_no_cambia_nada` (prueba de código) |
| A15 | El costo y lo que le queda no salen al cliente | no medido | no medido aquí (sin MySQL) | MySQL: `ninguna_respuesta_publica_trae_el_costo_ni_lo_que_le_queda` (no corrida). Pruebas de código de la parte pública: `el_lote_publico_no_trae_costo_ni_libre_por_pieza` y `la_pieza_publica_no_trae_libre_por_pieza_ni_costo` (pasan). |
| A16 | Abre en ventana privada, sin sesión, y deja recorrer los dos lados | no medido | no medido | Navegador, contextos sin cookies ni datos guardados (`e2e/recorrido.py`). No corrido aquí. Sin prueba de código. |
| A17 | Dos visitas no se afectan y "Reiniciar" solo borra la propia | no medido | pasa en parte | `reiniciar_solo_borra_el_espacio_propio` (pasa, prueba de código). `sembrar_otro_espacio_no_toca_el_primero` está en `sembrar.int.test.ts` (MySQL, no corrida). Dos visitas a la vez: no medido aquí. |
| A18 | Con movimiento reducido no hay animación automática | no medido | no medido | Navegador, 390, comparando 8 cuadros del dibujo (`e2e/recorrido.py`). No corrido aquí. Parte de código: `con_movimiento_reducido_no_hay_animacion_automatica` (reloj, pasa); los pasos con botones no se probaron aquí. |

## Lo que no se ha medido

- Nada con un modelo de IA real ni con Tavily real: todo lo anterior usó respuestas grabadas.
- Tiempos de A1 y A2 (3.4 y 2.9 s): no hay registro de dónde salieron en el repositorio ni en `claims`, así que no se repiten aquí. Hay que volver a medirlos con MySQL y `e2e/recorrido.py`.
- Tiempos con la red de otra persona.
- Pruebas con MySQL (`*.int.test.ts`) y navegador (`e2e/recorrido.py`): no se corrieron en esta corrida.
- Think4ever: si compila la app, si deja llamadas salientes y si mantiene el proceso encendido.

## Cómo repetirlo

En la dirección pública:

```bash
E2E_URL=https://DIRECCION-PUBLICA python3 e2e/recorrido.py
```

Con la base de datos de esta máquina:

```bash
DATABASE_URL=mysql://USUARIO@127.0.0.1:3306/BASE python3 e2e/recorrido.py
```
