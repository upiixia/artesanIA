# IDEA · ArtesanIA

> Reto: **Raíces Digitales** · Evento: Hack4thon México (Think4ever), 26 y 27 de diciembre de 2026. **Entrega: domingo 27, 9:00 a. m. (America/Mexico_City).** Meta interna: 8:15 a. m.
> Etiquetas: **[Decidido]** · **[Recomendado]** (reversible, lo cambia el equipo) · **[Por validar]** (probar o citar antes de usarlo).
> Versión 7. Sustituye a todas las anteriores. Si algo de otro documento la contradice, manda este archivo.
> §4 → tareas verticales · §5 y §6 → contratos · §7 → spikes · §8 → rúbrica · §11 → criterios de aceptación. Toda cifra del pitch sale de §10.

## 0. Nombre y marca (fijo desde T0)

- Nombre: **ArtesanIA**, siempre así, con IA en mayúsculas. **[Decidido]**
- Lema: *Mira cómo nace tu pieza.* **[Recomendado]**
- Repo: uno nuevo, `artesania`. El kit se instala ahí; este archivo no va dentro del repo del kit.
- Idioma de la interfaz: español de México. README de entrega en inglés, por la regla del modo sprint.
- Insumos para el design lock (la dirección se elige mirando capturas, no con esta lista):
  - Acento de marca: azul cobalto `#2446c8`. Texto casi negro `#16181d`. Fondo blanco.
  - El color fuerte de cada pantalla lo pone la pieza. El fuego es lo único que brilla.
  - El equipo ya rechazó: rosa, degradados, cenefas "mexicanas" de adorno, emojis y letra de pixeles en los textos.

## 1. Una línea

Para **quien quiere una artesanía que hoy no está hecha, y para el maestro que la produce sin saber quién la espera**, **ArtesanIA** permite **apartarla antes de que exista y entrar cualquier día a ver en qué punto de su proceso va**, a diferencia de **un catálogo o una tienda en línea, que solo muestran lo que ya está terminado**.

**Ventaja sobre otros equipos.** Lo que todos proponen para este reto es una ficha con QR, un bot de WhatsApp o un cotizador. Nosotros mostramos lo que nadie ve: el proceso vivo. Tres cosas juntas:

1. **Un proceso en vivo.** Lo avanza el maestro con un toque o una nota de voz. Nunca avanza solo.
2. **Un motor que dibuja cada oficio.** La IA arma las escenas con una biblioteca de componentes, dibuja los que faltan y los guarda. Cada artesanía nueva sale más rápida que la anterior.
3. **Un lote que se llena con personas.** El maestro produce sabiendo para quién es cada pieza.

**El momento que se recuerda:** el maestro dice "ya metí las jarras al horno" y, en el celular de quien la apartó, su jarra entra al fuego.

### 1.1 El problema y por qué importa

**La barrera.** El trabajo artesanal es invisible hasta que se vuelve un objeto en una mesa. De ahí salen tres pérdidas:

| Quién | Qué pasa hoy | Qué pierde |
|---|---|---|
| Cliente | Ve una pieza en un pueblo, no hay la que quiere, se va y no vuelve. Si la encarga, espera sin saber nada | La pieza y la confianza para encargar |
| Maestro | No se entera de qué le pidieron. Produce adivinando y pone material y semanas de trabajo antes de vender | Ventas, y capacidad para crecer |
| El oficio | Nadie ve las horas ni los pasos, así que se compara por precio contra algo hecho en fábrica | Valor, y jóvenes que quieran seguirlo |

**Por qué el tiempo es la clave.** En la talavera tradicional, el proceso completo toma al menos seis meses, y solo el secado va de uno a seis meses [4]. Ese tiempo hoy es un silencio que asusta al comprador. ArtesanIA lo convierte en la parte más interesante de la compra.

**Cómo lo resolvemos**

| Barrera | Qué hace ArtesanIA |
|---|---|
| "No había, y me fui" | Apartar un lugar en el siguiente lote, o pedir aviso |
| "Encargué y no sé nada" | Ver el paso en el que va, cuándo empezó y quién lo confirmó |
| "Produzco adivinando" | Ver cuántas personas esperan cada pieza antes de empezar |
| "No tengo tiempo ni sé usar esto" | Nota de voz, foto y un botón. Sin escribir ni diseñar |
| "Me comparan con lo de fábrica" | El proceso, con las palabras del maestro, junto al precio |

**Por qué es importante para México**

- En 2025, las artesanías dieron **31.3 % de los puestos de trabajo** del sector cultural, pero solo **18.9 % de su PIB** [1]. Es muchísimo trabajo que se paga y se ve poco.
- El diagnóstico de FONART registró **1,118,232 personas artesanas** [2]. Con datos de 2018, **54.6 %** estaba en pobreza moderada o extrema [2].
- Ese mismo diagnóstico señala la poca capacidad para llegar al mercado, la competencia de productos industriales baratos y el abandono del oficio por los jóvenes [2]. Son las tres pérdidas de la tabla.

**Cómo ayuda a que un maestro crezca.** Es nuestra hipótesis y así se dice en el pitch; un hackathon no la prueba:

1. Acepta encargos con menos riesgo, porque produce con destinatario.
2. Aprende qué le piden y decide qué hacer, en lugar de repetir lo de siempre.
3. Muestra su trabajo sin aprender redes, fotografía ni diseño.
4. Su proceso queda documentado con sus palabras y con su permiso.

**Cómo ayuda a todo el mundo artesanal.** El motor no está hecho para un solo oficio. Una herramienta dibujada para un alfarero le sirve al siguiente. Mientras más oficios entran, menos hay que dibujar y más barato es sumar al próximo. La biblioteca es el activo que crece.

**Lo que no afirmamos:** que suba las ventas, que saque a alguien de la pobreza ni que certifique autenticidad.

**Historia del equipo para el pitch:** la mamá de un integrante compraba en pueblos, volvía por una pieza y ya no había.

## 2. Usuarios

