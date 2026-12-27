# STATE

Phase: execution
Updated: 1798352012
AVAILABLE: (18; last 12) ... ART-034 ART-037 ART-042 ART-044 ART-045 ART-046 ART-047 ART-067 ART-068 ART-069 ART-070 ART-071 
CLAIMED: ART-005 ART-035 ART-036 ART-043 
BLOCKED: -
REVIEW: ART-026 ART-032 ART-033 ART-039 
INTEGRATED: (38; last 12) ... ART-048 ART-049 ART-050 ART-051 ART-052 ART-060 ART-061 ART-062 ART-063 ART-064 ART-065 ART-066 
CANCELLED: -

Claims (first 24; status --task ID shows detail):
ART-005 | CLAIMED | joahan-4 | until 1798351863 (EXPIRED: release --expired --read-summary TOKEN)
ART-026 | REVIEW | mauro-4 | until 1798365832
ART-032 | REVIEW | mauro-1 | until 1798366215
ART-033 | REVIEW | mauro-3 | until 1798366321
ART-035 | CLAIMED | mauro-2 | until 1798352727
ART-036 | CLAIMED | cristopher-17 | until 1798354599
ART-039 | REVIEW | mauro-5 | until 1798366346
ART-043 | CLAIMED | cristopher-16 | until 1798354587

Blockers: BLOCKED tasks; use status --task ID --summary.
Current decisions (last 5):
- 1798351104 | extend ART-033 | mauro-3 | +server/src/ia/proveedor.ts | Why: el uso nuevo generar-preguntas necesita una línea en crearIa y sin ella no compila
- 1798351326 | extend ART-035 | mauro-2 | +server/src/db/consultas-lotes.ts | Why: registrarEvento crea los avisos en la misma transacción que guarda el último paso
- 1798351883 | deadline lease/ART-005/1798351863 | REQUIRES_RECOVERY | Claim kept; read the summary and use release --expired --read-summary. No work is deleted.
- 1798351883 | deadline abandoned/ART-005.lease/1798351863 | ABANDONED | ART-005 abandoned: lease expired 0 min ago; Claim kept, nothing released.
- 1798352012 | ART-072 | follow-up of ART-029 by cristopher-18: Los dibujos que faltan se mandan a dibujar solos y quedan como borrador | Why: same Paths, no scope change

Global next step: available P0; else review PRs, tests, demo, rehearsal.
Why: bounded snapshot to resume without rereading history.
