# ArtesanIA

*Watch your piece being made.*

An artisan tells how a piece is made. ArtesanIA turns that story into a pixel-art process, step by step. A customer reserves a piece from the next batch before it exists, and watches it advance when the workshop confirms each step.

Built by team UPIIXIA in 24 hours for Hack4thon México (Raíces Digitales challenge), December 26 and 27, 2026.

- **Live app:** https://cell-ssm-use1-0005.us.portal.think4ever.com/project-08ba66a2c5/8473b20fea/
- **Submission sheet (Spanish):** [docs/entrega/ficha.md](docs/entrega/ficha.md)
- **Acceptance criteria and evidence (Spanish):** [docs/entrega/criterios.md](docs/entrega/criterios.md)

## Try it in two minutes

1. Open the home page and press **Soy la maestra (demostración)**. You get your own copy of the demo, with its own keys, for 48 hours. No account is needed.
2. Open **Mi pieza de Lupita** in a phone or a private window: this is what the customer sees.
3. Open **Mi taller** with the workshop key, press **Marcar como terminado** and then **Empezar siguiente paso**.
4. The customer's piece changes step without reloading.

The workshop, the artisan and the customers are fictional and labelled "Ejemplo ficticio".

## Run it locally

You need Node 20 or later and MySQL 8.

```bash
npm ci
npm run build
DATABASE_URL=mysql://USER:PASSWORD@HOST:3306/DATABASE npm start
```

Open http://localhost:3000. When it starts, the server creates its tables and loads the base library of drawings. Without `DATABASE_URL` it still starts, and the data routes answer 503 ("Falta la variable DATABASE_URL").

| Variable | What it does |
|---|---|
| `DATABASE_URL` | MySQL connection |
| `PORT` | HTTP port, 3000 by default |
| `IA_API_KEY` | Turns on the real AI. Without it, the app answers with recordings |
| `TAVILY_API_KEY` | Turns on the real source search. Without it, the app uses recorded sources |
| `DEMO_MODE=1` | Uses recordings for the AI and the sources, even when keys are set |
| `TOPE_GENERACIONES_DIA` | New drawings the AI may make per day. Default 40 |

Recorded answers are labelled "Respuesta grabada" on screen.

Run the unit tests (no network, no database):

```bash
npx tsx --test $(git ls-files '*.test.ts' | grep -v '\.int\.test\.ts$')
```

The two-person browser walkthrough (`e2e/recorrido.py`) is on branch `feat/art-037` and is not in `main` yet.

## How it works

One Node process serves the compiled UI and the API. Data lives in MySQL.

- **AI proposes data; code decides and draws.** The model returns JSON that must pass a schema. It never returns code, SVG or HTML.
- **Every step keeps the artisan's own words.** A step whose quote is not in the story is dropped and becomes a question.
- **A piece never advances with the clock.** Its step comes only from events the workshop confirmed. A mistake is undone with a new event, so the history stays.
- **Two people cannot take the last place.** Reservations lock the batch in the database.
- **Private numbers stay private.** Cost and margin never appear in a customer's response.

## AI, services and libraries

| What | Used for |
|---|---|
| Claude (Anthropic), through `@anthropic-ai/sdk` | In the app: splitting the story into steps, choosing scenes, proposing and checking missing drawings, recognizing the step the artisan reported, and writing questions |
| Tavily, through its MCP server and `@modelcontextprotocol/sdk` | In the app: finding public sources about the craft. Sources only produce questions for the artisan, never steps |
| Claude Code and the UPIIXIA Agentic Kit | Development: AI agents wrote and reviewed most of the code under the team's direction. The kit existed before the event; the product was built during it |
| React, React Router, Vite, Tailwind CSS, TypeScript | User interface and build |
| Express, mysql2, zod | API, database access and validation |
| `@google/model-viewer` | 3D view. Not active yet: no 3D model file is in the repo, so the page shows the pixel drawing. "See it at home" (AR) is not working yet |
| DM Serif Display and Albert Sans (Google Fonts) | Typography |

The app was tested with recorded AI answers. A run with a real model has **not been measured** yet. Voice notes are not connected to a model yet: Claude does not receive audio, so voice requests get the recorded answer.

## What we do not claim

ArtesanIA does not claim to raise sales, lift anyone out of poverty or certify authenticity. Numbers and their sources are in the submission sheet. Anything we did not measure says "no medido".