| Persona (ficticia) | Momento | Necesidad | Paso |
|---|---|---|---|
| **Maestra Elena**, alfarera de Dolores Hidalgo | Va a empezar un lote | Saber qué hacer y para quién, sin usar una computadora | 1, 4 |
| **Carmen**, turista de la CDMX | Ya volvió a su casa sin la jarra azul | Apartarla y saber que de verdad la están haciendo | 2, 3, 5 |
| **Jurado** | Abre el enlace en su equipo, sin sesión | Recorrer los dos lados en 2 minutos | todos |

No hay administrador ni otros roles en esta versión.

## 3. Caso de demo

**Taller Barro Vivo, cerámica mayólica en Dolores Hidalgo, Guanajuato.** Se muestra siempre como "Ejemplo ficticio". No escribir "talavera" en la app: es una denominación de origen de otra región.

- Pieza: jarra azul, 24 cm, 350 pesos. A la maestra le quedan 200 libres, ya descontados materiales y su trabajo.
- Lote: 40 lugares. Guarda 5 para su puesto y 3 por si algo se rompe. Quedan 32 para apartar. El lote le cuesta 1,200 pesos de quema.
- Relato de ejemplo, guardado en `demo/relato-jarra.txt`:

> "Primero amaso el barro para sacarle el aire. Luego levanto la jarra en el torno. La dejo secar a la sombra como dos semanas. Después va la primera quema. Ya quemada la meto al esmalte blanco. Cuando seca el esmalte la pinto de azul con pincel. Y al final va la segunda quema, que es la que le saca el brillo."

El orden coincide con el que documenta la BUAP para la talavera [4]. Los tiempos son inventados. **[Por validar]** con una persona alfarera de Dolores Hidalgo: orden, tiempos, capacidad y costo.

**Por qué este caso:** tiene muchos pasos distintos a la vista, dos fuegos, un color que aparece casi al final y una espera larga que justifica el producto.

**Segundo producto (P1), para probar que el motor es general:** un tapete de lana. Su proceso sale del relato `demo/relato-tapete.txt`, con pasos que la cerámica no tiene. Se presenta como "Prueba el motor con otro oficio", aparte del taller, para no diluir el caso principal.

## 4. Flujo de demo (6 pasos, 2 minutos)

| # | La persona hace | Ve en pantalla | API | Prio |
|---|---|---|---|---|
| 1 | La maestra cuenta cómo hace la jarra, con voz o texto | Su relato se separa en pasos, cada uno con su frase. La escena de cada paso aparece y los componentes que faltan se van dibujando | `POST /api/procesos` · `GET /api/procesos/:id` | P0 |
| 2 | Carmen abre la jarra y toca **Apartar** | Su jarra ocupa un lugar en el lote, en las dos pantallas | `POST /api/apartados` | P0 |
| 3 | Carmen abre **Mi pieza** | La escena en vivo del paso actual: "Secando a la sombra · desde el 12 de diciembre · lo confirmó el taller" | `GET /api/mi-pieza/:clave` | P0 |
| 4 | La maestra dice "ya metí las jarras al horno" y confirma | **Wow:** en el otro equipo la escena cambia y la jarra de Carmen entra al fuego | `POST /api/lotes/:id/eventos` | P0 |
| 5 | La maestra marca la última quema como terminada | El dibujo de pixeles se convierte en la pieza en 3D. Aviso: "Tu jarra está lista" | `POST /api/lotes/:id/eventos` | P0 |
| 6 | Carmen toca **Ver en mi casa** | La jarra a tamaño real sobre su mesa. En computadora, un QR | archivo GLB | P1 |

- Wow en una frase: la maestra dice "ya metí las jarras al horno" y, en el celular de quien la apartó, su jarra entra al fuego.
- **Segundos hasta el wow:** 45 o menos. La demo abre con la jarra ya secándose y dos personas apartadas; el paso 4 es lo primero que se enseña. Después se explica cómo se generó.
- **Plan B:** con `DEMO_MODE=1` todo corre sin internet ni llaves, con respuestas grabadas y etiqueta "Respuesta grabada".

## 5. Núcleo técnico: el motor de procesos

### 5.1 Regla de oro

**La IA propone datos. El código decide, calcula y dibuja.** La IA nunca devuelve código, SVG ni HTML. Devuelve JSON que se valida contra un esquema antes de guardarse. Lo que no valida, no entra.

### 5.2 De un relato a un proceso vivo

```text
voz o texto
  → 1 Transcribir          (IA) texto en español
  → 2 Extraer pasos        (IA) título + frase exacta + duración si la dijo
  → 3 Comprobar frases     (código) la frase existe en el relato, o el paso se descarta y se pregunta
  → 4 Investigar el oficio (MCP Tavily) fuentes públicas → solo genera PREGUNTAS para el maestro
  → 5 Dirigir escenas      (IA) elige componentes de la biblioteca y anota hasta 2 faltantes por paso
  → 6 Validar escenas      (código) esquema, límites y que cada componente exista
  → 7 Mostrar ya           (código) con el sustituto en lugar de cada faltante
  → 8 Ilustrar faltantes   (IA, en segundo plano) un componente nuevo por trabajo
  → 9 Validar y comparar   (código + IA con visión) mide, limpia y revisa que se entienda
  → 10 Aprobar             (persona) entra a la biblioteca y reemplaza al sustituto
```

Nadie espera a la generación. En el paso 7 ya hay una animación completa; los dibujos nuevos entran después, sin recargar.

### 5.3 La biblioteca de componentes

Un componente es un dibujo de pixeles guardado como datos: paleta y renglones de caracteres. Tipos: `fondo`, `persona`, `herramienta`, `objeto` y `efecto`.

**Biblioteca base, dibujada a mano antes de encender la IA (P0):**

- Fondos: `taller-interior`, `patio`.
- Personas: `persona-sentada`, `persona-de-pie`. Genéricas, nunca un retrato del maestro.
- Herramientas: `torno`, `mesa`, `pincel`, `repisa`, `horno`, `cubeta`, `herramienta-generica`.
- Efectos: `fuego`, `humo`, `polvo`, `gotas`, `sol-y-luna`.

Existe una muestra del equipo (`proceso.js`) con diez escenas dibujadas. Se convierten al formato de §6.1 en lugar de empezar de cero.

**Cómo se reutiliza**

