# STATE

Phase: execution
Updated: 1798345814
AVAILABLE: (20; last 12) ... ART-033 ART-034 ART-035 ART-036 ART-037 ART-039 ART-042 ART-043 ART-044 ART-045 ART-046 ART-047 
CLAIMED: ART-005 ART-052 
BLOCKED: -
REVIEW: ART-013 ART-019 ART-029 ART-041 ART-051 
INTEGRATED: (25; last 12) ... ART-021 ART-022 ART-023 ART-024 ART-027 ART-028 ART-031 ART-038 ART-040 ART-048 ART-049 ART-050 
CANCELLED: -

Claims (first 24; status --task ID shows detail):
ART-005 | CLAIMED | joahan-4 | until 1798347709
ART-013 | REVIEW | joahan-3 | until 1798358202
ART-019 | REVIEW | cristopher-9 | until 1798360120
ART-029 | REVIEW | joahan-6 | until 1798360110
ART-041 | REVIEW | mauro-3 | until 1798359999
ART-051 | REVIEW | joahan-1 | until 1798359591
ART-052 | CLAIMED | joahan-5 | until 1798348514

Blockers: BLOCKED tasks; use status --task ID --summary.
Current decisions (last 5):
- 1798343616 | plan --amend | cristopher/cristopher | amended: ART-048 Paths: server/src/ia/interfaces.ts, server/src/ia/fakes.ts, server/src/ia/fakes.test.ts, server/src/ia/modelo
- 1798345014 | ART-050 | follow-up of ART-001 by cristopher-7: La base trabaja en hora UTC y el registro de errores no guarda claves privadas | Why: same Paths, no scope change
- 1798345045 | ART-051 | follow-up of ART-004 by joahan-1: Avisos del taller: fecha con mínimo, clave antes que cuerpo y paso reservado sin identificador visible | Why: same Paths
- 1798345074 | extend ART-041 | mauro-3 | +scripts/ver-componente.ts | Why: mover componenteAPng a server/src/ia/png.ts y reutilizarlo en el script, sin duplicar el codificador PNG
- 1798345799 | ART-052 | follow-up of ART-011 by joahan-5: El motor grabado devuelve cada escena con el id del paso que se le dio, por orden | Why: same Paths, no scope change

Global next step: available P0; else review PRs, tests, demo, rehearsal.
Why: bounded snapshot to resume without rereading history.
