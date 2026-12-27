# Shared-file owners

One writer per shared file. Others ask the owner with `uak msg ID --kind request`. Patterns are relative, with no spaces; directories end in `/`.
An owner is not a prerequisite for everyone: consumers work on published contracts and mocks. To transfer ownership, open a PR to main.

| Pattern | Owner task |
|---|---|
| package.json | ART-001 |
| package-lock.json | ART-001 |
| server/src/index.ts | ART-001 |
| server/src/app.ts | ART-001 |
| shared/contratos/ | ART-002 |
| shared/reglas/ | ART-002 |
| web/src/App.tsx | ART-005 |
| web/DESIGN.md | ART-005 |
| web/src/lib/ui/ | ART-005 |