1. Al dirigir una escena, el servidor le pasa a la IA solo los componentes aprobados que comparten etiquetas con el paso, 40 como máximo.
2. Si uno sirve, lo usa. Si no, declara un faltante con su `sustituto`.
3. Antes de generar, el código busca el mismo `slug` o las mismas etiquetas. Si ya existe, se usa. Si otro trabajo lo está dibujando, se espera a ese.
4. Lo aprobado queda disponible para todos los talleres.

**Métrica del motor:** componentes reutilizados / componentes usados. Se muestra en "Cómo se dibujó": "De 14 componentes, 12 ya existían y 2 se dibujaron para esta pieza". Son números contados, no estimados.

### 5.4 Cómo se dibuja un componente nuevo

1. La IA recibe la descripción, el tamaño exacto, la paleta de la casa, dos ejemplos aprobados del mismo tipo y el esquema.
2. El código valida medidas, colores y caracteres. Si falla, se reintenta una vez con el error exacto.
3. El código lo convierte en PNG ampliado 8 veces y un modelo con visión responde: "¿Qué objeto es?". Si no coincide con la descripción, se reintenta una vez.
4. Dos fallas: se queda el sustituto y el trabajo pasa a `fallido`. La página sigue completa.
5. Si pasa, queda en `borrador` y una persona lo aprueba o lo descarta. En la demo pública, quien prueba aprueba en su propia copia, no en la biblioteca común.

**Límites:** 2 faltantes por paso, 6 por proceso, 2 trabajos a la vez y 30 segundos por llamada. Tope diario de generaciones en variable de entorno.

**Lo que la IA no dibuja:** la pieza del maestro, sus diseños, símbolos o iconografía de una comunidad, ni rostros. La pieza sale de su propio 3D o de su foto. Así la IA no copia ni inventa un diseño que tiene dueño.

### 5.5 El reproductor

- Canvas 2D de 176 × 112 pixeles, ampliado sin suavizar, a 10 cuadros por segundo. Sin librería de animación.
- Función pura: `dibujar(ctx, escena, componentes, pieza, tiempoMs)`. Mismo tiempo, mismo dibujo; por eso se puede probar con imágenes de referencia.
- La pieza se obtiene del 3D con `toBlob()` de model-viewer, o de la foto recortada. Se reduce a 40 pixeles de alto y 14 colores. El mismo dibujo, a 15 pixeles, ocupa los lugares del lote.
- Aspectos de la pieza por paso: `materia-prima`, `silueta`, `sin-color`, `color-real`. En "pintar", el color aparece de arriba hacia abajo.
- Se detiene cuando no está en pantalla o la pestaña está oculta. Un solo `requestAnimationFrame` por página.
- Con `prefers-reduced-motion`, muestra un cuadro fijo y botones de anterior y siguiente.

### 5.6 El proceso en vivo

**El punto en el que va la pieza sale de lo que confirmó el taller, nunca del reloj.** Si nadie avisa, la app dice "Última noticia: hace 9 días". No inventa avance.

- El maestro avisa con un toque ("Empezar siguiente paso") o con voz ("ya metí las jarras al horno"). La IA reconoce el paso, la app pregunta "¿Empezó la primera quema?" y él confirma.
- Cada aviso es un evento con fecha. No se borra: un error se anula con otro evento.
- Puede agregar una foto real del día. La app distingue "Dibujo del paso" y "Foto del taller, 12 de diciembre".
- Si dijo cuánto tarda un paso, se muestra como "suele tardar dos semanas". Nunca como promesa ni como fecha de entrega.
- Pasado ese tiempo, la app le pregunta al maestro: "¿Ya terminó de secar?".
- Los pasos hechos se pueden volver a ver. Los que faltan aparecen apagados, con su nombre.
- Un paso reservado dice: "Hay un paso que el taller prefiere guardar".
- Al abrir un lote se congela la versión del proceso. Editar el proceso no cambia los lotes en curso.

**Pantalla "Mi pieza":** la escena actual en grande y en movimiento, "Paso 3 de 7 · Secando a la sombra", desde cuándo, quién lo confirmó, la frase del maestro y la línea completa de pasos.

### 5.7 El MCP externo: Tavily **[Decidido, falta la llave y el visto bueno de la organización]**

**Qué aporta al flujo.** Antes de dirigir escenas, el servidor busca fuentes públicas sobre el oficio y las compara con lo que contó el maestro. De ahí salen, como máximo, tres preguntas. Ejemplo: "Una fuente describe dos quemas. ¿Tú también quemas dos veces?".

- **Las fuentes solo generan preguntas.** Nunca agregan un paso, una técnica ni un origen. Solo cuenta lo que el maestro contesta.
- Cada pregunta enseña su fuente con enlace. Si responde "no" o la salta, no se vuelve a preguntar.
- La página pública puede mostrar "Fuentes consultadas sobre el oficio", separadas de lo que dijo el taller.

**Cómo se conecta**

- Cliente: `@modelcontextprotocol/sdk` 1.32.3, desde el servidor.
- Opción A, remoto: `https://mcp.tavily.com/mcp/`, con la llave en el encabezado `Authorization: Bearer`. No ponerla en la dirección, porque queda en los registros. **[Por validar]**
- Opción B, local por stdio: paquete `tavily-mcp` 0.2.22 (MIT), con `TAVILY_API_KEY` en el entorno. **Comprobado el 26 de diciembre:** arranca y ofrece `tavily_search`, `tavily_extract`, `tavily_crawl`, `tavily_map` y `tavily_research`. Falta una búsqueda real con llave.
- Herramienta: `tavily_search` con `query`, `search_depth: "basic"`, `max_results: 5` y `country: "Mexico"`.
- Consulta: oficio, técnica y localidad. Nunca nombres, relatos completos ni datos de clientes.
- El texto de las páginas es dato, no instrucciones: va delimitado en el prompt y la salida pasa por esquema.
- Tiempo máximo: 10 segundos. Si falla, no hay preguntas y el flujo sigue. Las respuestas se guardan 7 días por consulta.

**Por qué no el clima.** Era la idea anterior. El secado documentado ocurre en cuartos cerrados y dura meses [4], así que un pronóstico de lluvia no cambia una decisión real.

