# worklog/WL-1798354841-cris-terminal-2-ART-077-hack.82SxBG.md · ART-077

## Live summary
- Done: pantalla en 14f9d28, Verify y smoke verdes, navegador con MySQL temporal, capturas en .uak-shots/ART-077
- Decision: enBarra=false; se abre en /permisos/<id>; retirar siempre confirma
- Why: barra ya llena; publicar:false retira todas las versiones
- Failing: ninguno
- Commands: bash .uak/bin/q 'npm run build && npx tsx --test web/src/features/permisos/*.test.ts* && bash .uak/bin/design-lint'
- Next: design-critic SHIP, abrir PR, uak done

## History
- 1798354841 | CLAIMED | cris-terminal-2 | claim; next: prueba de la vista en `web/src/features/permisos/` | Harness: unknown | Model: unknown
- 1798355217 | CLAIMED | cris-terminal-2 | checkpoint; next: design-critic SHIP, abrir PR, uak done | Harness: claude-code | Model: claude-sonnet-5-6
