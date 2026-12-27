# Brief de diseño · órdenes de Joahan, parte 2 (26 de diciembre de 2026)

Quien tome el design lock corre `/uak-design-lock` con este brief. Texto tal como lo dio Joahan.

Quiero una interfaz que solo pueda ser de ArtesanIA. Leer IDEA.md §0 a §4 y §5.5 a §5.8.

## Rondas de la landing

Autorizo hasta 12 variantes, unos 720 mil tokens en total. Si va a costar más, ALTO.

1. Ronda A: `uak design round --screen landing --n 4 --seed 11 --creativity 3`
2. Ronda B: `uak design round --screen landing --n 4 --seed 47 --creativity 5`. Claramente distinta de la A, no solo con otros colores.
3. ALTO: enséñame las 8 capturas juntas y elijo.
4. Ronda C: 4 variantes desde la ronda ganadora (`--from`), con lo que yo diga que me gustó de la otra.
5. ALTO: elijo la final.

Mientras elijo, solo se detiene esa tarea. Las demás siguen.

## Dirección

Artesanal y linda. Que se sienta hecha a mano, cálida y con cariño, como entrar a un taller de verdad. Lo artesanal sale del oficio, no de adornos:

- Colores de los materiales: blanco de esmalte, barro crudo, barro quemado, azul cobalto de pincel y luz de horno. El azul es el de los botones. El fondo puede ser blanco cálido.
- Pequeñas imperfecciones a propósito: bordes, trazos de pincel, una marca de sello. Pocas y bien puestas.
- Títulos con carácter y texto muy legible.
- Piezas grandes con espacio alrededor, como en una repisa.
- Movimientos con sentido: el barro gira, el humo sube, el fuego respira.
- Textos cálidos, como habla la maestra.

En cada ronda, al menos 2 de las 4 llevan lo artesanal al máximo. Di de qué material o herramienta salió cada decisión.

Se tiene que entender en tres segundos que hay una pieza haciéndose. No es una tienda ni un dashboard. El pixel art va en la escena y en el horno; lo de alrededor es limpio, sin letra de pixeles. Contenido real: jarra azul, Taller Barro Vivo, paso 3 de 7, secando a la sombra.

## Prohibido

Rosa, degradados, cenefas, emojis, tres tarjetas de beneficios iguales, título centrado con dos botones, folleto de turismo, tienda de souvenirs y plantilla con textura de papel.

## Después de elegir

Bloquear P3 Mi pieza, P4 El lote y P2 La pieza. En P3 la escena es lo primero que se ve, en 390x844 y en 1280x720. Pasarlas por design-lint y design-critic, corregir y guardar todo en `web/DESIGN.md`.