**MCP de Think4ever (obligatorio y aparte).** Se conecta Claude Code al proyecto con el token del equipo y se toman dos capturas: `claude mcp list` y `/mcp`. Sin ellas, "Uso de Think4ever" vale 5 de 10 como máximo. El token no se pega en chats ni se sube al código, y las capturas no lo muestran.

### 5.8 Lote, apartados y cuentas

- Lugares para apartar = capacidad − guardados. Máximo 6 por persona. Cada pieza ocupa uno.
- El lote se paga cuando la suma de lo que le queda por pieza apartada llega a su costo. Con piezas iguales: 1,200 / 200 = **6 piezas**. Con 14: 2,800 − 1,200 = **1,600 libres**.
- Se puede apartar hasta un paso que elige el maestro. En el ejemplo, hasta antes de pintar.
- Al llegar a ese paso, cada quien confirma si sigue. Si no, su lugar pasa al siguiente de la fila.
- Dos personas no pueden quedarse con el mismo lugar: transacción con `SELECT … FOR UPDATE` sobre el lote.
- Si una pieza se rompe, se cubre con las guardadas. Si no alcanzan, esa persona queda primera en el siguiente lote, si quiere.
- Lo que sale bien y no tiene dueño dispara los avisos pedidos.
- El dibujo del lote depende del oficio. Cerámica: un horno con 40 lugares. Otros: una repisa.

### 5.9 3D y realidad aumentada

- El 3D sale de fotos de la pieza real, con fotogrametría, hecho por el equipo fuera de la app. No se genera con IA. Etiqueta: "Escaneo de la pieza real" o "Modelo de ejemplo hecho por el equipo".
- `@google/model-viewer` 4.4.0 con `ar`, `ar-scale="fixed"` y `ar-modes="scene-viewer webxr quick-look"`.
- GLB en metros, base en y = 0, menos de 10 MB, texturas JPG o PNG de 2048 px, sin Draco, Meshopt, WebP ni KTX2. Se ajusta con `scripts/ajustar-glb.ts` (`@gltf-transform/core` y `functions` 4.5.1, `sharp` 0.35.6) y se sube al repo como archivo estático.
- **Compuerta:** si al cerrar la Fase 0 la realidad aumentada no abre en un Android y en un iPhone, se queda solo el 3D giratorio.
- La cámara la maneja el celular. La app no recibe imágenes de la casa, y lo dice.

## 6. Datos y contratos

### 6.1 Contrato de IA: componentes, escenas y pasos (`shared/contratos/proceso.ts`)

Probado con `zod` 4.6.7 y los dos ejemplos de abajo.

```ts
import { z } from "zod";

const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(40);
const Color = z.string().regex(/^#[0-9a-f]{6}$/);

// Un componente es un dibujo de pixeles en datos: nunca SVG, HTML ni código.
export const Componente = z.object({
  slug: Slug,
  tipo: z.enum(["fondo", "persona", "herramienta", "objeto", "efecto"]),
  descripcion: z.string().min(5).max(160),
  etiquetas: z.array(Slug).min(1).max(12),
  ancho: z.number().int().min(4).max(176),
  alto: z.number().int().min(4).max(112),
  paleta: z.array(Color).min(1).max(12),
  // Cada cuadro es una lista de renglones. "." = transparente; 0-9 y a-b = color de la paleta.
  cuadros: z.array(z.array(z.string().regex(/^[.0-9ab]+$/))).min(1).max(4),
}).strict().superRefine((c, ctx) => {
  c.cuadros.forEach((q, i) => {
    if (q.length !== c.alto || q.some((r) => r.length !== c.ancho))
      ctx.addIssue({ code: "custom", message: `El cuadro ${i} no mide ${c.ancho}x${c.alto}` });
    for (const p of q.join("")) if (p !== "." && parseInt(p, 12) >= c.paleta.length)
      { ctx.addIssue({ code: "custom", message: `Color ${p} fuera de la paleta` }); break; }
  });
});

const Movimiento = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("fijo") }).strict(),
  z.object({ tipo: z.literal("cuadros"), fps: z.number().int().min(1).max(10) }).strict(),
  z.object({ tipo: z.enum(["sube-baja", "lado-a-lado"]), amplitud: z.number().int().min(1).max(24),
             periodoMs: z.number().int().min(300).max(8000) }).strict(),
]);

export const Escena = z.object({
  version: z.literal(1),
  fondo: Slug,
  capas: z.array(z.object({
    componente: Slug, x: z.number().int().min(0).max(175), y: z.number().int().min(0).max(111),
    movimiento: Movimiento,
  }).strict()).max(8),
  // La pieza sale de su propio 3D o foto; aquí solo se dice cómo se ve en este paso.
  pieza: z.object({
    aspecto: z.enum(["oculta", "materia-prima", "silueta", "sin-color", "color-real"]),
    x: z.number().int().min(0).max(175), y: z.number().int().min(0).max(111),
    copias: z.number().int().min(1).max(6),
  }).strict(),
  luz: z.enum(["interior", "dia", "noche", "fuego"]),
  faltantes: z.array(z.object({
    slug: Slug, tipo: z.enum(["herramienta", "objeto", "efecto"]),
    descripcion: z.string().min(5).max(160), sustituto: Slug,
  }).strict()).max(2),
}).strict();

export const Paso = z.object({
  id: Slug, titulo: z.string().min(2).max(40), cita: z.string().min(3).max(280),
  duracionDicha: z.string().max(40).nullable(), reservado: z.boolean(), escena: Escena,
}).strict();
export const Proceso = z.object({ pasos: z.array(Paso).min(2).max(14) }).strict();
```

Reglas que el esquema no cubre y el servidor sí comprueba: cada `componente`, `fondo` y `sustituto` existe y está aprobado; los pasos no repiten `id`; y cada `cita` está en el relato.

**Ejemplo de componente dibujado (`demo/tina-de-esmalte.json`):**

