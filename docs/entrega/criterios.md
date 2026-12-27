# Criterios de aceptación · A1 a A18

Los criterios completos están en `IDEA.md` §11.

**En la URL pública** (https://cell-ssm-use1-0005.us.portal.think4ever.com/project-08ba66a2c5/8473b20fea/), el 27 de diciembre a las 05:07, con el código de `main` en el commit `7081409` y respuestas grabadas: en un navegador sin sesión, a 390 px, abrió la portada, **Ver la jarra**, apartó con un apodo, llegó a Mi pieza, la dirección de Mi pieza abrió otra vez al recargarla y la barra llevó a El lote, La pieza, Mi taller e Inicio, sin errores en la consola ni respuestas de error. Eso cubre el lado del cliente de A16. El lado de la maestra y los otros 17 criterios siguen **no medidos** ahí: una persona repite esta tabla y anota el commit.

**En una computadora del equipo**, el 27 de diciembre, con respuestas grabadas (`DEMO_MODE=1`):
- Recorrido en Edge con dos ventanas (`e2e/recorrido.py`), servidor compilado y MySQL 8.4 real: **3 pasan, 0 fallan**. Commit `56377cc`, de la rama `feat/art-037`. Esa prueba **todavía no está en `main`**: entra con ART-037.
- Pruebas con MySQL real (`*.int.test.ts` y `apartados.int.ts`): **41 pasan, 0 fallan**. Commit `c8ed3ea`.
- Pruebas sin base de datos: **339 pasan, 0 fallan**. Commit `b284367`.

"Pasa" quiere decir que se vio pasar en esa corrida. "No medido" quiere decir que no se ha medido. La columna "Con qué" dice si fue en un navegador, contra MySQL o en una prueba de código.

| # | Criterio | URL pública | En el equipo | Con qué |
|---|---|---|---|---|
| A1 | Lo apartado aparece en el lote en menos de 5 s, sin recargar | no medido | pasa: 3.3 s en 390 y 3.1 s en 1280 | Navegador, dos ventanas (`e2e/recorrido.py`) |
| A2 | La maestra confirma y Mi pieza cambia en menos de 5 s | no medido | pasa: 2.1 s en 390 y 2.5 s en 1280 | Navegador, dos ventanas (`e2e/recorrido.py`) |
| A3 | Sin avisos la pieza no avanza y dice de cuándo es la última noticia | no medido | pasa | `sin_avisos_la_pieza_no_avanza_y_dice_la_ultima_noticia` (prueba de código) |
| A4 | Anular regresa un paso y conserva el historial | no medido | pasa | `anular_regresa_al_paso_anterior_y_conserva_el_historial` (prueba de código) |
| A5 | Con 6 apartadas el lote se paga; con 5, no; con 14 quedan 1,600 libres | no medido | pasa | MySQL: `con_6_se_paga_con_5_no_y_con_14_quedan_1600` |
| A6 | Dos personas no se quedan el último lugar | no medido | pasa | MySQL: `dos_personas_no_se_quedan_el_ultimo_lugar` (`apartados.int.ts`) |
| A7 | Un paso sin su frase en el relato no se guarda | no medido | pasa | `un_paso_con_una_frase_que_no_esta_en_el_relato_no_se_guarda` (prueba de código) |
| A8 | Si falta una herramienta, la escena sale con su sustituto | no medido | pasa | `una_escena_con_un_faltante_se_guarda_con_su_sustituto` (prueba de código) |
| A9 | Al aprobar el dibujo reemplaza al sustituto sin recargar | no medido | pasa | `aprobar_cambia_el_dibujo_sin_recargar`, `al_aprobar_el_dibujo_reemplaza_al_sustituto` (prueba de código; la primera revisa la lógica, no el navegador) |
| A10 | Un segundo relato reutiliza la herramienta y no llama a la IA | no medido | pasa | `un_segundo_relato_reutiliza_el_componente_y_no_llama_a_la_ia` (prueba de código) |
| A11 | Un componente mal medido se rechaza y la página sigue completa | no medido | pasa | `un_componente_mal_medido_se_rechaza_y_queda_el_sustituto` (prueba de código: tamaño y tipo). Color no revisado en esta corrida. |
| A12 | Una fuente con un paso no dicho produce una pregunta con enlace | no medido | pasa, con fuentes grabadas | `una_fuente_con_un_paso_no_dicho_produce_una_pregunta_con_enlace_y_no_un_paso` (prueba de código) |
| A13 | Con el MCP o la IA apagados, el flujo se completa a mano | no medido | pasa | `con_el_mcp_apagado_no_hay_preguntas_y_el_flujo_sigue`, `con_la_ia_apagada_se_agregan_pasos_a_mano` (prueba de código) |
| A14 | Si no reconoce el paso avisado, pregunta y no cambia nada | no medido | pasa | `si_no_reconoce_el_paso_pregunta_y_no_cambia_nada` (prueba de código) |
| A15 | El costo y lo que le queda no salen al cliente | no medido | pasa | MySQL: `ninguna_respuesta_publica_trae_el_costo_ni_lo_que_le_queda` |
| A16 | Abre en ventana privada, sin sesión, y deja recorrer los dos lados | pasa en parte: lado del cliente; el de la maestra, no medido | pasa | Navegador, contextos sin cookies ni datos guardados, del lado del cliente y de la maestra (`e2e/recorrido.py`) |
| A17 | Dos visitas no se afectan y "Reiniciar" solo borra la propia | no medido | pasa | MySQL: `el_camino_de_la_demo_pasa_de_punta_a_punta` abre dos visitas y reinicia una; `sembrar_otro_espacio_no_toca_el_primero` |
| A18 | Con movimiento reducido no hay animación automática | no medido | pasa en parte | Navegador, 390, comparando 8 cuadros del dibujo (`e2e/recorrido.py`). Recorrer los pasos con botones: no medido |

## Lo que no se ha medido

- Nada con un modelo de IA real ni con Tavily real: todo lo anterior usó respuestas grabadas.
- Tiempos con la red de otra persona. Los de A1 y A2 son en una misma máquina.
- Think4ever: si deja llamadas salientes y cuánto tiempo mantiene el proceso encendido. Que compila la app y la arranca sí se vio el 27 de diciembre (commit `7081409`).
- MySQL de Think4ever: con la contraseña por defecto de MySQL 8 (`caching_sha2_password`) y sin TLS, la conexión puede fallar con un error que menciona "RSA public key". Nos pasó en una base nueva; se resolvió al iniciar sesión una vez por una conexión cifrada.

## Cómo repetirlo

`e2e/recorrido.py` está en la rama `feat/art-037`. Mientras no entre a `main`, tráela primero:

```bash
git fetch origin && git checkout --detach origin/feat/art-037
```

En una de nuestras computadoras con Windows, el Chromium de Playwright se quedó varias veces sin abrir la página y la prueba falló por tiempo. Con Edge pasó completa: agrega `E2E_NAVEGADOR=msedge`.

En la dirección pública:

```bash
E2E_URL=https://cell-ssm-use1-0005.us.portal.think4ever.com/project-08ba66a2c5/8473b20fea/ python3 e2e/recorrido.py
```

Con la base de datos de esta máquina:

```bash
DATABASE_URL=mysql://USUARIO@127.0.0.1:3306/BASE python3 e2e/recorrido.py
```
