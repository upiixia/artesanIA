# Órdenes de Joahan · 26 de diciembre de 2026

Todo agente lee este archivo antes de tomar una tarea. Texto tal como lo dio Joahan (líder técnico).
Las partes 4 y 5 no venían en el mensaje recibido: faltan aquí hasta que Joahan las dé. La parte 2 está en `docs/DISENO-BRIEF.md`.

Regla general: trabaja sin preguntar lo que ya esté aquí, en `IDEA.md` o en `.uak/PROJECT.md`. Detente solo en los puntos marcados ALTO.

## Parte 1. Plan

Haz el backlog. Lee completos IDEA.md y .uak/PROJECT.md.

Olas:
- Ola 1: contratos y tablas (§6), datos de ejemplo con el estado inicial exacto (§3), design lock, API de apartar y avanzar un paso, reproductor y biblioteca base (§5.3 y §5.5). Termina publicada en Think4ever con esto funcionando: apartar, avanzar un paso y verlo cambiar en otro celular.
- Ola 2: P2 La pieza con 3D, P3 Mi pieza, P4 El lote, P5 Mi taller, relato a pasos y escenas (§5.2), dibujar y reutilizar componentes (§5.4), MCP de Tavily (§5.7).
- Ola 3: terminar y entregar, landing, prueba de criterios en la URL pública, video y ficha.

Cada tarea lleva: secciones de IDEA.md, criterios A1 a A22 que deja pasando, criterio de rúbrica (C1 a C6), Paths que no se encimen, dependencias reales, Tests con nombre y Verify exacto. Las de interfaz llevan receta y elemento principal, sin escribir el estilo.

Reglas del plan:
- Usa tal cual el código de §6.1 y §6.2, con sus ejemplos como pruebas.
- La IA y Tavily entran por interfaz con su Fake, para avanzar sin llaves.
- Si la página mínima (Express, React con Vite, MySQL y micrófono, corriendo en la URL pública de Think4ever) todavía no existe, es la primera tarea y bloquea a las demás.
- Publicar y probar en el celular es tarea mía: Joahan.

Aprobación: corre uak graph y uak lint. Doy el plan por aprobado si se cumple TODO esto: LINT_OK, 14 tareas o menos, ningún P0 sin tarea, ningún criterio A de P0 sin cubrir, y al menos dos tareas de la ola 1 que puedan ir en paralelo. Entonces pon Backlog-Approved: yes, haz commit, súbelo a main y enséñame la tabla sin detenerte. Si algo no se cumple y no lo puedes corregir, ALTO y dime qué es.

Después dame los comandos exactos que debo correr yo en la terminal para registrar revisores y levantar a los demás agentes. No los corras en mi nombre.

## Parte 3. Construir

- Con el plan aprobado, toma la primera tarea disponible y sigue el ciclo del kit: pruebas primero, implementar, Verify, revisión de otro agente e integrar. Al terminar una, toma la siguiente.
- Primero lo que hace funcionar el recorrido completo. El pulido va después.
- Si te atoras 20 minutos, usa la salida más simple que sea reversible, regístrala con uak decision y sigue.
- Cada vez que se integre algo del recorrido principal: si puedes por MCP, trae main a Think4ever, corre la app y pruébala en la URL pública. Si no puedes, dime qué botones toco. Reporta qué funciona, qué falla y el commit.
- Si a las 11:30 p. m. no se puede apartar una pieza y verla avanzar en otro celular, ALTO: dime qué falta y qué recortarías según §9.
- Las llaves las pongo yo en .env y en Think4ever. Mientras no estén, usa los Fakes y la etiqueta "Respuesta grabada".
