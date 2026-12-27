import * as m001 from "./001-tablas.js";
import * as m002 from "./002-rotas.js";
import * as m004 from "./004-permisos.js";

export type Migracion = { nombre: string; sentencias: string[] };

// La foto del taller junto a su aviso. Va aquí y no en un archivo aparte. Como en 002, se puede repetir:
// un solo ALTER agrega las tres columnas, y antes se pregunta si ya están.
const m003: Migracion = {
  nombre: "003-fotos",
  sentencias: [
    `SET @agregar_fotos = IF(
       (SELECT COUNT(*) FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'eventos_paso' AND COLUMN_NAME = 'foto_datos') = 0,
       'ALTER TABLE eventos_paso ADD COLUMN foto_datos MEDIUMBLOB NULL, ADD COLUMN foto_mime VARCHAR(20) NULL, ADD COLUMN foto_subida_en DATETIME(3) NULL',
       'DO 0')`,
    "PREPARE agregar_fotos FROM @agregar_fotos",
    "EXECUTE agregar_fotos",
    "DEALLOCATE PREPARE agregar_fotos",
  ],
};

// La voz de la maestra en un paso. Solo hay audio si ella dio su permiso, el día de `audio_subido_en`; retirarlo lo
// borra. Como la foto: un solo ALTER, y antes se pregunta si ya está.
const m005: Migracion = {
  nombre: "005-audio-paso",
  sentencias: [
    `SET @agregar_audio = IF(
       (SELECT COUNT(*) FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pasos' AND COLUMN_NAME = 'audio_datos') = 0,
       'ALTER TABLE pasos ADD COLUMN audio_datos MEDIUMBLOB NULL, ADD COLUMN audio_mime VARCHAR(20) NULL, ADD COLUMN audio_subido_en DATETIME(3) NULL',
       'DO 0')`,
    "PREPARE agregar_audio FROM @agregar_audio",
    "EXECUTE agregar_audio",
    "DEALLOCATE PREPARE agregar_audio",
  ],
};

/** En orden. Una migración publicada no se edita: los cambios van en un archivo nuevo, con el número siguiente. */
export const migraciones: Migracion[] = [m001, m002, m003, m004, m005];
