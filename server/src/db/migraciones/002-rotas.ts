// Cuántas piezas van rotas en todo el lote. MySQL no tiene ADD COLUMN IF NOT EXISTS y no deshace un ALTER: se
// pregunta antes si la columna ya está, para que una migración cortada a la mitad se termine al volver a correrla.
export const nombre = "002-rotas";

export const sentencias: string[] = [
  `SET @agregar_rotas = IF(
     (SELECT COUNT(*) FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lotes' AND COLUMN_NAME = 'rotas') = 0,
     'ALTER TABLE lotes ADD COLUMN rotas SMALLINT UNSIGNED NOT NULL DEFAULT 0 AFTER guardados_rotura',
     'DO 0')`,
  "PREPARE agregar_rotas FROM @agregar_rotas",
  "EXECUTE agregar_rotas",
  "DEALLOCATE PREPARE agregar_rotas",
];