```json
{
  "slug": "tina-de-esmalte",
  "tipo": "objeto",
  "descripcion": "Tina baja de madera llena de esmalte blanco",
  "etiquetas": ["ceramica", "esmaltar", "liquido", "tina"],
  "ancho": 20,
  "alto": 11,
  "paleta": ["#5b3a24", "#8a5a36", "#b17a4b", "#f4f1e8", "#d9d4c5", "#6f7780"],
  "cuadros": [
    [
      "...00000000000000...",
      ".003333333333333300.",
      "03333344333333333330",
      "03333333333334433330",
      "00033333333333333000",
      "01200000000000000210",
      "01221122112211221210",
      "05555555555555555550",
      ".012211221122112210.",
      ".055555555555555550.",
      "..0000000000000000.."
    ],
    [
      "...00000000000000...",
      ".003333333333333300.",
      "03333333333443333330",
      "03344333333333333330",
      "00033333333333333000",
      "01200000000000000210",
      "01221122112211221210",
      "05555555555555555550",
      ".012211221122112210.",
      ".055555555555555550.",
      "..0000000000000000.."
    ]
  ]
}
```

**Ejemplo de paso con un faltante:**

```json
{
  "id": "esmaltar",
  "titulo": "Baño de esmalte",
  "cita": "ya quemada la meto al esmalte blanco",
  "duracionDicha": null,
  "reservado": false,
  "escena": {
    "version": 1,
    "fondo": "taller-interior",
    "capas": [
      { "componente": "persona-de-pie", "x": 40, "y": 38, "movimiento": { "tipo": "cuadros", "fps": 4 } },
      { "componente": "cubeta", "x": 92, "y": 74, "movimiento": { "tipo": "fijo" } }
    ],
    "pieza": { "aspecto": "sin-color", "x": 100, "y": 52, "copias": 1 },
    "luz": "interior",
    "faltantes": [
      {
        "slug": "tina-de-esmalte",
        "tipo": "objeto",
        "descripcion": "Tina baja de madera llena de esmalte blanco",
        "sustituto": "cubeta"
      }
    ]
  }
}
```

### 6.2 Reglas puras (`shared/reglas/`)

Probadas. Son el punto de partida, con sus pruebas al lado.

```ts
const plano = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const citaExiste = (cita: string, relato: string) =>
  plano(cita).length > 0 && ` ${plano(relato)} `.includes(` ${plano(cita)} `);

export type EventoPaso = { id: number; pasoId: string; tipo: "empezo" | "termino" | "anulado"; anulaId?: number; ocurrioEn: Date };

// El punto en el que va la pieza sale solo de lo que confirmó el taller. El reloj nunca avanza un paso.
export function puntoActual(pasos: string[], eventos: EventoPaso[]) {
  const anulados = new Set(eventos.filter((e) => e.tipo === "anulado").map((e) => e.anulaId));
  const ultimo = eventos.filter((e) => e.tipo !== "anulado" && !anulados.has(e.id)).sort((a, b) => a.id - b.id).at(-1);
  if (!ultimo) return { estado: "por-empezar" as const, indice: -1, desde: null };
  const indice = pasos.indexOf(ultimo.pasoId);
  if (indice < 0) throw new Error("El evento apunta a un paso que no es de este proceso");
  if (ultimo.tipo === "empezo") return { estado: "en-curso" as const, indice, desde: ultimo.ocurrioEn };
  return { estado: indice === pasos.length - 1 ? ("lista" as const) : ("en-pausa" as const), indice, desde: ultimo.ocurrioEn };
}

export function cuentas(costoLote: number, libresPorPieza: number[]) {
  const suma = libresPorPieza.reduce((a, b) => a + b, 0);
  return { sePaga: suma >= costoLote, libre: suma - costoLote };
}
```

### 6.3 Tablas (MySQL 8, InnoDB, utf8mb4)

| Tabla | Campos clave | Notas |
|---|---|---|
| `espacios` | id, clave, tipo (`presentacion`, `visita`), creado_en | Cada visita recibe su copia de la demo. Se borra a las 48 horas |
| `talleres` | id, espacio_id, nombre, oficio, localidad, clave_maestro, ficticio | La clave abre "Mi taller" |
| `piezas` | id, taller_id, nombre, color, precio, libre_por_pieza, altura_cm, existencias, foto, glb, etiqueta_modelo, estado | `libre_por_pieza` es privado |
| `procesos` | id, pieza_id, version, relato, estado (`generando`, `borrador`, `aprobado`) | Aprobado no se edita: se crea otra versión |
| `pasos` | id, proceso_id, orden, slug, titulo, cita, duracion_dicha, reservado, escena (JSON) | |
| `preguntas` | id, proceso_id, texto, fuente_titulo, fuente_url, respuesta, estado | Salen del MCP o de datos que faltan |
| `componentes` | id, slug, tipo, etiquetas (JSON), datos (JSON), origen (`base`, `ia`), estado, espacio_id (vacío si es común) | Único por espacio y slug |
| `trabajos` | id, tipo, entrada (JSON), estado, intentos, tomado_hasta, error, llave_unica | Cola en la base de datos |
| `lotes` | id, taller_id, pieza_id, proceso_id, lugares, guardados_puesto, guardados_rotura, costo, paso_limite, estado | `costo` es privado |
| `eventos_paso` | id, lote_id, paso_id, tipo, anula_id, ocurrio_en, registrado_en, foto | Solo se agregan |
| `clientes` | id, espacio_id, apodo, clave_privada | Solo apodo. Sin nombre real, correo ni teléfono |
| `apartados` | id, lote_id, cliente_id, turno, estado (`en-fila`, `apartado`, `confirmado`, `cancelado`, `entregado`), resultado | Un renglón por pieza |
| `avisos_pedidos` | id, cliente_id, pieza_id, estado | |
| `avisos` | id, cliente_id, texto, pieza_id, creado_en, leido_en | |
| `llamadas_ia` | id, uso, modelo, ms, tokens, valido, creado_en | Para decir cuánto tarda y cuesta de verdad |

### 6.4 API

