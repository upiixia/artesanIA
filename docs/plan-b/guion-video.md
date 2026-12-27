# Guion del video · 2 minutos

Se graba con la app publicada. Si falla la red, la IA o el MCP, se usa `DEMO_MODE=1` y se deja a la vista "Respuesta grabada".

**Antes de grabar**

1. Abre la portada en dos ventanas privadas: una angosta, como celular (Carmen), y otra de computadora (la maestra).
2. En la de la maestra, toca **Soy la maestra (demostración)** y copia la clave del taller.
3. En la angosta, abre **Mi pieza de Lupita** con el enlace de esa misma demostración.
4. En la otra, abre **Mi taller**, escribe la clave y deja a la vista el paso 3, "Secando a la sombra".
5. Para el minuto 1:00, en otra pestaña de la maestra: **Crear proceso**, **Probar con un ejemplo ficticio**, **Usar el relato de ejemplo**, **Separar en pasos**. Cuando salga "Revisa tus pasos", abre **Ver la clave de tu taller de ejemplo** y cópiala: no es la misma del punto 2. La demo sembrada no trae preguntas ni dibujos por aprobar; salen de aquí. No toques "Aprobar el proceso" antes de grabar.

| Tiempo | Pantalla | Voz |
|---|---|---|
| 0:00 | Portada | "Mi mamá veía algo en un pueblo, volvía meses después y ya no había. Y si lo encargas, no sabes nada hasta que llega." |
| 0:15 | Las dos ventanas. En Mi taller: **Marcar como terminado**, confirmar, **Empezar siguiente paso**, confirmar | "La maestra avisa que ya metió las jarras al horno. Y en el celular de quien la apartó, su jarra entra al fuego." |
| 0:40 | Una ventana nueva, con otro apodo (Carmen) y **Apartar**. Después, El lote | "Carmen aparta la suya antes de que exista. La maestra ya sabe para quién la hace." |
| 1:00 | La pestaña del punto 5: los pasos con su frase. Abajo, **Contestar preguntas**, escribir la clave y **Entrar**: la pregunta con su fuente. Regresar, **Cómo se dibujó**, clave y **Entrar**: la tina de esmalte por aprobar | "Todo sale de lo que ella contó. Cada paso guarda su frase. Una fuente pública solo sirve para preguntarle. Y ningún dibujo nuevo sale sin que lo apruebe." |
| 1:30 | **Otro oficio** (el tapete). No hay botón que lleve ahí: abre `/otro-oficio` en la barra de direcciones | "El motor sirve para otro oficio: de 13 dibujos del tapete, 9 ya estaban en la jarra." |
| 1:45 | Portada, sección "Por qué importa" | "Las artesanías dan casi una tercera parte del trabajo del sector cultural y menos de una quinta parte de su PIB. El trabajo siempre estuvo ahí. Ahora se ve." |

**Cuidado al grabar**

- Con `DEMO_MODE=1` la fuente de la pregunta dice "Fuente grabada de demostración (no es una búsqueda real)". No la presentes como una búsqueda real.
- No mostrar claves de IA ni el token de Think4ever.
- No decir "talavera" para la jarra: es una denominación de origen de otra región.
- No hay 3D en esta versión: `demo/semilla.json` tiene `"glb": null` y no hay ningún .glb en el repo. La pieza muestra su dibujo de pixeles. No decir que se ve en 3D, que se puede ver en casa ni que el dibujo se convierte en la pieza real.

El archivo final va en `docs/plan-b/artesania-demo.mp4`. Todavía no está grabado.
