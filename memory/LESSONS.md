# Lessons (uak learn)

Append-only. Format: - N | epoch | agent | task | paths | text. `uak recall` and `uak next` show the ones for your paths.

- 1 | 1798338336 | joahan-2 | ART-001 | package.json,package-lock.json,.env.example,server/tsconfig.json,server/src/index.ts,server/src/app.ts,server/src/app.test.ts,server/src/db/conexion.ts,web/index.html,web/vite.config.ts,web/tsconfig.json,web/src/main.tsx,web/src/minima/ | server: index.ts carga todo .js de rutas/ y tsc solo excluye *.test.ts; un helper o *.int.ts ahi tumba npm start; rootDir=src impide importar shared/
- 2 | 1798339702 | cristopher-1 | ART-013 | server/src/mcp/ | server/src/mcp: z.url() acepta javascript: y data:; en enlaces de terceros limita el protocolo a http/https
- 3 | 1798340859 | cristopher-5 | ART-038 | server/src/seguridad/ | req.baseUrl conserva mayusculas y parametros tal como llegan · server/src/seguridad/limitar.ts · no usarlo crudo como clave de limite; probar con Router bajo /api
- 4 | 1798341945 | cristopher-1 | ART-027 | web/src/lib/visor3d/,web/public/modelos/,scripts/ajustar-glb.ts | Visor3D: un prop que arranca una animacion debe funcionar tambien cuando cambia despues de montar; probar el cambio en navegador
