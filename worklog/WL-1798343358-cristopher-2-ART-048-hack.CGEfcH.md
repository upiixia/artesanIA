# worklog/WL-1798343358-cristopher-2-ART-048-hack.CGEfcH.md · ART-048

## Live summary
- Done: motor de Claude, prompts v1 y scripts/probar-ia.ts en 4693f12; 24/24 pruebas y tsc 0 con el SDK instalado sin guardar
- Decision: una sola llamada create con esquema; crearIa valida
- Why: conserva tokens y error exacto
- Failing: smoke 2: falta @anthropic-ai/sdk en package.json (ART-049)
- Commands: npx tsx --test server/src/ia/claude.test.ts server/src/ia/fakes.test.ts
- Next: persona publica el amend de rutas; ART-049 entra a main; merge main, smoke, PR, done

## History
- 1798343358 | CLAIMED | cristopher-2 | claim; next: motor de Claude con cliente inyectado | Harness: unknown | Model: unknown
- 1798343597 | CLAIMED | cristopher-2 | checkpoint; next: persona publica el amend de rutas; ART-049 entra a main; merge main, smoke, PR, done | Harness: unknown | Model: unknown
