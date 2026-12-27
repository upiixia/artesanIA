# STATE

Phase: execution
Updated: 1798353016
AVAILABLE: (18; last 12) ... ART-044 ART-045 ART-047 ART-067 ART-068 ART-069 ART-070 ART-071 ART-072 ART-073 ART-076 ART-077 
CLAIMED: ART-005 ART-008 ART-010 ART-025 ART-035 ART-043 ART-046 
BLOCKED: -
REVIEW: ART-033 
INTEGRATED: (44; last 12) ... ART-050 ART-051 ART-052 ART-060 ART-061 ART-062 ART-063 ART-064 ART-065 ART-066 ART-074 ART-075 
CANCELLED: -

Claims (first 24; status --task ID shows detail):
ART-005 | CLAIMED | joahan-4 | until 1798351863 (EXPIRED: release --expired --read-summary TOKEN)
ART-008 | CLAIMED | joahan-1 | until 1798355486
ART-010 | CLAIMED | joahan-5 | until 1798355467
ART-025 | CLAIMED | joahan-3 | until 1798355480
ART-033 | REVIEW | mauro-3 | until 1798367416
ART-035 | CLAIMED | mauro-2 | until 1798355447
ART-043 | CLAIMED | cristopher-16 | until 1798354587
ART-046 | CLAIMED | cristopher-22 | until 1798355634

Blockers: BLOCKED tasks; use status --task ID --summary.
Current decisions (last 5):
- 1798352677 | plan --amend | cristopher/cristopher | amended: ART-046 Paths: server/src/rutas/permisos.ts, server/src/rutas/permisos.test.ts, web/src/features/permisos/ → server
- 1798352682 | plan --amend | cristopher/cristopher | amended: ART-036 | Why: scope or criteria fixed before review
- 1798352852 | extend ART-035 | mauro-2 | +server/src/db/consultas-apartados.ts | Why: quien sube de la fila porque otra persona cancela recibe su aviso
- 1798352975 | extend ART-046 | cristopher-22 | +server/src/db/consultas-espacios.ts | Why: la pieza publica solo ensena procesos con permiso y la demo nace con el suyo
- 1798352978 | extend ART-046 | cristopher-22 | +server/src/db/sembrar.ts | Why: la pieza publica solo ensena procesos con permiso y la demo nace con el suyo

Global next step: available P0; else review PRs, tests, demo, rehearsal.
Why: bounded snapshot to resume without rereading history.
