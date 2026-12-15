# Game Night Rankings
Vite + React + TypeScript. State lives in localStorage (no backend).

    npm install
    npm run dev       # develop
    npm run build     # type-check + production build
    npm run images    # re-fetch cover art (needs scripts/games-source.json; Wikipedia is rate limited)

- Game data: `src/data/games.json` (generated from `scripts/games-source.mjs`).
- Cover art: `public/art/{id}.jpg` (600x800). Games without one get a generated title card.
- Fix any art in-app with **Upload image** on the game card (stored in localStorage).
- `scripts/report.txt` lists matched/fallback/needs-review games. `scripts/e2e*.mjs` are browser smoke tests (Edge + puppeteer-core).
