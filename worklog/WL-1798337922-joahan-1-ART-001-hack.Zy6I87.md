# worklog/WL-1798337922-joahan-1-ART-001-hack.Zy6I87.md · ART-001

## Live summary
- Done: npm run build && npx tsx --test server/src/app.test.ts exit 0 (5 pass). npm start contra MySQL 8 real: GET/POST registros OK; Chromium 390x844 guardar + microfono concedido; puerto ocupado: exit 1 sin linea de exito; rutas/zz.int.ts no se compila ni se monta · red at 297d31e:     Expected values to be strictly equal:
- Decision: Own branch and worktree
- Why: Parallel work without touching the main checkout
- Failing: No validation run yet
- Commands: `npm run build && npx tsx --test server/src/app.test.ts`
- Next: Integrated in main: 00d03b50332d3a74d2a50dc1328e484980b4805d (recorded by joahan)

## History
- 1798337922 | CLAIMED | joahan-1 | claim; next: traer b0-pagina-minima y enviar a revisión | Harness: unknown | Model: unknown
- 1798338047 | REVIEW | joahan-1 | done; PR https://github.com/upiixia/artesanIA/pull/1; evidence: npm run build && npx tsx --test server/src/app.test.ts exit 0 (3 pass). Local: POST y GET /api/registros contra MySQL 8 real; Chromium 390x844: guardar registro y permiso de microfono concedido, sin errores de consola. npm install --omit=dev + build OK. Falta la prueba en la URL publica (persona). · red at 297d31e:     Expected values to be strictly equal:; reviewer: - | Harness: claude-code | Model: claude-fable-5-2
- 1798338336 | REVIEW | joahan-2 | review; reject; SHA f6132536599d52b8d8297a5ae390362e8f1eb3d5; reviewer joahan-2; cause failure-path-not-handled (checks green) | Harness: claude-code | Model: claude-sonnet-5-6
- 1798338477 | REVIEW | joahan-1 | done; PR https://github.com/upiixia/artesanIA/pull/1; evidence: npm run build && npx tsx --test server/src/app.test.ts exit 0 (5 pass). npm start contra MySQL 8 real: GET/POST registros OK; Chromium 390x844 guardar + microfono concedido; puerto ocupado: exit 1 sin linea de exito; rutas/zz.int.ts no se compila ni se monta · red at 297d31e:     Expected values to be strictly equal:; reviewer: - | Harness: claude-code | Model: claude-fable-5-2
- 1798338701 | REVIEW | joahan-2 | review; approve; SHA 0ff930dd2e2298aed5c451c26960869cee332b04; reviewer joahan-2 (checks green) | Harness: claude-code | Model: claude-sonnet-5-6
- 1798338775 | REVIEW | joahan-1 | merge rechazado; Shared resource/CI needs a human: package-lock.json | Harness: claude-code | Model: claude-fable-5-2
- 1798339230 | INTEGRATED | joahan | integrate; recorded by joahan; PR https://github.com/upiixia/artesanIA/pull/1; merged 00d03b50332d3a74d2a50dc1328e484980b4805d; proof ancestry | Harness: claude-code | Model: claude-sonnet-5-6