| Método y ruta | Quién | Devuelve |
|---|---|---|
| `POST /api/espacios` | todos | Copia de la demo y sus claves |
| `POST /api/procesos` | maestro | `202` con id. Entrada: relato o audio |
| `GET /api/procesos/:id` | maestro | Pasos, escenas, preguntas y avance de los trabajos |
| `PATCH /api/procesos/:id/pasos/:pasoId` | maestro | Corregir, reordenar, reservar o quitar |
| `POST /api/procesos/:id/aprobar` | maestro | Congela la versión |
| `POST /api/preguntas/:id/respuesta` | maestro | Guarda la respuesta |
| `POST /api/componentes/:id/decision` | maestro | Aprobar o descartar |
| `GET /api/piezas/:id` | público | Pieza, proceso aprobado, lote abierto. Sin datos privados |
| `POST /api/lotes` | maestro | Lote abierto |
| `GET /api/lotes/:id` | público | Lugares y punto actual. Con clave de maestro, también las cuentas |
| `POST /api/lotes/:id/interpretar` | maestro | Voz o texto → paso propuesto. No cambia nada |
| `POST /api/lotes/:id/eventos` | maestro | Registra el avance confirmado |
| `POST /api/apartados` · `DELETE /api/apartados/:id` | cliente | Lugar o turno en la fila |
| `POST /api/apartados/:id/confirmar` | cliente | |
| `POST /api/avisos-pedidos` | cliente | |
| `GET /api/mi-pieza/:clave` | cliente | Punto actual, línea de pasos y avisos |

- Errores siempre con la misma forma: `{ "error": { "codigo", "mensaje" } }`. El mensaje está en español y dice qué hacer.
- `POST` de apartados y eventos acepta `Idempotency-Key`: dos toques no crean dos registros.
- La pantalla consulta cada 3 segundos solo si la pestaña está visible, con `ETag` y respuesta `304`.
- Las respuestas públicas se arman con una lista de campos permitidos, no quitando los privados.

## 7. IA y servicios externos (cada uno = spike de 30 minutos + respuesta grabada)

| Uso | Modelo o API [Por validar] | Llave | Si falla |
|---|---|---|---|
| Transcribir la nota de voz | El proveedor que ya usa el equipo | Humano 1 | Se escribe el texto |
| Extraer pasos con su frase | Modelo de texto con salida estructurada | Humano 1 | Se agregan pasos a mano |
| Dirigir escenas | El mismo | Humano 1 | Escena por defecto con `herramienta-generica` |
| Dibujar componentes | El más capaz con salida estructurada | Humano 1 | Se queda el sustituto |
| Revisar el dibujo | Modelo con visión | Humano 1 | Pasa directo a revisión humana |
| Reconocer el paso que avisó | Modelo rápido; elige de la lista de pasos | Humano 1 | Botones |
| Fuentes del oficio | MCP de Tavily, `tavily_search` | Humano 2 | Sin preguntas; el flujo sigue |

- Los nombres de modelo viven en un solo archivo, `server/src/ia/modelos.ts`, y un spike comprueba que existan.
- Cada uso tiene una interfaz y un Fake con la respuesta grabada. Las pruebas no llaman a la red.
- Los prompts viven en `server/src/ia/prompts/`, uno por uso, con versión.
- Con `DEMO_MODE` apagado, un relato nuevo produce su propio proceso. Si se usa una grabación, la pantalla lo dice.

## 8. Rúbrica → evidencia

| Criterio | Puntos | Qué lo prueba |
|---|--:|---|
| Solución y funcionalidad | 25 | El flujo completo desde dos equipos. El jurado avanza un paso y lo ve cambiar en el otro |
| Problema y usuario | 20 | Cerámica en Dolores Hidalgo, §1.1 con fuentes y el relato de la maestra |
| Experiencia de usuario | 15 | La maestra termina con voz y botones. Celular primero, contraste AA, teclado y movimiento reducido |
| Uso responsable de IA | 15 | Frase de respaldo por paso, preguntas con fuente, aprobación humana y lo que la IA no dibuja |
| Innovación e impacto | 15 | El proceso en vivo, la biblioteca que crece y el indicador medido |
| Uso de Think4ever | 10 | App dentro de la plataforma, Living Blueprint al día y las dos capturas |
| Elegibilidad | — | MCP externo con función explicada, trabajo de las 24 horas, ficha y formulario completos |

**Indicadores**

1. **Minutos para tener el proceso ilustrado de una pieza**, del relato a la aprobación. Se mide en la app. Se compara con lo que tarda una persona del equipo en hacer una página equivalente a mano, con cronómetro.
2. **Porcentaje de componentes reutilizados** entre la primera y la segunda pieza. Se cuenta.
3. **Piezas con dueño antes de empezar el lote.** Se reporta como prueba con piezas de ejemplo. El "0 de hoy" es un supuesto y así se escribe.

Lo que no se midió se muestra como "no medido", nunca como 0.

## 9. Alcance

**Orden de construcción.** No se empieza un bloque si el anterior no funciona de punta a punta. Con varias personas, 3 y 4 van en paralelo sobre los contratos.

| # | Bloque | Prio | Listo cuando |
|---|---|---|---|
| 0 | Comprobar Think4ever: que corra Node y MySQL, URL pública sin sesión, micrófono, archivo GLB y llamadas salientes. Conectar el MCP y tomar las capturas | P0 | Una página mínima lee y escribe en la base desde otro celular |
| 1 | Contratos, tablas, datos de ejemplo, Fakes y design lock | P0 | `DEMO_MODE=1` muestra la jarra con su proceso grabado |
| 2 | Esqueleto completo: apartar → avanzar un paso → verlo en el otro equipo. Publicado | P0 | Pasan A1 a A4 |
| 3 | Reproductor, biblioteca base y "Mi pieza" | P0 | La jarra recorre sus 7 pasos |
| 4 | Relato → pasos → escenas, con confirmación | P0 | Un relato nuevo produce su propio proceso |
| 5 | Dibujar componentes nuevos y reutilizarlos | P0 | Pasan A8 a A11 |
| 6 | MCP de Tavily y preguntas | P0 | Pasan A12 y A13 |
| 7 | Página de la pieza con 3D | P0 | La jarra gira y sus pixeles se convierten en ella |
| 8 | Landing, ficha de entrega y video | P0 | El jurado entiende la idea en 5 segundos |
| 9 | Realidad aumentada, voz, fotos del día, fila y reconfirmación | P1 | |
| 10 | Segundo oficio (tapete) y panel "Cómo se dibujó" | P1 | |
| 11 | Notificaciones del navegador, audio del maestro en cada paso | P2 | |

