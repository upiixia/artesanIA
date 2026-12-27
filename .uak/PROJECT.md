# PROJECT · Hack4thon México, Raíces Digitales (sprint mode)

> Datos del evento tomados del reglamento, la rúbrica y las láminas del 26 de diciembre de 2026. `PENDIENTE` = lo contesta una persona; un agente no lo inventa.
> uak lee los campos planos del último bloque desde el `main` remoto.

## Event
| Field | Value |
|---|---|
| Event / challenge | Hack4thon México (Think4ever), reto único "Raíces Digitales". Sitio de la plataforma: https://think4ever.com/ · URL oficial del evento: PENDIENTE |
| Start | 2026-12-26 09:00 America/Mexico_City |
| Official deadline | 2026-12-27 09:00 America/Mexico_City · platforms: formulario de la organización (enlace PENDIENTE, revisar portal del participante), app publicada en Think4ever, repo de GitHub `artesania` |
| Freeze | 2026-12-27 05:24 (`uak clock`). Regla del equipo: desde las 03:30 no se empiezan funciones nuevas |
| Clean rehearsal / plan B | 2026-12-27 06:00 a 07:30 |
| Internal submission | 2026-12-27 08:00 |
| Humans | Equipo upiixIA (4): Joahan Samuel Morales Piña: líder técnico · Morales Saucedo Mauro David: rol PENDIENTE · Molina Fernandez Cristopher Ian: rol PENDIENTE · Martinez Gonzales Omar Zoe: rol PENDIENTE · submission owner: PENDIENTE (el representante registrado; empieza a la 01:00) |
| Agents | 5 por persona, 20 en total: `joahan-1` a `joahan-5` · `mauro-1` a `mauro-5` · `cristopher-1` a `cristopher-5` · `omar-1` a `omar-5` |
| Machines | PENDIENTE |

## Team rules
1. La idea y el alcance están en `IDEA.md`. El plano de Think4ever es `docs/IDEA-Think4ever.md`; sus reglas R1 a R19 y pantallas P1 a P6 se citan con ese número. Si se contradicen, manda `IDEA.md` y se avisa a un humano.
2. Stack: Node.js + Express + MySQL, interfaz en React con Vite y Tailwind. Sin Next.js, Supabase ni Bootstrap.
3. La app corre dentro de Think4ever. `main` llega allá solo cuando una persona da **Update**; un merge no significa que esté publicado.
4. El agente de Think4ever no edita el código mientras trabajan los nuestros.
5. Ninguna función empieza antes de que la página mínima lea y escriba en MySQL desde la URL pública.
6. Datos inventados con la etiqueta "Ejemplo ficticio". Nada de datos personales reales.
7. Todo agente lee `docs/ORDENES.md` y `docs/DISENO-BRIEF.md` antes de tomar una tarea.
8. Manda `IDEA.md`. El concepto de Think4ever es solo referencia de pantallas, flujos, reglas y datos.
9. Las pantallas de UI Designs de Think4ever quedan descartadas: no se leen ni se copian. La dirección visual sale de nuestro design lock y vive en `web/DESIGN.md`.
10. El código se escribe en este repo y llega a Think4ever desde `main`. No se usa nada que gaste créditos de Think4ever sin permiso de Joahan.
11. Nunca se escriben llaves ni tokens en código, commits, mensajes o chat.
12. Ningún número, fuente o resultado se inventa. Lo que no se midió dice "no medido".

## Official rubric (weights sum to 100)
| ID | Criterion | Weight | Evidence in the demo |
|---|---|---:|---|
| C1 | Solución y funcionalidad | 25 | Apartar, avanzar un paso y verlo cambiar en otro equipo, sin pasos simulados |
| C2 | Problema y usuario | 20 | Cerámica en Dolores Hidalgo, Guanajuato; relato de la maestra y datos con fuente |
| C3 | Experiencia de usuario | 15 | Voz y botones, celular primero, contraste AA, teclado y movimiento reducido |
| C4 | Uso responsable de IA | 15 | Frase de respaldo por paso, preguntas con fuente y aprobación humana |
| C5 | Innovación e impacto | 15 | Proceso en vivo, biblioteca que se reutiliza e indicador medido |
| C6 | Uso de Think4ever | 10 | App en la plataforma, Living Blueprint al día y 2 capturas del MCP (sin ellas, máximo 5) |

