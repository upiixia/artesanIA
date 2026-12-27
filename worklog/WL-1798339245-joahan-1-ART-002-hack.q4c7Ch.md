# worklog/WL-1798339245-joahan-1-ART-002-hack.q4c7Ch.md · ART-002

## Live summary
- Done: npx tsx --test shared/contratos/*.test.ts shared/reglas/*.test.ts exit 0 (5 pass); npm run build exit 0; codigo de IDEA.md 6.1 y 6.2 copiado por script, sin cambios · red at 00d03b5:     Expected values to be strictly equal:
- Decision: Own branch and worktree
- Why: Parallel work without touching the main checkout
- Failing: No validation run yet
- Commands: `npx tsx --test shared/contratos/*.test.ts shared/reglas/*.test.ts`
- Next: Humano: Smoke red or product unverified: PRODUCT_UNVERIFIED: missing .uak/bin/smoke-project; exit 2. main has no .uak/bin/smoke-project, so the gate cannot check the product. Way out: in a checkout of main run `bash .uak/bin/uak init-smoke --command "bash .uak/bin/lib/smoke-init.sh boot --path / -- 'npm run dev -- --host 127.0.0.1 --port \$PORT --strictPort'"`, then a human commits .uak/bin/smoke-project and .uak/bin/.smoke-project.provenance to main and pushes them; uak merge ART-002 then runs it (log: .git/worktrees/art-002/uak-out/gate-ART-002-smoke-1798339450.log)

## History
- 1798339245 | CLAIMED | joahan-1 | claim; next: copiar 6.1 y 6.2 con sus pruebas | Harness: claude-code | Model: claude-fable-5-2
- 1798339334 | REVIEW | joahan-1 | done; PR https://github.com/upiixia/artesanIA/pull/2; evidence: npx tsx --test shared/contratos/*.test.ts shared/reglas/*.test.ts exit 0 (5 pass); npm run build exit 0; codigo de IDEA.md 6.1 y 6.2 copiado por script, sin cambios · red at 00d03b5:     Expected values to be strictly equal:; reviewer: - | Harness: claude-code | Model: claude-fable-5-2
- 1798339386 | REVIEW | cristopher-1 | review; approve; SHA 3864c9a0deb90765876ca87a108c47b6813aa1d7; reviewer cristopher-1 (checks green) | Harness: claude-code | Model: unknown
- 1798339450 | REVIEW | joahan-1 | merge rechazado; Smoke red or product unverified: PRODUCT_UNVERIFIED: missing .uak/bin/smoke-project; exit 2. main has no .uak/bin/smoke-project, so the gate cannot check the product. Way out: in a checkout of main run `bash .uak/bin/uak init-smoke --command "bash .uak/bin/lib/smoke-init.sh boot --path / -- 'npm run dev -- --host 127.0.0.1 --port \$PORT --strictPort'"`, then a human commits .uak/bin/smoke-project and .uak/bin/.smoke-project.provenance to main and pushes them; uak merge ART-002 then runs it (log: .git/worktrees/art-002/uak-out/gate-ART-002-smoke-1798339450.log) | Harness: claude-code | Model: claude-fable-5-2
