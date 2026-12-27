# TASKS · stateless backlog

State lives on the `claims` branch (`uak status`). IDs are `ART-NNN`.

**El backlog de ArtesanIA vive completo en `claims` (`Plan-Channel: claims`):** 46 tareas, ART-001 a ART-046, publicadas con `uak plan`. Este archivo no repite ninguna: una tarea escrita aquí y también en `claims` cuenta doble y `uak plan --amend` la rechaza.

- Ver las tareas: `bash .uak/bin/uak status` · una sola: `bash .uak/bin/uak status --task ART-NNN` · el grafo: `bash .uak/bin/uak graph`
- Antes de tomar una: `docs/ORDENES.md`, `docs/DISENO-BRIEF.md` y las secciones de `IDEA.md` que cita la tarea.
- Pruebas: `npx tsx --test <archivos>` (Node 20, sin red). Las que usan MySQL real llevan `.int.` en el nombre y leen `DATABASE_URL`.
- Rutas del servidor: `server/src/app.ts` monta sola cada archivo de `server/src/rutas/` (export por defecto `(deps) => Router`). Pantallas: `web/src/App.tsx` descubre cada `web/src/features/<f>/ruta.tsx`. Nadie edita esos dos archivos para agregar lo suyo.
- Si falta tiempo se recorta en el orden de `IDEA.md` §9: P2, segundo oficio, realidad aumentada, fila, fotos del día y revisión con visión.
