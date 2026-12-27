# worklog/WL-1798377404-cris-terminal-12-ART-087-hack.yagcsR.md · ART-087

## Live summary
- Done: Claim created; implementation pending
- Decision: Own branch and worktree
- Why: Parallel work without touching the main checkout
- Failing: No validation run yet
- Commands: `test -s web/DESIGN.md && ls web/public/design-lock/screens/*-1280.png && bash .uak/bin/uak lint`
- Next: Write its tests, see them fail (uak red ART-087), then implement until this passes: `test -s web/DESIGN.md && ls web/public/design-lock/screens/*-1280.png && bash .uak/bin/uak lint`

## History
- 1798377404 | CLAIMED | cris-terminal-12 | claim; next: Write its tests, see them fail (uak red ART-087), then implement until this passes: `test -s web/DESIGN.md && ls web/public/design-lock/screens/*-1280.png && bash .uak/bin/uak lint`; lessons shown #22 | Harness: unknown | Model: unknown
