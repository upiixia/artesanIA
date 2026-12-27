# Lessons (uak learn)

Append-only. Format: - N | epoch | agent | task | paths | text. `uak recall` and `uak next` show the ones for your paths.

- 1 | 1798338336 | joahan-2 | ART-001 | package.json,package-lock.json,.env.example,server/tsconfig.json,server/src/index.ts,server/src/app.ts,server/src/app.test.ts,server/src/db/conexion.ts,web/index.html,web/vite.config.ts,web/tsconfig.json,web/src/main.tsx,web/src/minima/ | server: index.ts carga todo .js de rutas/ y tsc solo excluye *.test.ts; un helper o *.int.ts ahi tumba npm start; rootDir=src impide importar shared/
- 2 | 1798339702 | cristopher-1 | ART-013 | server/src/mcp/ | server/src/mcp: z.url() acepta javascript: y data:; en enlaces de terceros limita el protocolo a http/https
- 3 | 1798340859 | cristopher-5 | ART-038 | server/src/seguridad/ | req.baseUrl conserva mayusculas y parametros tal como llegan · server/src/seguridad/limitar.ts · no usarlo crudo como clave de limite; probar con Router bajo /api
- 4 | 1798341945 | cristopher-1 | ART-027 | web/src/lib/visor3d/,web/public/modelos/,scripts/ajustar-glb.ts | Visor3D: un prop que arranca una animacion debe funcionar tambien cuando cambia despues de montar; probar el cambio en navegador
- 5 | 1798343599 | cristopher-2 | ART-048 | server/src/ia/interfaces.ts,server/src/ia/fakes.ts,server/src/ia/fakes.test.ts,server/src/ia/modelos.ts,server/src/ia/proveedor.ts,demo/respuestas/ | server/src/ia/ilustrar.ts · quien lo conecte (ART-028/029) debe dar etiquetas que describan el objeto, no el paso, en minusculas sin acentos y 12 maximo; si no, dos objetos comparten dibujo
- 6 | 1798344799 | cristopher-1 | ART-028 | server/src/trabajos/ | Cola: mysql2 entrega las columnas JSON ya leidas; no volver a hacer JSON.parse y probar entradas que no sean objetos contra MySQL real
- 7 | 1798345181 | cristopher-5 | ART-029 | server/src/proceso/,server/src/ia/prompts/,server/src/rutas/procesos.ts | DELETE e INSERT de pasos en paralelo se interbloquean y leer-modificar-guardar pierde cambios · server/src/proceso/ · probar con MySQL real y peticiones a la vez
- 8 | 1798345333 | cristopher-5 | ART-040 | server/src/fila/ | una pieza rota no puede volver a contar como lugar libre · server/src/fila/ y rutas/apartados.ts · restar las rotas al calcular libres
- 9 | 1798346071 | joahan-2 | ART-013 | server/src/mcp/ | Ciclo de imports ESM oculto por el orden de la prueba · server/src/mcp · probar el módulo de entrada importado primero (o node -e import del dist)
- 10 | 1798346433 | cristopher-5 | ART-029 | server/src/proceso/,server/src/ia/prompts/,server/src/rutas/procesos.ts | CURRENT_TIMESTAMP de MySQL usa la zona de la sesion y el pool lee con timezone Z · fechas comparadas con el reloj de Node en server/src · calcular la edad en SQL o escribir la fecha desde Node
