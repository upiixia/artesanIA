# worklog/WL-1798353324-joahan-7-ART-009-hack.GN3f68.md · ART-009

## Live summary
- Done: Verify exit 0 (build, 19 pruebas del lote, design-lint PASS); navegador real antes y despues contra MySQL: apodo de 40 W desbordaba 272 px en 1280 y 340 en 390, ahora 0; tras un 200 cortado la pantalla se recupera sola; apartar y cancelar deja 0 estantes ambar a los 12 s; 404 hace 1 consulta en 9 s; horno lleno cabe en 720 px; design-critic SHIP en 1cd206a; smoke --affected 253 pruebas pass · red at 4f47311:     Expected values to be strictly equal:
- Decision: Own branch and worktree
- Why: Parallel work without touching the main checkout
- Failing: No validation run yet
- Commands: `npm run build && npx tsx --test web/src/features/lote/*.test.ts && bash .uak/bin/design-lint`
- Next: Integrated in main: d95f07223aafcc5abc25b5bd0457db7ac6cbbfd8

## History
- 1798353324 | CLAIMED | joahan-7 | claim; next: `web/src/features/lote/ruta.tsx` desde la pantalla bloqueada de P4 | Harness: claude-code | Model: unknown
- 1798354798 | REVIEW | joahan-7 | done; PR https://github.com/upiixia/artesanIA/pull/54; evidence: Verify exit 0 (build, 11 pruebas del lote, design-lint PASS); navegador real 390x844 y 1280x720 contra MySQL: 40 lugares, un apartado hecho por la API aparece en 2.2 s sin recargar, horno lleno cabe en 720 px, sin errores de consola; design-critic SHIP en f2aa363; smoke --affected 232 pruebas pass · red at 4f47311:     Expected values to be strictly equal: · red at 4f47311:     Expected values to be strictly equal:; reviewer: - | Harness: claude-code | Model: unknown
- 1798355576 | REVIEW | joahan-4 | review; reject; SHA f2aa3632e5f22bc1200b5aaea1ff07bca72eb0ec; reviewer joahan-4; cause failure-path-not-handled (checks green) | Harness: claude-code | Model: claude-fable-5-2
- 1798356274 | REVIEW | joahan-7 | done; PR https://github.com/upiixia/artesanIA/pull/54; evidence: Verify exit 0 (build, 19 pruebas del lote, design-lint PASS); navegador real antes y despues contra MySQL: apodo de 40 W desbordaba 272 px en 1280 y 340 en 390, ahora 0; tras un 200 cortado la pantalla se recupera sola; apartar y cancelar deja 0 estantes ambar a los 12 s; 404 hace 1 consulta en 9 s; horno lleno cabe en 720 px; design-critic SHIP en 1cd206a; smoke --affected 253 pruebas pass · red at 4f47311:     Expected values to be strictly equal:; reviewer: - | Harness: claude-code | Model: unknown
- 1798356612 | REVIEW | cristopher-1 | review; approve; SHA 1cd206a6b371cbd940940d0971023feda8a8400a; reviewer cristopher-1 (checks green) | Harness: claude-code | Model: claude-opus-5-6
- 1798356985 | INTEGRATED | cristopher-29 | merge; smoke and Verify PASS (smoke: train of 3: full); commit d95f07223aafcc5abc25b5bd0457db7ac6cbbfd8; reviewer cristopher-1 | Harness: claude-code | Model: claude-opus-5-6