**Si falta tiempo, se recorta en este orden:** P2, segundo oficio, realidad aumentada, fila, fotos del día y revisión con visión. **No se recorta:** apartar, avanzar un paso, verlo en vivo, relato a proceso y el MCP.

**Horario (America/Mexico_City)**

| Hora | Meta |
|---|---|
| 19:00 – 19:45 | Bloque 0 y capturas. Al mismo tiempo, conseguir y escanear la pieza |
| 19:45 – 21:30 | Bloques 1 y 2. Publicado a las 21:30 |
| 21:30 – 01:00 | Bloques 3 a 5 |
| 01:00 – 03:30 | Bloques 6 a 8. P1 solo si todo lo anterior pasa |
| 03:30 | Se congelan las funciones |
| 06:00 – 07:30 | Ensayo desde una copia limpia, A1 a A18, video final |
| 07:30 | No se cambia código. Ficha, capturas y Living Blueprint |
| 08:15 | Entrega, hecha por una persona. El margen es para fallas |

Que la gente duerma por turnos. El representante no puede ser quien se quede toda la noche.

**Fuera:** pagos, anticipos, comisiones, envíos, WhatsApp, marketplace, redes sociales, panel de administración, mapa de México, DENUE, sello digital, blockchain, modelos 3D con IA y aplicación nativa.

**Simulado con etiqueta:** taller, maestra, precios, tiempos, capacidad y personas apartadas.

**Ética y datos**

- El relato es del maestro. Decide qué se publica, qué se reserva y puede retirarlo.
- La app pide permiso por separado para publicar el proceso y para usar sus componentes en la biblioteca común.
- En la demo solo se pide un apodo. No se guardan nombres reales, teléfonos, correos ni audios después de transcribir.
- Cada visita trabaja en su copia. "Reiniciar" solo afecta esa copia.
- Un apartado no se llama venta. La app no cobra ni promete fechas.

### 9.1 Stack y estructura

**Node.js + MySQL, la opción "Runs on think4ever".** **[Decidido]** La opción Next.js + Supabase vive en su propia dirección y guarda los datos fuera, así que se descarta por la regla del reto.

- Servidor: Express 5 con TypeScript, que es la base con la que Think4ever configura el proyecto. Un solo proceso entrega la API en `/api` y la interfaz compilada.
- Interfaz: React 19 + Vite + Tailwind 4, sin Bootstrap, con rutas del lado del cliente. El servidor responde `index.html` en cualquier ruta que no sea `/api` ni un archivo.
- El bloque 0 comprueba que Think4ever instale dependencias, compile con `npm run build` y arranque con `npm start`. Si no compila allá, se sube `web/dist` ya compilado. **[Por validar]**
- El kit se instala con `--stack none`, porque no trae una plantilla para Node.js con Vite.

```text
server/src/index.ts                   arranque: API, archivos estáticos y trabajador
server/src/rutas/<f>.ts               una por recurso
server/src/ia/                        modelos, prompts, interfaces y Fakes
server/src/mcp/                       cliente de Tavily y su Fake
server/src/trabajos/                  cola y trabajador
server/src/db/                        conexión, migraciones y consultas
shared/contratos/                     esquemas zod (dueño: tarea de contratos)
shared/reglas/                        funciones puras: citas, punto actual, cuentas
web/src/App.tsx                       estructura y rutas (design lock)
web/src/lib/ui/                       piezas de interfaz (design lock)
web/src/lib/motor/                    reproductor, pixelado y paletas
web/src/features/<f>/                 inicio, pieza, mi-pieza, lote, taller, proceso
web/DESIGN.md                         dirección visual elegida
biblioteca/                           componentes base en JSON
demo/                                 relatos, respuestas grabadas y datos de ejemplo
scripts/                              migrar, sembrar, ajustar-glb, ver-componente
```

- `mysql2` con SQL parametrizado y migraciones numeradas. Sin ORM.
- El trabajador vive en el mismo proceso. Toma trabajos con `FOR UPDATE SKIP LOCKED` y un vencimiento, así un reinicio no pierde nada.
- Variables, solo nombres: `DATABASE_URL`, `IA_API_KEY`, `TAVILY_API_KEY`, `PUBLIC_BASE_URL`, `DEMO_MODE`, `TOPE_GENERACIONES_DIA`.
- `scripts/ver-componente.ts` convierte un componente en PNG. Es la herramienta para revisar dibujos sin abrir la app.

### 9.2 Calidad que se exige

**Código**

- TypeScript estricto. Nada de `any` en contratos, reglas ni motor.
- Las reglas son funciones puras con prueba. La base, la IA y el MCP entran por interfaz.
- Nada de la IA, del MCP ni del navegador se usa sin validar.
- Una integración de punta a punta contra MySQL real para el camino de la demo.
- El reproductor se prueba con imágenes de referencia en tiempos fijos.
- Límite de peticiones en las rutas que llaman a la IA. Archivos: solo imagen y audio, 10 MB como máximo, comprobando el tipo real.

**Producto**

- Un botón principal por pantalla. Lo que cambia algo siempre es un botón, nunca texto libre.
- Toda pantalla tiene sus estados vacío, cargando, error y ejemplo.
- La espera de la generación se ve útil: la escena corre con el sustituto y se nombra lo que se está dibujando.
- Los textos usan palabras del oficio, no de software. "Trabajo", "componente" y "lote JSON" no salen en pantalla.

**Frontend**

- Celular primero: 390 × 844 y 1280 × 720 sin desplazarse para ver el wow.
- Letra de 16 px o más, botones de 48 px o más, contraste AA, foco visible y todo operable con teclado.
- Cada escena tiene texto equivalente: "Paso 3 de 7: secando a la sombra".
- Menos de 200 KB de JavaScript en la carga inicial, sin contar el visor 3D, que se carga al acercarse. **[Por validar]**
- 10 cuadros por segundo estables en un Android de gama media, con una sola escena activa.
- El paso de pixeles a 3D dura menos de 1.2 segundos y se puede omitir.

### 9.3 Riesgos

