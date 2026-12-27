# ArtesanIA

## Instrucciones para Think4ever

Con este documento, genera solo el **concepto** del proyecto: requisitos, flujos, pantallas, reglas de negocio, modelo de datos, integraciones y agentes de IA.

- **No escribas código ni inicies el desarrollo.** El código lo escribe el equipo en un repositorio de GitHub conectado a este proyecto.
- No agregues pantallas, roles ni funciones que no estén aquí. Si falta un dato, pregúntalo.
- Usa los nombres y los identificadores de este documento (R1 para reglas, P1 para pantallas, F1 para flujos) para que el plano y el código coincidan.
- Toda la interfaz va en español de México.

## 1. Qué es

Aplicación web para apartar una artesanía antes de que exista y entrar cualquier día a ver en qué punto de su proceso va.

El maestro cuenta con su voz cómo hace la pieza. La IA convierte ese relato en una animación en pixel art, paso por paso. Cuando el maestro avisa "ya metí las jarras al horno", la pieza entra al fuego en la pantalla de quien la apartó.

**Lema:** Mira cómo nace tu pieza.

## 2. Problema

El trabajo artesanal es invisible hasta que se vuelve un objeto en una mesa.

- **El cliente** no encuentra la pieza que quiere, se va y no vuelve. Si la encarga, espera sin saber nada.
- **El maestro** no se entera de qué le pidieron y produce adivinando.
- **El oficio** se compara por precio contra algo hecho en fábrica, porque nadie ve las horas ni los pasos.

Datos de apoyo:

- En 2025 las artesanías dieron 31.3 % de los puestos de trabajo del sector cultural y 18.9 % de su PIB. Fuente: INEGI, Cuenta Satélite de la Cultura 2025.
- El diagnóstico de FONART registró 1,118,232 personas artesanas. Fuente: Auditoría Superior de la Federación, Cuenta Pública 2021.
- La talavera tradicional toma al menos seis meses. Fuente: BUAP, revista Elementos.

## 3. Caso de ejemplo

Se muestra siempre con la etiqueta "Ejemplo ficticio".

- Taller Barro Vivo, cerámica mayólica en Dolores Hidalgo, Guanajuato. No usar la palabra "talavera" en la app.
- Jarra azul de 24 cm, 350 pesos. A la maestra le quedan 200 libres por pieza.
- Un lote de 40 lugares: 5 guardados para el puesto, 3 por si algo se rompe y 32 para apartar. El lote cuesta 1,200 pesos.
- Proceso de 7 pasos: amasar, tornear, secar a la sombra, primera quema, esmaltar, pintar, segunda quema.

## 4. Usuarios

| Rol | Qué hace | Cómo entra |
|---|---|---|
| Maestro o maestra | Cuenta su proceso, abre lotes y avisa los avances | Enlace privado del taller |
| Cliente | Ve la pieza, aparta y sigue su proceso | Enlace o QR público. Solo escribe un apodo |

No hay registro con contraseña, administrador ni otros roles.

## 5. Pantallas

- **P1. Inicio.** Explica la idea en cinco segundos, muestra una pieza en proceso y tiene dos entradas: "Ver la jarra" y "Soy la maestra (demostración)".
- **P2. La pieza.** Modelo 3D giratorio, precio, medida, cómo se hace y lugares libres. Botón principal: "Apartar" o "Avísame".
- **P3. Mi pieza.** La escena del paso actual en grande y en movimiento. Dice "Paso 3 de 7: secando a la sombra", desde cuándo, quién lo confirmó, la frase del maestro y la línea completa de pasos. También muestra los avisos.
- **P4. El lote.** Un horno con 40 lugares que se llenan en vivo. Distingue apartados, guardados y libres. Se usa para proyectar.
- **P5. Mi taller.** Botón para avisar el siguiente paso, nota de voz, lotes abiertos, cuántas personas esperan cada pieza y las cuentas del lote.
- **P6. Crear proceso.** Grabar o escribir el relato, revisar pasos y dibujos, contestar preguntas y aprobar.

Reglas de interfaz: primero celular, un solo botón principal por pantalla, letra de 16 px o más, botones de 48 px o más, contraste AA, uso con teclado y respeto a la opción de menos movimiento. Toda pantalla tiene estados vacío, cargando y error.

