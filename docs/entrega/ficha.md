# Ficha de entrega · ArtesanIA

> Lista para copiar al formulario. **PENDIENTE** marca lo que solo una persona puede completar.

| Campo | Texto |
|---|---|
| Nombre | ArtesanIA · *Mira cómo nace tu pieza* |
| Equipo | UPIIXIA |
| Oficio | Cerámica mayólica |
| Localidad | Dolores Hidalgo, Guanajuato |
| Enlace funcional | https://cell-ssm-use1-0005.us.portal.think4ever.com/project-08ba66a2c5/8473b20fea/ |
| Repositorio | https://github.com/upiixia/artesanIA |
| Video | https://youtu.be/d5GA6bPa4gQ · Copia en el repositorio: [`docs/plan-b/artesania-demo.mp4`](../plan-b/artesania-demo.mp4) (85 s) |
| Capturas del MCP de Think4ever | PENDIENTE: `claude mcp list` y `/mcp`, en PNG, JPG o WebP y sin el token a la vista |

## Problema

Quien visita un taller y no encuentra la pieza que quería se va, y no vuelve. Si la encarga, espera sin saber nada. La maestra produce sin saber para quién, y pone material y semanas de trabajo antes de vender. Como nadie ve las horas ni los pasos, la pieza se compara por precio contra algo hecho en fábrica.

- En 2025 las artesanías dieron 31.3 % de los puestos de trabajo del sector cultural, pero 18.9 % de su PIB [1].
- El diagnóstico de FONART registró 1,118,232 personas artesanas. Con datos de 2018, 54.6 % estaba en pobreza moderada o extrema [2].
- En la talavera tradicional el proceso toma al menos seis meses, y solo el secado va de uno a seis [4]. Hoy ese tiempo es silencio para quien compra.

## Personas usuarias

- **Maestra artesana** que va a empezar un lote y quiere saber cuántas piezas ya tienen dueño.
- **Cliente** que quiere una pieza que hoy no está hecha y quiere saber que de verdad la están haciendo.

La maestra Elena, Carmen y el Taller Barro Vivo son ficticios. La app los marca como "Ejemplo ficticio".

## Solución

1. La maestra cuenta cómo hace la pieza. El relato se separa en pasos y cada paso conserva la frase que ella dijo.
2. El cliente aparta un lugar en el siguiente lote, antes de que la pieza exista.
3. La maestra avisa un paso y confirma. La pieza cambia de paso en el celular de quien la apartó. Nunca avanza sola con el reloj.

## Aporte de la IA

La IA propone datos; el código los revisa, los guarda y los dibuja.

- Separa el relato en pasos. Un paso cuya frase no está en el relato no se guarda: se convierte en pregunta.
- Elige la escena de cada paso con una biblioteca de dibujos y propone los que faltan. Una persona los aprueba.
- Reconoce qué paso avisó la maestra. Si no lo reconoce, pregunta y no cambia nada. El aviso por voz todavía no tiene modelo: responde con la grabación.

**Lo que la IA no hace:** no entrega código, SVG ni HTML para dibujar; no crea rostros ni símbolos; no agrega técnicas ni orígenes; no avanza un paso. Sin IA, el flujo se completa a mano.

En la demostración con `DEMO_MODE=1` las respuestas de IA son grabadas y la pantalla lo dice.

## Integración MCP

- **MCP externo: Tavily** [5]. El servidor busca fuentes públicas sobre el oficio y las compara con el relato. De ahí salen, como máximo, tres preguntas para la maestra, cada una con su enlace. Una fuente nunca agrega un paso. Si Tavily falla, no hay preguntas y el flujo sigue.
- **MCP de Think4ever:** conecta el agente de código al proyecto. PENDIENTE: conectarlo y tomar las dos capturas.

## Indicadores

| Indicador | Resultado | Cómo se mide |
|---|---|---|
| Dibujos reutilizados entre la primera pieza (jarra) y la segunda (tapete) | **69 %** (9 de 13) | Contado por `demo/tapete/contar.ts`. Los pasos y las escenas de los dos ejemplos los escribió el equipo; no salieron de un modelo real |
| Minutos del relato al proceso ilustrado y aprobado | no medido | Falta cronometrarlo con la IA real y compararlo con hacer una página a mano |
| Piezas con dueño antes de empezar el lote | no medido | La demostración abre con 2 de 32 lugares para apartar (40 lugares, 8 guardados), que son datos de ejemplo |

**Lo que no afirmamos:** que suba las ventas, que saque a alguien de la pobreza ni que certifique autenticidad.

## Fuentes

1. INEGI, Cuenta Satélite de la Cultura 2025: https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/cultura/CSCM2025_RR.pdf
2. Auditoría Superior de la Federación: https://www.asf.gob.mx/Trans/Informes/IR2021c/Documentos/Auditorias/2021_0127_a.pdf. La auditoría advierte que algunas etiquetas de pobreza no coinciden entre sí.
3. Buell y Norton, 2011, Management Science 57(9): https://doi.org/10.1287/mnsc.1110.1376. Mostrar el trabajo durante la espera puede aumentar el valor percibido; son experimentos con servicios en línea, no con artesanías.
4. BUAP, revista Elementos: https://elementos.buap.mx/directus/storage/uploads//00000005932.pdf
5. Servidor MCP de Tavily: https://docs.tavily.com/documentation/mcp

## Lo que hace una persona antes de las 9:00

- [ ] Presionar **Update** en Think4ever y abrir la dirección en una ventana privada
- [ ] Repetir [criterios.md](criterios.md) en la dirección pública
- [ ] Conectar el MCP de Think4ever y tomar las 2 capturas
- [ ] Poner el Living Blueprint al día
- [x] Grabar y subir el video ([guion](../plan-b/guion-video.md))
- [ ] Cada integrante acepta la licencia de exhibición
- [ ] Enviar el formulario