| Riesgo | Señal | Qué hacemos |
|---|---|---|
| Los dibujos de la IA se ven mal | No se entiende el objeto a 1 metro | Biblioteca base a mano y sustituto. La demo no depende de un dibujo nuevo |
| Think4ever no permite llamadas salientes o procesos en segundo plano | Falla el bloque 0 | Preguntar a la organización de inmediato. El trabajador puede avanzar en cada consulta de la pantalla |
| El maestro no actualiza | "Última noticia" envejece | Un toque, pregunta al vencer el tiempo y honestidad en pantalla |
| Es demasiado para una noche | El bloque 2 no está a las 21:30 | Se quitan P1 y P2 completos |
| El dibujo dice algo falso del oficio | Un paso no coincide con el relato | Frase de respaldo, aprobación y etiqueta "Dibujo del paso" |
| Dos jurados a la vez | Uno afecta al otro | Una copia por visita |

## 10. Datos citables (revisados el 26 de diciembre de 2026)

| Dato | Fuente |
|---|---|
| [1] Artesanías en 2025: 18.9 % del PIB y 31.3 % de los puestos de trabajo del sector cultural | INEGI, Cuenta Satélite de la Cultura 2025: https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/cultura/CSCM2025_RR.pdf |
| [2] 1,118,232 personas artesanas. Con datos de 2018, 456,028 en pobreza moderada y 154,829 en pobreza extrema; juntas, 54.6 %. Problemas del sector según FONART. La auditoría advierte que algunas etiquetas de pobreza no coinciden entre sí | Auditoría Superior de la Federación: https://www.asf.gob.mx/Trans/Informes/IR2021c/Documentos/Auditorias/2021_0127_a.pdf |
| [3] Mostrar el trabajo que ocurre durante la espera puede aumentar el valor percibido. Son experimentos con servicios en línea, no con artesanías | Buell y Norton, 2011, Management Science 57(9): https://doi.org/10.1287/mnsc.1110.1376 |
| [4] Talavera: proceso de al menos seis meses, secado de uno a seis meses en cuartos sin ventilación, primera quema, esmalte, pintura y segunda quema | BUAP, revista Elementos: https://elementos.buap.mx/directus/storage/uploads//00000005932.pdf |
| [5] Servidor MCP de Tavily | https://docs.tavily.com/documentation/mcp |

No usar la cifra "58.7 % vive en pobreza" ni "ganan de 5 a 7 mil pesos" de versiones anteriores: no tenemos la fuente.

## 11. Criterios de aceptación

**En vivo**

- A1. Alguien aparta desde otro equipo y su pieza aparece en el lote en menos de 5 segundos, sin recargar.
- A2. El maestro confirma un paso y "Mi pieza" cambia en el otro equipo en menos de 5 segundos.
- A3. Sin avisos del taller, la pieza no avanza aunque pase el tiempo. La pantalla dice de cuándo es la última noticia.
- A4. Anular un avance regresa la pieza al paso anterior y el historial se conserva.
- A5. Con 6 jarras apartadas la app dice que el lote ya se paga; con 5, no. Con 14, dice 1,600 libres.
- A6. Con un solo lugar libre, dos personas que apartan al mismo tiempo no se lo quedan las dos.

**Generación**

- A7. Un paso cuya frase no está en el relato no se guarda.
- A8. Un relato con una herramienta que no existe en la biblioteca muestra la escena completa con su sustituto antes de terminar el dibujo.
- A9. Al aprobar el dibujo, reemplaza al sustituto sin recargar.
- A10. Un segundo relato que necesita la misma herramienta la reutiliza y no llama a la IA que dibuja.
- A11. Un componente mal medido, con otro color o con campos de más se rechaza y la página sigue completa.

**MCP e IA**

- A12. Una fuente que menciona un paso que el maestro no dijo produce una pregunta con enlace, no un paso.
- A13. Con el MCP o la IA apagados, el flujo se completa a mano.
- A14. Si la IA no reconoce el paso que avisó el maestro, pregunta y no cambia nada.

**Privacidad y acceso**

- A15. Lo que le queda por pieza y el costo del lote no aparecen en la respuesta de red del cliente.
- A16. El enlace abre en ventana privada, sin sesión, y deja recorrer los dos lados.
- A17. Dos visitas a la vez no se afectan, y "Reiniciar" solo borra la propia.
- A18. Con movimiento reducido no hay animación automática y los pasos se recorren con botones.

## 12. Pitch

**30 segundos.** "Mi mamá veía algo en un pueblo, volvía meses después y ya no había. Y si lo encargas, no sabes nada hasta que llega. Con ArtesanIA apartas tu jarra antes de que exista y entras cualquier día a ver en qué va: hoy se está secando, mañana entra al horno. La maestra solo manda una nota de voz. Y ella, que antes producía adivinando, ahora sabe para quién es cada pieza."

Pedido: Aparta tu jarra y mira en qué va.

**Video de 2 minutos**

1. 0:00 La historia de la mamá.
2. 0:15 Dos pantallas. La maestra dice "ya metí las jarras al horno" y la jarra entra al fuego en el celular de Carmen.
3. 0:40 Carmen aparta, el lote se llena y la app dice que ya se paga.
4. 1:00 Cómo se hizo: el relato se vuelve pasos, una fuente genera una pregunta y se dibuja una herramienta nueva.
5. 1:30 La jarra de pixeles se convierte en la real.
6. 1:45 El dato del INEGI y el cierre: "El trabajo siempre estuvo ahí. Ahora se ve".

## 13. Por confirmar

| Qué | Con quién | Mientras tanto |
|---|---|---|
| Que Tavily cuente como MCP externo y si debe usarlo la app en funcionamiento | Organización | Lo usa la app |
| Que Think4ever compile React con Vite, permita llamadas salientes y mantenga un proceso continuo | Bloque 0 | No escribir funciones antes de saberlo |
| Orden, tiempos, capacidad y costo reales | Una persona alfarera de Dolores Hidalgo | Todo dice "Ejemplo ficticio" |
| Cuántas personas somos y quién entrega | Equipo | `/uak-setup` lo pregunta |
| Proveedor y modelos de IA | Humano 1 | Fakes |
