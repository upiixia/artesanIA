# DESIGN · ArtesanIA

> Escrito por `/uak-design-lock` desde la dirección que Joahan eligió mirando capturas (ronda R3, v4 = C4).
> Cada campo está lleno. Los cambios globales después del lock necesitan una decisión humana (`uak decision`).

## Direction
- Name: `Taller de día` · Intent: entrar a un taller de barro a mediodía: papel cálido, madera clara, luz de ventana, la pieza que se está haciendo al centro.
- The one memorable element: la escena en pixeles del taller (repisa, jarras en distintos estados, horno apagado, rayo de luz de la ventana). Todo lo demás es calmo.
- Referencias: el encuadre de cámara fija de C4 (ronda R3 v4), capturas en `web/public/design-lock/rondas/C4-1280.png` y `C4-390.png`. Sin referencias de productos ajenos.

## Type
- Families: display `Fredoka` 500 (títulos, nombre de la app, cifras grandes; redonda y cercana) · body `Albert Sans` (texto y controles). Ninguna es Inter, Roboto, Arial ni Geist. Fredoka está en `main` desde ART-095 (`web/src/tipografia.css`, importado en `main.tsx`); `DM Serif Display` queda solo como respaldo.
- Scale (px, ratio ≥ 1.25, 6 pasos): `16 / 18 / 20 / 28 / 40 / 56`
- Body: `18` px · line height `1.5` · titular de la portada `40` px en todos los anchos (token `--text-titular`; en escritorio va en la misma franja que los botones, para que la escena entre en la primera vista) · cifras tabulares en los números (lote, conteos): sí
- Mínimo: texto de cuerpo y etiquetas en 16 px o más. Botones de 48 px (sm) y 52 px (md) de alto mínimo.

## Space and shape
- Spacing scale (px): `4 / 8 / 12 / 16 / 24 / 32 / 48 / 64` (3 o 4 pasos por pantalla)
- Radius family: `8 / 14 / 24` (sm, md, lg) · elevation: una sola (ninguna sombra de tarjeta: el hairline es la separación) · hairlines `1px var(--color-line)`
- Content width `1200` px · side panel `360` px

## Color (tokens: `web/src/index.css`, bloque `@theme`)
| Token | Value | Job |
|---|---|---|
| `--bg` | `#f6efe2` | página: papel cálido, taller de día |
| `--surface` | `#fffaf1` | el único nivel de contenedor |
| `--text` / `--text-2` | `#1d1a16` / `#5b5147` | texto principal / apoyo (6:1 sobre `--bg`) |
| `--accent` | `#9a4426` | barro cocido quemado: la acción principal, los enlaces y la marca. 6.5:1 con `--accent-ink` y 5.7:1 sobre `--bg` (AA) |
| `--accent-ink` | `#ffffff` | texto sobre el acento (6.5:1) |
| `--amber` | `#f2a33a` | luz de horno y de ventana: el momento de marca y lo "ahorita" |
| `--amber-ink` | `#1d1a16` | texto sobre ámbar (≥ 4.5:1) |
| `--ok` / `--warn` / `--bad` | `#2f6b43` / `#b7791f` / `#b3123a` | estados de datos (verde de la planta, por confirmar, sin lugar) |
| `--ok-ink` / `--warn-ink` / `--bad-ink` | `#ffffff` / `#1d1a16` / `#ffffff` | texto sobre cada estado (≥ 4.5:1) |
| `--clay` / `--wood` / `--dark` | `#c9a77a` / `#d9b98a` / `#14120f` | barro crudo, madera clara, marco de la escena |
| `--esmalte-azul` | `#2446c8` | el azul de la jarra del ejemplo: color de la pieza, nunca de un botón |
Disabled: fondo `--line` con texto `--text-2`, nunca el acento con opacidad.
El azul de la jarra del dibujo (`#2446c8`, `P.azul` en `pixeles.ts`) es contenido, no acento: no depende del token, así que el cambio de acento no lo toca.
Cobalto de referencia (no usar como acento): `#2446c8`, la versión anterior.

## Shell (owned by the design lock task)
- `AppShell` · `BarraVistas` (píldoras en la cabecera, máximo 6 entradas; el resto irá a un menú) · `EncabezadoVista` · `DisenoVista` (recetas `panel`, `flujo`, `lista`)
- En 390 y 360 de ancho: la barra de vistas es una barra fija abajo. Hasta seis entradas caben sin desplazarse, botones de 48 px de alto y letra de 16 px; si una etiqueta no cabe, se parte en dos líneas, nunca se corta. Si no caben, la barra se desplaza en horizontal y la vista activa queda a la vista.
- El nombre de la marca: "ArtesanIA", con IA en el acento (barro cocido). Siempre así. El nombre va en Fredoka 500.