Escala: Excelente 100 %, Bueno 80 %, Básico 40 %, Insuficiente 0 %. Desempate: C1, luego C2, luego C4.

## Event rules
| Topic | Confirmed rule | Source |
|---|---|---|
| AI use / prior code | Se permiten otras IA, librerías y plantillas con licencia compatible, declarando cuáles y para qué. Se permiten ideas y bocetos previos, no una aplicación ya terminada: el producto se construye en las 24 horas | Reglamento y láminas |
| Data and licenses | Solo datos ficticios, sintéticos, públicos verificables o autorizados. Prohibido inventar autorías, orígenes o tradiciones. Los datos simulados se marcan | Reglamento |
| Pitch and video limits | Video de hasta 2 minutos, opcional según el reglamento. Lo tratamos como obligatorio. No hay pitch en vivo confirmado | Reglamento y láminas |
| Repository requirements and disqualification rules | Equipo de 2 a 4. Una entrega por equipo, hecha por el representante; si hay varias, cuenta la última completa. Fuera de plazo no se evalúa. La app debe existir y funcionar dentro de Think4ever: no vale una externa ni una redirección. Oficio y localidad de México con indicador verificable. La app sigue accesible durante la evaluación | Reglamento |
| Sponsor requirements, if required by the official rules | (1) Conectar el agente de código al proyecto con el MCP de Think4ever y entregar 2 capturas en PNG, JPG o WebP. (2) Al menos un MCP externo que aporte al flujo, explicando qué datos u operaciones da. El reglamento lo pide para ser elegibles; una lámina decía "por confirmar", así que es obligatorio para nosotros. Usamos Tavily: confirmar que cuente | Reglamento, rúbrica y láminas |

**Entregables:** enlace funcional en Think4ever · ficha breve (nombre, oficio, localidad, problema, personas usuarias, solución, aporte de IA, integración MCP, indicador y fuentes) · 2 capturas del MCP · video.
**Antes de entregar:** cada integrante acepta la licencia no exclusiva de 5 años para exhibición. Es un acto humano; ningún agente la acepta.

## Plan B
- Video del flujo completo en `docs/plan-b/artesania-demo.mp4` (primera versión en cuanto funcione el esqueleto; final a las 07:00). Se usa si falla la red, el micrófono, la IA o el MCP.
- `DEMO_MODE=1`: respuestas grabadas, con etiqueta en pantalla.

## Executable config
A human sets `yes`. A missing field means `no`.

```text
Mode: sprint
Backlog-Proposed-Epoch: 1798337077
Backlog-Approved: yes
Autonomy: yes
Auto-Merge: yes
Review-Mode: claims
Plan-Channel: claims
Freeze-Epoch: 1798370640
Lease-Seconds: 2700
Review-Lease-Seconds: 14400
Events-Per-Session: 100
Checkpoint-Percent: 60
Merge-Lease-Seconds: 1800
Merge-Wait-Seconds: 180
Merge-Adopt-Seconds: 300
# Names, comma-separated, that merge an approved task for its owner at once (a lead). `-`: nobody.
Mergers: -
Max-Parallel-Subagents: 4
Opus-Subagents-Per-Session: 2
Pace: auto
Subagent-Hard-Cap: 6
Strong-Hard-Cap: 3
Subagents-Per-Session: 40
Subagents-Per-Machine: 8
Subagent-Burst-Per-Minute: 6
Max-Worktree-Agents: 6
Blackbox: off
Live-URL: -
Additive-Paths: -
# Git-ignored files the merge gate's checkout needs, comma-separated (local.properties, web/.env). `-`: none.
Gate-Files: -
Test-First: yes
Merge-Engine-Checks: gates
```
Start-Epoch: 1798297200
Deadline-Epoch: 1798383600
