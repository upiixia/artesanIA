// Los dos permisos de la maestra, uno por columna. Nacen en 0: sin su sí, nada se publica ni se comparte.
export const nombre = "004-permisos";

export const sentencias: string[] = [
  // Lo que ya era público conserva su permiso: la columna se agrega en 1 y enseguida su valor normal pasa a 0.
  // Como en 002, antes se pregunta si ya está, para que se pueda repetir.
  `SET @agregar_permisos = IF(
     (SELECT COUNT(*) FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'procesos' AND COLUMN_NAME = 'permiso_publicar') = 0,
     'ALTER TABLE procesos ADD COLUMN permiso_publicar TINYINT(1) NOT NULL DEFAULT 1, ADD COLUMN permiso_biblioteca TINYINT(1) NOT NULL DEFAULT 0',
     'DO 0')`,
  "PREPARE agregar_permisos FROM @agregar_permisos",
  "EXECUTE agregar_permisos",
  "DEALLOCATE PREPARE agregar_permisos",
  "ALTER TABLE procesos ALTER COLUMN permiso_publicar SET DEFAULT 0",
  // Un borrador nunca fue público.
  "UPDATE procesos SET permiso_publicar = 0 WHERE estado <> 'aprobado'",
];