## Pixel art (regla del taller)
- Nivel de detalle: cuadrícula de 480 x 270 (el triple de la escena de C4), escalada por enteros: 2x en escritorio (960 x 540) y 1x recortado alrededor de la pieza en 390 px. Nunca un escalado no entero.
- Paleta corta de materiales: cal (pared), madera clara y oscura, barro crudo, barro bizcochado, esmalte blanco, cobalto de pincel, luz de ventana y de horno, verde de la planta, terracota.
- Luz: siempre desde la ventana (arriba a la izquierda). Sombra propia en cada pieza. Una sola fuente, sin brillos ni resplandores.
- Qué lleva un taller de verdad: torno con pieza húmeda, jarras en distintos estados (crudas, bizcochadas, pintadas de azul), bote de pinceles, cubeta con agua y trapo, costal de barro, delantal colgado, planta en maceta, horno de leña (apagado mientras no hay quema), huellas de dedos y manchas de barro.
- Movimiento: polvo en el rayo de luz, hojas de la planta con la corriente, la marca del torno dando vuelta. Con movimiento reducido, un cuadro fijo.
- Prohibido: HUD, marcos tipo consola, tiles repetidos, contornos negros gruesos, estética de 8 bits, pixel art en los textos de la página, degradados de luz, resplandores.
- **Nota de contrato (pendiente de Joahan):** las escenas del motor de producto (`web/src/lib/motor/`) hoy son de 176 x 112 con piezas de 40 px de alto. Subirlas al triple es una decisión de contrato, no de diseño. Este documento no cambia ese contrato: la ilustración del taller de arriba es propia del design lock (`web/src/lib/ui/taller/`).

## Screens: one recipe and one hero each
| Screen | Recipe (skill `product-ui` §2) | Hero |
|---|---|---|
| P3 Mi pieza (locked) | panel: escena arriba, texto y pasos a la derecha | la escena del paso actual, lo primero que se ve en 390 y 1280 |
| P4 El lote (locked) | flujo: horno de 40 lugares + cifras | el horno de 40 lugares que se llena en vivo |
| P2 La pieza (locked) | flujo: escena y precio/botones | la jarra en su repisa, con "Apartar" |
| P1 Inicio (feature `inicio`) | `landing-story` | la escena entera del taller a 2x (960 px en escritorio, sin recortar objetos) justo debajo del titular y los dos botones; en 390 la escena completa a su ancho |
| P5 Mi taller (feature) | lista: pasos y lotes en columnas | el botón de avisar el siguiente paso |
| P6 Crear proceso (feature) | flujo: relato a pasos, una pregunta a la vez | el relato convertido en la línea de pasos |

Los locked (P3, P4, P2) están en `web/public/design-lock/screens/` a 1280x720 y 390x844. Cada feature futura copia la receta de su fila, no la escena.

### Estados (kit: `web/src/lib/ui/Estados.tsx`)
| Estado | Componente | Qué dice | Acción |
|---|---|---|---|
| Vacío | `EstadoVacio` | "Todavía no hay nada aquí" + para qué sirve la página | botón de línea con el siguiente paso |
| Cargando | `EstadoCargando` | "Cargando tu pieza…" (sin spinner decorativo) | ninguna |
| Error | `EstadoError` | "No pudimos traer esto", sin códigos; "Tu lugar no se pierde" | "Reintentar" |

### Foco
Anillo de foco en el acento (`--color-accent`, 3px, offset 3px): contraste mayor de 3:1 sobre `--bg` y `--surface`. La pestaña activa se marca con subrayado ámbar y fondo de superficie; el botón principal sigue siendo sólido en el acento.

## AI tells we refuse
- Una franja de color a un lado de filas o tarjetas · una tarjeta dentro de otra · una cuadrícula de cajas iguales
- Degradados morados o azules, cristal en todas las superficies, emojis como iconos, etiquetas en mayúsculas espaciadas sobre cada título
- Tres tarjetas de beneficios iguales · todas las etiquetas con el mismo peso · `demo:`, `undefined` o IDs crudos en pantalla
- Rosa, degradados, cenefas de adorno, folleto de turismo, tienda de souvenirs, plantilla con textura de papel
- Texto encima del centro de la escena · más de ~60 palabras en el hero

## Cómo entra una pantalla a la app

- Cada pantalla vive en `web/src/features/<carpeta>/ruta.tsx` con su componente como `export default`. Nadie edita `web/src/App.tsx`.
- Su dirección es `/<carpeta>/...`; lo que sigue en la dirección (por ejemplo la clave en `/mi-pieza/<clave>`) lo lee la propia pantalla de `window.location`.
- Carpetas y lo que sustituyen: `pieza` (La pieza, sustituye la bloqueada `la-pieza`), `mi-pieza` (Mi pieza), `lote` (El lote, sustituye `el-lote`), `taller` (Mi taller), `proceso` (Crear proceso), `inicio` (Inicio).
- `ruta.tsx` puede exportar además `titulo` (texto en la barra), `orden` (número) y `enBarra = false` para no salir en la barra.
- Para ir de una pantalla a otra: un enlace normal a `/<carpeta>/...`.
