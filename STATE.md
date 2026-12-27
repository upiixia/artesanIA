# STATE

Phase: execution
Updated: 1798358643
AVAILABLE: ART-034 ART-047 ART-085 
CLAIMED: ART-030 ART-037 ART-044 ART-045 ART-069 ART-083 
BLOCKED: -
REVIEW: ART-010 ART-070 ART-073 ART-081 ART-082 ART-084 
INTEGRATED: (63; last 12) ... ART-066 ART-067 ART-068 ART-071 ART-072 ART-074 ART-075 ART-076 ART-077 ART-078 ART-079 ART-080 
CANCELLED: -

Claims (first 24; status --task ID shows detail):
ART-010 | REVIEW | joahan-5 | until 1798371796
ART-030 | CLAIMED | mauro-1 | until 1798360384
ART-037 | CLAIMED | cristopher-30 | until 1798359855
ART-044 | CLAIMED | mauro-3 | until 1798360749
ART-045 | CLAIMED | omar-5 | until 1798361197
ART-069 | CLAIMED | mauro-4 | until 1798360431
ART-070 | REVIEW | mauro-5 | until 1798372318
ART-073 | REVIEW | cris-terminal-1 | until 1798371773
ART-081 | REVIEW | joahan-4 | until 1798371931
ART-082 | REVIEW | joahan-3 | until 1798371787
ART-083 | CLAIMED | cristopher-32 | until 1798359859
ART-084 | REVIEW | joahan-7 | until 1798372469

Blockers: BLOCKED tasks; use status --task ID --summary.
Current decisions (last 5):
- 1798357271 | ART-084 | follow-up of ART-009 by joahan-7: El lote abre el lote de la demostracion desde la barra y dice en que paso va | Why: same Paths, no scope change
- 1798357373 | ART-073 | La pieza queda en ART-083 | Why: follow-up registrado
- 1798357434 | ART-085 | follow-up of ART-005 by mauro-2: La barra de vistas cabe completa en el celular | Why: same Paths, no scope change
- 1798358609 | extend ART-045 | omar-5 | +server/src/db/migraciones/indice.ts | Why: la tabla de los audios necesita su migracion
- 1798358643 | extend ART-045 | omar-5 | +web/src/lib/voz/Grabadora.tsx | Why: exportar el microfono del navegador para reutilizarlo sin copiarlo

Global next step: available P0; else review PRs, tests, demo, rehearsal.
Why: bounded snapshot to resume without rereading history.
