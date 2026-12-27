# Criterios de aceptación · A1 a A18

Los criterios completos están en `IDEA.md` §11.

**En la URL pública:** los 18 están **no medidos**. La app todavía no tiene dirección pública. Después de publicar, una persona repite esta tabla y anota el commit.

**En una computadora del equipo:** servidor compilado, MySQL 8 y respuestas grabadas (`DEMO_MODE=1`). Commit probado: `PENDIENTE`.

"Pasa" quiere decir que se vio pasar en esa corrida. La columna "Con qué" dice si fue en un navegador, contra MySQL o en una prueba de código.

| # | Criterio | URL pública | En el equipo | Con qué |
|---|---|---|---|---|
| A1 | Lo apartado aparece en el lote en menos de 5 s, sin recargar | no medido | pasa: 3.4 s | Navegador, dos ventanas, 390 y 1280 (`e2e/recorrido.py`) |
| A2 | La maestra confirma y Mi pieza cambia en menos de 5 s | no medido | pasa: 2.9 s | Navegador, dos ventanas, 390 y 1280 (`e2e/recorrido.py`) |
| A3 | Sin avisos la pieza no avanza y dice de cuándo es la última noticia | no medido | pasa | `sin_avisos_la_pieza_no_avanza_y_dice_la_ultima_noticia` |
| A4 | Anular regresa un paso y conserva el historial | no medido | pasa | `anular_regresa_al_paso_anterior_y_conserva_el_historial` |
| A5 | Con 6 apartadas el lote se paga; con 5, no; con 14 quedan 1,600 libres | no medido | pasa | MySQL: `con_6_se_paga_con_5_no_y_con_14_quedan_1600` |
| A6 | Dos personas no se quedan el último lugar | no medido | pasa | `dos_personas_no_se_quedan_el_ultimo_lugar` |
| A7 | Un paso sin su frase en el relato no se guarda | no medido | pasa | `un_paso_con_una_frase_que_no_esta_en_el_relato_no_se_guarda` |
| A8 | Si falta una herramienta, la escena sale con su sustituto | no medido | pasa | `una_escena_con_un_faltante_se_guarda_con_su_sustituto` |
| A9 | Al aprobar el dibujo reemplaza al sustituto sin recargar | no medido | pasa | `aprobar_cambia_el_dibujo_sin_recargar`, `al_aprobar_el_dibujo_reemplaza_al_sustituto` |
| A10 | Un segundo relato reutiliza la herramienta y no llama a la IA | no medido | pasa | `un_segundo_relato_reutiliza_el_componente_y_no_llama_a_la_ia` |
| A11 | Un componente mal medido se rechaza y la página sigue completa | no medido | pasa | `un_componente_mal_medido_se_rechaza_y_queda_el_sustituto` |
| A12 | Una fuente con un paso no dicho produce una pregunta con enlace | no medido | pasa, con fuentes grabadas | `una_fuente_con_un_paso_no_dicho_produce_una_pregunta_con_enlace_y_no_un_paso` |
| A13 | Con el MCP o la IA apagados, el flujo se completa a mano | no medido | pasa | `con_el_mcp_apagado_no_hay_preguntas_y_el_flujo_sigue`, `con_la_ia_apagada_se_agregan_pasos_a_mano` |
| A14 | Si no reconoce el paso avisado, pregunta y no cambia nada | no medido | pasa | `si_no_reconoce_el_paso_pregunta_y_no_cambia_nada` |
| A15 | El costo y lo que le queda no salen al cliente | no medido | pasa | MySQL: `ninguna_respuesta_publica_trae_el_costo_ni_lo_que_le_queda` |
| A16 | Abre en ventana privada, sin sesión, y deja recorrer los dos lados | no medido | pasa | Navegador, contextos sin cookies ni datos guardados (`e2e/recorrido.py`) |
| A17 | Dos visitas no se afectan y "Reiniciar" solo borra la propia | no medido | pasa | `reiniciar_solo_borra_el_espacio_propio`, `sembrar_otro_espacio_no_toca_el_primero` |
| A18 | Con movimiento reducido no hay animación automática | no medido | pasa | Navegador, 390, comparando 8 cuadros del dibujo (`e2e/recorrido.py`) |

## Lo que no se ha medido

- Nada con un modelo de IA real ni con Tavily real: todo lo anterior usó respuestas grabadas.
- Tiempos con la red de otra persona. Los 3.4 y 2.9 segundos son en la misma máquina.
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
