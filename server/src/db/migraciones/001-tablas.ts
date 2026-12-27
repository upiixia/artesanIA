// Las 15 tablas de IDEA.md §6.3. MySQL 8, InnoDB, utf8mb4.
// Cada sentencia se puede repetir sin daño (CREATE TABLE IF NOT EXISTS): el DDL de MySQL no se deshace
// con ROLLBACK, así que una migración cortada a la mitad se termina al volver a correrla.
const FIN = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci";
const ID = "id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY";
const AHORA = "DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)";

export const nombre = "001-tablas";

export const sentencias: string[] = [
  // Cada visita recibe su copia de la demo. Se borra a las 48 horas, y con ella todo lo suyo (ON DELETE CASCADE).
  `CREATE TABLE IF NOT EXISTS espacios (
     ${ID},
     clave CHAR(32) NOT NULL,
     tipo ENUM('presentacion','visita') NOT NULL DEFAULT 'visita',
     creado_en ${AHORA},
     UNIQUE KEY espacios_clave (clave),
     KEY espacios_tipo_creado (tipo, creado_en)
   ) ${FIN}`,

  // clave_maestro abre "Mi taller".
  `CREATE TABLE IF NOT EXISTS talleres (
     ${ID},
     espacio_id BIGINT UNSIGNED NOT NULL,
     nombre VARCHAR(120) NOT NULL,
     oficio VARCHAR(80) NOT NULL,
     localidad VARCHAR(120) NOT NULL,
     clave_maestro CHAR(32) NOT NULL,
     ficticio TINYINT(1) NOT NULL DEFAULT 1,
     UNIQUE KEY talleres_clave_maestro (clave_maestro),
     CONSTRAINT talleres_espacio FOREIGN KEY (espacio_id) REFERENCES espacios (id) ON DELETE CASCADE
   ) ${FIN}`,

  // libre_por_pieza es privado: nunca sale en una respuesta pública.
  `CREATE TABLE IF NOT EXISTS piezas (
     ${ID},
     taller_id BIGINT UNSIGNED NOT NULL,
     nombre VARCHAR(120) NOT NULL,
     color VARCHAR(40) NOT NULL,
     precio INT UNSIGNED NOT NULL,
     libre_por_pieza INT UNSIGNED NOT NULL,
     altura_cm SMALLINT UNSIGNED NOT NULL,
     existencias INT UNSIGNED NOT NULL DEFAULT 0,
     foto VARCHAR(255) NULL,
     glb VARCHAR(255) NULL,
     etiqueta_modelo VARCHAR(80) NULL,
     estado ENUM('borrador','publicada','retirada') NOT NULL DEFAULT 'publicada',
     CONSTRAINT piezas_taller FOREIGN KEY (taller_id) REFERENCES talleres (id) ON DELETE CASCADE
   ) ${FIN}`,

  // Un proceso aprobado no se edita: se crea otra versión.
  `CREATE TABLE IF NOT EXISTS procesos (
     ${ID},
     pieza_id BIGINT UNSIGNED NOT NULL,
     version INT UNSIGNED NOT NULL DEFAULT 1,
     relato TEXT NOT NULL,
     estado ENUM('generando','borrador','aprobado') NOT NULL DEFAULT 'generando',
     creado_en ${AHORA},
     UNIQUE KEY procesos_pieza_version (pieza_id, version),
     CONSTRAINT procesos_pieza FOREIGN KEY (pieza_id) REFERENCES piezas (id) ON DELETE CASCADE
   ) ${FIN}`,

  `CREATE TABLE IF NOT EXISTS pasos (
     ${ID},
     proceso_id BIGINT UNSIGNED NOT NULL,
     orden SMALLINT UNSIGNED NOT NULL,
     slug VARCHAR(40) NOT NULL,
     titulo VARCHAR(40) NOT NULL,
     cita VARCHAR(280) NOT NULL,
     duracion_dicha VARCHAR(40) NULL,
     reservado TINYINT(1) NOT NULL DEFAULT 0,
     escena JSON NOT NULL,
     UNIQUE KEY pasos_proceso_slug (proceso_id, slug),
     KEY pasos_proceso_orden (proceso_id, orden),
     CONSTRAINT pasos_proceso FOREIGN KEY (proceso_id) REFERENCES procesos (id) ON DELETE CASCADE
   ) ${FIN}`,

  // Salen del MCP o de datos que faltan. Solo cuenta lo que contesta el maestro.
  `CREATE TABLE IF NOT EXISTS preguntas (
     ${ID},
     proceso_id BIGINT UNSIGNED NOT NULL,
     texto VARCHAR(400) NOT NULL,
     fuente_titulo VARCHAR(200) NULL,
     fuente_url VARCHAR(500) NULL,
     respuesta VARCHAR(400) NULL,
     estado ENUM('pendiente','respondida','saltada') NOT NULL DEFAULT 'pendiente',
     creado_en ${AHORA},
     KEY preguntas_proceso (proceso_id, estado),
     CONSTRAINT preguntas_proceso FOREIGN KEY (proceso_id) REFERENCES procesos (id) ON DELETE CASCADE
   ) ${FIN}`,

  // espacio_id vacío = biblioteca común. Único por espacio y slug: como dos NULL no chocan en un índice
  // único, la columna generada "ambito" vale 0 para la común y así también ahí hay un solo "torno".
  `CREATE TABLE IF NOT EXISTS componentes (
     ${ID},
     slug VARCHAR(40) NOT NULL,
     tipo ENUM('fondo','persona','herramienta','objeto','efecto') NOT NULL,
     etiquetas JSON NOT NULL,
     datos JSON NOT NULL,
     origen ENUM('base','ia') NOT NULL,
     estado ENUM('borrador','aprobado','descartado') NOT NULL DEFAULT 'borrador',
     espacio_id BIGINT UNSIGNED NULL,
     ambito BIGINT UNSIGNED GENERATED ALWAYS AS (IFNULL(espacio_id, 0)) VIRTUAL,
     creado_en ${AHORA},
     UNIQUE KEY componentes_ambito_slug (ambito, slug),
     KEY componentes_estado (estado, tipo),
     CONSTRAINT componentes_espacio FOREIGN KEY (espacio_id) REFERENCES espacios (id) ON DELETE CASCADE
   ) ${FIN}`,

  // Cola en la base de datos: se toma con FOR UPDATE SKIP LOCKED y un vencimiento.
  `CREATE TABLE IF NOT EXISTS trabajos (
     ${ID},
     tipo VARCHAR(40) NOT NULL,
     entrada JSON NOT NULL,
     estado ENUM('pendiente','tomado','hecho','fallido') NOT NULL DEFAULT 'pendiente',
     intentos TINYINT UNSIGNED NOT NULL DEFAULT 0,
     tomado_hasta DATETIME(3) NULL,
     error TEXT NULL,
     llave_unica VARCHAR(190) NOT NULL,
     creado_en ${AHORA},
     UNIQUE KEY trabajos_llave_unica (llave_unica),
     KEY trabajos_estado_vence (estado, tomado_hasta)
   ) ${FIN}`,

  // costo es privado. Al abrir un lote se congela la versión del proceso (proceso_id).
  `CREATE TABLE IF NOT EXISTS lotes (
     ${ID},
     taller_id BIGINT UNSIGNED NOT NULL,
     pieza_id BIGINT UNSIGNED NOT NULL,
     proceso_id BIGINT UNSIGNED NOT NULL,
     lugares SMALLINT UNSIGNED NOT NULL,
     guardados_puesto SMALLINT UNSIGNED NOT NULL DEFAULT 0,
     guardados_rotura SMALLINT UNSIGNED NOT NULL DEFAULT 0,
     costo INT UNSIGNED NOT NULL,
     paso_limite VARCHAR(40) NULL,
     estado ENUM('abierto','cerrado','entregado') NOT NULL DEFAULT 'abierto',
     creado_en ${AHORA},
     KEY lotes_pieza_estado (pieza_id, estado),
     CONSTRAINT lotes_taller FOREIGN KEY (taller_id) REFERENCES talleres (id) ON DELETE CASCADE,
     CONSTRAINT lotes_pieza FOREIGN KEY (pieza_id) REFERENCES piezas (id) ON DELETE CASCADE,
     CONSTRAINT lotes_proceso FOREIGN KEY (proceso_id) REFERENCES procesos (id) ON DELETE CASCADE
   ) ${FIN}`,

  // Solo se agregan. Un error se anula con otro evento (anula_id). paso_id es el slug del paso.
  // llave_idempotencia: dos toques con la misma Idempotency-Key no crean dos eventos.
  `CREATE TABLE IF NOT EXISTS eventos_paso (
     ${ID},
     lote_id BIGINT UNSIGNED NOT NULL,
     paso_id VARCHAR(40) NOT NULL,
     tipo ENUM('empezo','termino','anulado') NOT NULL,
     anula_id BIGINT UNSIGNED NULL,
     ocurrio_en DATETIME(3) NOT NULL,
     registrado_en ${AHORA},
     foto VARCHAR(255) NULL,
     llave_idempotencia VARCHAR(80) NULL,
     UNIQUE KEY eventos_lote_llave (lote_id, llave_idempotencia),
     KEY eventos_lote (lote_id, id),
     CONSTRAINT eventos_lote FOREIGN KEY (lote_id) REFERENCES lotes (id) ON DELETE CASCADE,
     CONSTRAINT eventos_anula FOREIGN KEY (anula_id) REFERENCES eventos_paso (id) ON DELETE CASCADE
   ) ${FIN}`,

  // Solo apodo. Sin nombre real, correo ni teléfono.
  `CREATE TABLE IF NOT EXISTS clientes (
     ${ID},
     espacio_id BIGINT UNSIGNED NOT NULL,
     apodo VARCHAR(40) NOT NULL,
     clave_privada CHAR(32) NOT NULL,
     creado_en ${AHORA},
     UNIQUE KEY clientes_clave_privada (clave_privada),
     CONSTRAINT clientes_espacio FOREIGN KEY (espacio_id) REFERENCES espacios (id) ON DELETE CASCADE
   ) ${FIN}`,

  // Un renglón por pieza. turno ordena la fila dentro del lote.
  `CREATE TABLE IF NOT EXISTS apartados (
     ${ID},
     lote_id BIGINT UNSIGNED NOT NULL,
     cliente_id BIGINT UNSIGNED NOT NULL,
     turno INT UNSIGNED NOT NULL,
     estado ENUM('en-fila','apartado','confirmado','cancelado','entregado') NOT NULL,
     resultado VARCHAR(40) NULL,
     creado_en ${AHORA},
     llave_idempotencia VARCHAR(80) NULL,
     UNIQUE KEY apartados_lote_turno (lote_id, turno),
     UNIQUE KEY apartados_lote_llave (lote_id, llave_idempotencia),
     KEY apartados_cliente (cliente_id),
     KEY apartados_lote_estado (lote_id, estado),
     CONSTRAINT apartados_lote FOREIGN KEY (lote_id) REFERENCES lotes (id) ON DELETE CASCADE,
     CONSTRAINT apartados_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE
   ) ${FIN}`,

  `CREATE TABLE IF NOT EXISTS avisos_pedidos (
     ${ID},
     cliente_id BIGINT UNSIGNED NOT NULL,
     pieza_id BIGINT UNSIGNED NOT NULL,
     estado ENUM('pendiente','avisado','cancelado') NOT NULL DEFAULT 'pendiente',
     creado_en ${AHORA},
     UNIQUE KEY avisos_pedidos_cliente_pieza (cliente_id, pieza_id),
     CONSTRAINT avisos_pedidos_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE,
     CONSTRAINT avisos_pedidos_pieza FOREIGN KEY (pieza_id) REFERENCES piezas (id) ON DELETE CASCADE
   ) ${FIN}`,

  `CREATE TABLE IF NOT EXISTS avisos (
     ${ID},
     cliente_id BIGINT UNSIGNED NOT NULL,
     texto VARCHAR(280) NOT NULL,
     pieza_id BIGINT UNSIGNED NULL,
     creado_en ${AHORA},
     leido_en DATETIME(3) NULL,
     KEY avisos_cliente (cliente_id, leido_en),
     CONSTRAINT avisos_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE CASCADE,
     CONSTRAINT avisos_pieza FOREIGN KEY (pieza_id) REFERENCES piezas (id) ON DELETE CASCADE
   ) ${FIN}`,

  // Para decir cuánto tarda y cuesta de verdad cada uso de la IA.
  `CREATE TABLE IF NOT EXISTS llamadas_ia (
     ${ID},
     uso VARCHAR(40) NOT NULL,
     modelo VARCHAR(80) NOT NULL,
     ms INT UNSIGNED NOT NULL,
     tokens INT UNSIGNED NULL,
     valido TINYINT(1) NOT NULL,
     creado_en ${AHORA},
     KEY llamadas_ia_uso (uso, creado_en)
   ) ${FIN}`,
];
