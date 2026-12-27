<div align="center">

# ArtesanIA

**Watch your piece being made.**

A handmade jug takes weeks. The buyer sees none of it.<br>
ArtesanIA turns the artisan's own story into a pixel-art process, and the customer who reserved a piece follows it live.

<a href="https://cell-ssm-use1-0005.us.portal.think4ever.com/project-08ba66a2c5/8473b20fea/"><img src="docs/img/portada.png" alt="ArtesanIA home page: a pixel-art pottery workshop and two ways in, as a customer or as the artisan" width="860"></a>

### [Open the live app](https://cell-ssm-use1-0005.us.portal.think4ever.com/project-08ba66a2c5/8473b20fea/) &nbsp;|&nbsp; [Watch the video (1:25)](https://youtu.be/d5GA6bPa4gQ)

Built by team **UPIIXIA** in 24 hours for **Hack4thon México**, Raíces Digitales challenge, December 26 and 27, 2026.

</div>

## The moment that matters

The artisan confirms that the first firing has started. On Carmen's phone, her jug enters the kiln.

<p align="center"><img src="docs/img/en-vivo.gif" alt="Left: the artisan confirms two steps. Right: the customer's phone changes from the drying jugs to the kiln" width="860"></p>

No page reload, and no timer pretending to work: **a piece only advances when the workshop says so.**

## Why it matters

In 2025, crafts gave **31.3 %** of the jobs in Mexico's culture sector, but only **18.9 %** of its GDP ([INEGI](https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/cultura/CSCM2025_RR.pdf)). When nobody sees the hours, a handmade piece is compared by price with a factory one.

- **The artisan** pays for clay and weeks of work before knowing who will buy.
- **The customer** orders a piece and hears nothing until it arrives.

## How it works

<table>
<tr>
<td width="55%"><img src="docs/img/pasos.png" alt="The story split into steps, each with a drawing and the artisan's quote"></td>
<td>

### 1. She tells it

The artisan explains how she makes the piece. AI splits the story into steps, and **every step keeps the sentence she said**. She corrects and approves.

</td>
</tr>
<tr>
<td><img src="docs/img/lote.png" alt="The next batch drawn as a kiln with 40 places, two of them reserved"></td>
<td>

### 2. You reserve it

A customer takes a place in the next batch before the piece exists, with just a nickname. The artisan already knows who she is working for.

</td>
</tr>
<tr>
<td><img src="docs/img/tapete.png" alt="The same engine showing how a wool rug is made"></td>
<td>

### 3. It works for other crafts

The same engine draws a wool rug. Of its 13 drawings, **9 were already made for the jug**.

</td>
</tr>
</table>

## Try it in two minutes

No account needed. You get your own copy of the demo for 48 hours.

1. Open the [live app](https://cell-ssm-use1-0005.us.portal.think4ever.com/project-08ba66a2c5/8473b20fea/) and press **Ver la jarra**. Type a nickname and press **Apartar**.
2. In a second tab of the same browser, open the app again and press **Soy la maestra (demostración)**. Press **Copiar clave**, open **Mi taller**, paste the key and press **Entrar**.
3. Press **Marcar como terminado**, then **Empezar siguiente paso**, and confirm both.
4. Go back to the first tab: your jug is in the kiln.

The workshop, the artisan and the customers are fictional, labelled "Ejemplo ficticio" on screen.

## What the AI may and may not do

**The AI proposes data. Code checks it, and a person approves it.**

| The AI does | The AI never does |
|---|---|
| Splits the story into steps, each with its quote | Adds a step the artisan did not tell: it becomes a question |
| Picks a scene for each step and proposes missing drawings | Publishes a new drawing without the artisan's approval |
| Recognizes which step the artisan reported | Advances a piece |
| Turns public sources, found through Tavily's MCP server, into questions | Adds techniques or origins taken from a source |

```mermaid
flowchart LR
    A[Artisan's story] --> B[AI proposes steps]
    B --> C{Quote is in<br/>the story?}
    C -- no --> D[Question for<br/>the artisan]
    D --> A
    C -- yes --> E[Artisan approves]
    E --> F[Customer reserves]
    F --> G[Workshop confirms<br/>each step]
    G --> H[The piece changes on<br/>the customer's phone]
```

Three more rules the code enforces:

- **History stays.** A mistake is undone with a new event, never erased.
- **Two people cannot take the last place.** Reservations lock the batch in the database.
- **Private numbers stay private.** Cost and margin never appear in a customer's response.

## Run it locally

You need Node 20 or later and MySQL 8.

```bash
npm ci
npm run build
DATABASE_URL=mysql://USER:PASSWORD@HOST:3306/DATABASE npm start
```

Open http://localhost:3000. On start, the server creates its tables and loads the base library of drawings. No AI key is needed: the app answers with recordings, labelled "Respuesta grabada" on screen.

<details>
<summary><b>Settings</b></summary>

| Variable | What it does |
|---|---|
| `DATABASE_URL` | MySQL connection. Without it the server starts, but the data routes answer 503 |
| `PORT` | HTTP port, 3000 by default |
| `IA_API_KEY` | Turns on the real AI |
| `TAVILY_API_KEY` | Turns on the real source search |
| `DEMO_MODE=1` | Uses recordings for the AI and the sources, even when keys are set |
| `TOPE_GENERACIONES_DIA` | New drawings the AI may make per day, 40 by default |

</details>

<details>
<summary><b>Tests</b></summary>

Unit tests, with no network and no database:

```bash
npx tsx --test $(git ls-files '*.test.ts' | grep -v '\.int\.test\.ts$')
```

The walkthrough in a real browser, with two people at once. It needs Python with Playwright and a MySQL database:

```bash
DATABASE_URL=mysql://USER:PASSWORD@HOST:3306/DATABASE python3 e2e/recorrido.py
```

</details>

## Built with

One Node process serves the compiled interface and the API. Data lives in MySQL.

| What | Used for |
|---|---|
| React, React Router, Vite, Tailwind CSS, TypeScript | Interface and build |
| Express, mysql2, zod | API, database access and validation |
| Claude (Anthropic), through `@anthropic-ai/sdk` | Steps, scenes, missing drawings and questions |
| Tavily, through its MCP server and `@modelcontextprotocol/sdk` | Public sources about the craft |
| Think4ever | Hosting, database and project blueprint |
| Claude Code and the UPIIXIA Agentic Kit | Development: AI agents wrote and reviewed most of the code under the team's direction. The kit existed before the event; the product was built during it |
| Fredoka and Albert Sans (Google Fonts) | Typography |
| ElevenLabs | Voice of the video |

## What is not ready

- The app was tested with recorded AI answers. A run with a real model has **not been measured** yet.
- Voice notes are not connected to a model: they get the recorded answer.
- There is no 3D model yet. `@google/model-viewer` is included, but the page shows the pixel drawing.
- We do not claim that ArtesanIA raises sales, lifts anyone out of poverty or certifies authenticity.

## Learn more

[Submission sheet](docs/entrega/ficha.md) and [acceptance criteria with evidence](docs/entrega/criterios.md), both in Spanish.
