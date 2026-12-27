# worklog/WL-1798374653-cris-terminal-8-ART-099-hack.X0GTLN.md · ART-099

## Live summary
- Done: Claim created; implementation pending
- Decision: Own branch and worktree
- Why: Parallel work without touching the main checkout
- Failing: No validation run yet
- Commands: `npm run build && npx tsx --test web/src/features/pieza/*.test.ts && bash .uak/bin/design-lint`
- Next: Write its tests, see them fail (uak red ART-099), then implement until this passes: `npm run build && npx tsx --test web/src/features/pieza/*.test.ts && bash .uak/bin/design-lint`

## History
- 1798374653 | CLAIMED | cris-terminal-8 | claim; next: Write its tests, see them fail (uak red ART-099), then implement until this passes: `npm run build && npx tsx --test web/src/features/pieza/*.test.ts && bash .uak/bin/design-lint`; lessons shown #18,#15 | Harness: unknown | Model: unknown