Estilo: fondo blanco, texto casi negro (#16181d) y azul cobalto (#2446c8) como acento. El color fuerte lo pone la pieza. Sin rosa, degradados, cenefas ni emojis.

## 6. Flujos

**F1. Crear el proceso (maestro)**

1. Graba o escribe cómo hace la pieza.
2. La IA separa el relato en pasos, cada uno con la frase exacta que lo respalda.
3. El servidor comprueba que cada frase exista en el relato. Si no existe, descarta el paso y lo pregunta.
4. Se consultan fuentes públicas del oficio con el MCP de Tavily. De ahí salen, como máximo, tres preguntas con enlace a su fuente.
5. La IA arma la escena de cada paso con dibujos de la biblioteca. Si falta uno, usa un sustituto y se dibuja en segundo plano.
6. El maestro corrige, reordena, reserva o quita pasos, y aprueba.

**F2. Abrir un lote (maestro)**

1. Indica lugares, guardados, costo y hasta qué paso se puede apartar.
2. Confirma. El lote conserva la versión del proceso con la que se abrió.

**F3. Apartar (cliente)**

1. Abre la pieza y toca "Apartar".
2. Escribe un apodo y recibe su enlace privado a "Mi pieza".
3. Su pieza aparece en el lote en menos de 5 segundos. Si ya no hay lugar, queda en fila o pide un aviso.

**F4. Avanzar un paso (maestro)**

1. Toca "Empezar siguiente paso" o dice "ya metí las jarras al horno".
2. La app pregunta "¿Empezó la primera quema?".
3. Confirma. "Mi pieza" cambia en la pantalla de cada cliente en menos de 5 segundos.
4. Si se equivocó, anula el aviso y la pieza regresa al paso anterior. El historial se conserva.

**F5. Terminar y entregar**

1. El maestro termina el último paso y marca qué piezas salieron bien.
2. El dibujo de pixeles se convierte en la pieza en 3D y el cliente recibe el aviso "Tu jarra está lista".
3. Las piezas buenas sin dueño disparan los avisos pedidos.
4. Pago y entrega se acuerdan fuera de la app.

## 7. Reglas de negocio

- **R1.** La IA propone y la persona decide. Nada se publica ni cambia sin confirmación.
- **R2.** Cada paso lleva una frase textual del relato. Sin frase comprobada, no hay paso.
- **R3.** El paso actual sale solo de lo que confirmó el taller. El reloj nunca avanza una pieza. Sin avisos, la app dice de cuándo es la última noticia.
- **R4.** La duración que mencionó el maestro se muestra como "suele tardar". Nunca como promesa de entrega.
- **R5.** Las fuentes externas solo generan preguntas. Nunca agregan pasos, técnicas ni orígenes.
- **R6.** La IA no dibuja la pieza, diseños o símbolos de una comunidad ni rostros. La pieza sale de su foto o de su 3D.
- **R7.** Un dibujo nuevo entra a la biblioteca solo si pasa la validación y una persona lo aprueba.
- **R8.** Antes de dibujar algo nuevo se busca en la biblioteca. Si existe, se reutiliza.
- **R9.** Lugares para apartar = capacidad menos guardados. Máximo 6 por cliente.
- **R10.** Dos personas no pueden quedarse con el mismo lugar.
- **R11.** El lote se paga cuando la suma de lo que le queda al maestro por pieza apartada llega al costo. Ejemplo: 6 piezas de 200 cubren 1,200. Con 14 quedan 1,600 libres. Lo calcula el código, no la IA.
- **R12.** El costo del lote y lo que le queda al maestro los ve solo él. No van en respuestas públicas.
- **R13.** Si alguien cancela, su lugar pasa al siguiente de la fila.
- **R14.** Un paso reservado se muestra como "Hay un paso que el taller prefiere guardar".
- **R15.** Un proceso aprobado no se edita. Se crea otra versión, y los lotes en curso no cambian.
- **R16.** La app no cobra, no pide anticipos y no promete fechas. Un apartado no se llama venta.
- **R17.** Del cliente solo se guarda un apodo. Sin nombre real, teléfono ni correo.
- **R18.** Cada visita usa su propia copia de la demostración. "Reiniciar" solo afecta esa copia.
- **R19.** Los datos inventados dicen "Ejemplo ficticio".

## 8. Estados

- **Proceso:** generando, borrador, aprobado.
- **Paso dentro de un lote:** por empezar, en curso, en pausa, lista.
- **Lote:** abierto, reconfirmando, en proceso, listo, cancelado.
- **Apartado:** en fila, apartado, confirmado, cancelado, entregado.
- **Dibujo:** generando, borrador, aprobado, rechazado.

## 9. Modelo de datos (MySQL)

| Entidad | Campos principales |
|---|---|
| Espacio | clave, tipo (presentación o visita), fecha |
| Taller | espacio, nombre, oficio, localidad, clave del maestro, ficticio |
| Pieza | taller, nombre, color, precio, libre por pieza (privado), altura, existencias, foto, modelo 3D, estado |
| Proceso | pieza, versión, relato, estado |
| Paso | proceso, orden, título, frase, duración dicha, reservado, escena en JSON |
| Pregunta | proceso, texto, fuente, enlace, respuesta, estado |
| Componente | nombre, tipo, etiquetas, dibujo en JSON, origen (base o IA), estado |
| Trabajo | tipo, entrada, estado, intentos, error |
| Lote | taller, pieza, proceso, lugares, guardados, costo (privado), paso límite, estado |
| Evento de paso | lote, paso, tipo (empezó, terminó, anulado), fecha, foto |
| Cliente | espacio, apodo, clave privada |
| Apartado | lote, cliente, turno, estado, resultado |
| Aviso pedido | cliente, pieza, estado |
| Aviso | cliente, texto, pieza, fecha, leído |

Los eventos de paso solo se agregan. Un error se anula con otro evento.

## 10. Agentes de IA

Todos corren en el servidor, devuelven JSON validado contra un esquema y nunca devuelven código.

| Agente | Recibe | Devuelve | Si falla |
|---|---|---|---|
| Transcriptor | Nota de voz | Texto en español | Se escribe a mano |
| Extractor de pasos | Relato | Pasos con frase y duración dicha | Pasos a mano |
| Investigador del oficio | Oficio, técnica y localidad, con resultados del MCP | Hasta 3 preguntas con fuente | Sin preguntas |
| Director de escenas | Pasos y dibujos disponibles | Escena por paso y dibujos faltantes | Escena por defecto |
| Ilustrador | Descripción y tamaño | Dibujo en pixeles como datos | Se queda el sustituto |
| Intérprete de avances | Voz o texto y la lista de pasos | El paso que se propone confirmar | Botones |

## 11. Integraciones

- **MCP externo: Tavily**, herramienta `tavily_search`, llamado desde el servidor. Aporta fuentes públicas del oficio para hacerle mejores preguntas al maestro (F1, paso 4). Nunca recibe datos de clientes ni el relato completo.
- **Proveedor de IA** para texto, voz y visión, desde el servidor.
- **Visor 3D** `model-viewer`, con realidad aumentada como función opcional.
- **GitHub** para el código.

Las llaves van en variables de entorno, nunca en el código ni en el navegador: `DATABASE_URL`, `IA_API_KEY`, `TAVILY_API_KEY`, `PUBLIC_BASE_URL`, `DEMO_MODE`.

## 12. Arquitectura

- Opción de Think4ever: **Node.js + MySQL**, con la base de datos de la plataforma. No usar Next.js ni Supabase.
- Un solo servidor de **Node.js con Express** entrega la API en `/api` y la interfaz ya compilada.
- La interfaz se hace en **React con Vite y Tailwind**, en TypeScript. No usar Bootstrap.
- Todo corre dentro de Think4ever, con una URL pública que abre sin sesión.
- Las pantallas en vivo consultan al servidor cada 3 segundos.
- Los dibujos nuevos se generan con una cola de trabajos guardada en la base de datos.
- Con `DEMO_MODE` activo, todo funciona con respuestas grabadas y la pantalla lo dice.

Si alguna de estas piezas no es compatible con Think4ever, dilo antes de generar el concepto.

## 13. Prioridades

- **Alta (obligatoria):** apartar, avanzar un paso y verlo en vivo; crear el proceso con IA; biblioteca de dibujos; MCP de Tavily; 3D de la pieza; inicio.
- **Media:** realidad aumentada, fotos del día, fila, reconfirmación y un segundo oficio.
- **Baja:** notificaciones del navegador y audio del maestro en cada paso.

## 14. Criterios de aceptación

1. Alguien aparta desde otro equipo y su pieza aparece en el lote en menos de 5 segundos.
2. El maestro confirma un paso y "Mi pieza" cambia en el otro equipo en menos de 5 segundos.
3. Sin avisos del taller, la pieza no avanza.
4. Con 6 apartadas el lote se paga; con 5, no.
5. Con un solo lugar libre, dos personas a la vez no se lo quedan las dos.
6. Un relato nuevo produce su propio proceso.
7. Una frase que no está en el relato no genera un paso.
8. Si falta un dibujo, la escena se ve completa con su sustituto. Al aprobar el nuevo, lo reemplaza.
9. Una fuente que menciona un paso que el maestro no dijo produce una pregunta, no un paso.
10. Con la IA o el MCP apagados, el flujo se completa a mano.
11. El costo y lo que le queda al maestro no aparecen en la respuesta que recibe el cliente.
12. El enlace abre en ventana privada y permite recorrer los dos lados.

## 15. Indicadores

- Minutos del relato al proceso aprobado, contra hacer una página equivalente a mano.
- Porcentaje de dibujos reutilizados entre la primera y la segunda pieza.
- Piezas con dueño antes de empezar el lote, marcado como prueba con datos de ejemplo.

## 16. Fuera del alcance

Pagos, anticipos, comisiones, envíos, WhatsApp, marketplace, redes sociales, panel de administración, mapa, sello digital, blockchain, modelos 3D generados con IA y aplicación nativa.
