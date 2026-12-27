# STATE

Phase: execution
Updated: 1798347996
AVAILABLE: (21; last 12) ... ART-034 ART-035 ART-036 ART-037 ART-039 ART-042 ART-043 ART-044 ART-045 ART-046 ART-047 ART-060 
CLAIMED: ART-005 ART-061 ART-062 ART-063 
BLOCKED: -
REVIEW: ART-013 ART-029 ART-051 
INTEGRATED: (28; last 12) ... ART-023 ART-024 ART-027 ART-028 ART-031 ART-038 ART-040 ART-041 ART-048 ART-049 ART-050 ART-052 
CANCELLED: -

Claims (first 24; status --task ID shows detail):
ART-005 | CLAIMED | joahan-4 | until 1798347709 (EXPIRED: release --expired --read-summary TOKEN)
ART-013 | REVIEW | joahan-3 | until 1798360669
ART-029 | REVIEW | joahan-6 | until 1798360110
ART-051 | REVIEW | joahan-1 | until 1798360580
ART-061 | CLAIMED | cristopher-10 | until 1798348919
ART-062 | CLAIMED | cristopher-11 | until 1798348930
ART-063 | CLAIMED | cristopher-12 | until 1798348941

Blockers: BLOCKED tasks; use status --task ID --summary.
Current decisions (last 5):
- 1798346205 | ART-061 | follow-up of ART-019 by cristopher-10: La prueba de la demo no se cuelga si el servidor muere | Why: same Paths, no scope change
- 1798346207 | ART-062 | follow-up of ART-012 by cristopher-11: Las etiquetas del encargo se normalizan antes de comparar y guardar | Why: same Paths, no scope change
- 1798346210 | ART-063 | follow-up of ART-017 by cristopher-12: La pieza publica no delata el paso reservado, reiniciar dos veces no deja copias sueltas y sus consultas se prueban 
- 1798347996 | deadline lease/ART-005/1798347709 | REQUIRES_RECOVERY | Claim kept; read the summary and use release --expired --read-summary. No work is deleted.
- 1798347996 | deadline abandoned/ART-005.lease/1798347709 | ABANDONED | ART-005 abandoned: lease expired 4 min ago; Claim kept, nothing released.

Global next step: available P0; else review PRs, tests, demo, rehearsal.
Why: bounded snapshot to resume without rereading history.
