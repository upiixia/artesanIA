# worklog/WL-1798354845-cris-terminal-3-ART-068-hack.2lMpav.md · ART-068

## Live summary
- Done: pantalla, pruebas, Verify verde, capturas, push 4e3a21c, PR 61
- Decision: enBarra=false; se llega por /avisos/<clave> o /avisos?pieza=<id>
- Why: la barra ya tiene sus 6 vistas
- Failing: -
- Commands: bash .uak/bin/q 'npm run build && npx tsx --test web/src/features/avisos/*.test.ts* && bash .uak/bin/design-lint'
- Next: design-critic sobre .uak-shots/ART-068/ y luego uak done --pr https://github.com/upiixia/artesanIA/pull/61

## History
- 1798354845 | CLAIMED | cris-terminal-3 | claim; next: prueba de la vista en `web/src/features/avisos/` | Harness: unknown | Model: unknown
- 1798355131 | CLAIMED | cris-terminal-3 | checkpoint; next: design-critic sobre .uak-shots/ART-068/ y luego uak done --pr https://github.com/upiixia/artesanIA/pull/61 | Harness: unknown | Model: unknown
