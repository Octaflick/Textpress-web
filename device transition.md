# Device Transition Handoff (`textpress-web`)

Use this file alongside [agent.md](./agent.md) and [testing.md](./testing.md) to run, verify, or extend the project on any device.

## Project Status
All **12 build steps** in [agent.md](./agent.md) are implemented and verified with automated tests (`npm test`) and production bundling (`npm run build`).

---

## Key Architectural Decisions
1. **Express MVC + React Hybrid (React inside `views/`):**
   - Server-rendered **Express 5 + React 19 SSR & hydration + Vite + Tailwind CSS v4** (`models/`, `views/`, `controllers/`, `routes/`, `workers/`, `prisma/`).
   - Express routes (`routes/homeRoutes.js`) and controllers (`controllers/homeController.js`) serve `/`, `/decompress`, `/docs`, and `/about` via `views/renderView.js`.
   - In development (`npm run dev`), Express runs Vite in middleware mode on one port (`3000`). In production (`npm run build` then `npm start`), Express serves `dist/client/` and renders `dist/server/entry-server.js`.
2. **Per-Job Worker Threads & Guards:**
   - Every `/api/compress` and `/api/decompress` job runs in a fresh `node:worker_threads` worker (`workers/workerRunner.js` + `workers/textpressWorker.js`) and terminates on completion or after `90s` (`504 TIMEOUT`).
   - `WORKER_COUNT` (default `2`) caps concurrent workers (`503 BUSY` at capacity) and refuses invalid startup values.
   - `models/textpressOperations.js` enforces empty-file rejection, 25 MB limit, `isUtf8(buffer)`, `NEGATIVE-RATIO` (checked before round-trip verification), byte-for-byte `VERIFY_FAILED`, and ZPCM header + UTF-8/size checks on decompress.
3. **Resilient Usage Stats (Prisma 6 + Docker Compose):**
   - `prisma/schema.prisma` defines the `Operation` model (`Kind`, `Format`, `inputBytes`, `outputBytes`, `durationMs`, `success`, `errorCode`) with initial SQL migration in `prisma/migrations/0001_init/`.
   - `models/statsModel.js` writes one row per job with a 750ms cap and swallows DB failures so a stopped/missing PostgreSQL instance never breaks compression or decompression.
4. **UI & Design:**
   - Self-hosted `Bricolage Grotesque Variable` and `Instrument Sans Variable` via Tailwind `@theme` tokens (`views/styles/app.css`).
   - `ToolCard.jsx` implements all 6 in-place card states using real `XMLHttpRequest` upload progress, binary `Blob` downloads, `Cancel` aborting, `aria-live="polite"`, and the one-shot result size-bar squeeze animation (respecting `prefers-reduced-motion`).
   - Separated `/docs` (`DocsPage.jsx`) and `/about` (`AboutPage.jsx`). Note: replace the `TODO (add owner URL)` placeholder for GitHub URL when ready.

---

## Build Order Status
- [x] **Step 1 — Project setup**
- [x] **Step 2 — Static compress screen (`/`)**
- [x] **Step 3 — Routing (`/`, `/decompress`, `/docs`, `/about`)**
- [x] **Step 4 — Card states with fake data**
- [x] **Step 5 — Try the library (`scripts/try-textpress.js`)**
- [x] **Step 6 — First API route (`/api/health`, `/api/compress`)**
- [x] **Step 7 — Guards and errors (`tests/compress.test.js`)**
- [x] **Step 8 — Workers (`workers/workerRunner.js`, `workers/textpressWorker.js`, `tests/workers.test.js`)**
- [x] **Step 9 — Join client and server (`XMLHttpRequest` progress, real download, Cancel)**
- [x] **Step 10 — Decompress (`POST /api/decompress`, `DecompressPage.jsx`, `tests/decompress.test.js`)**
- [x] **Step 11 — Usage stats (`docker-compose.yml`, `prisma/schema.prisma`, `models/statsModel.js`, `tests/stats.test.js`)**
- [x] **Step 12 — Finish (result size-bar animation, full `/docs` & `/about` pages, `tests/pages.test.js`, `testing.md`)**

---
## Build Order Status
- Updated AboutMe and Docs Page
---

## Setup on Any Device
```bash
npm install
cp .env.example .env
npm test               # runs Vitest + Supertest suite (32 tests)
npm run dev            # Express + Vite SSR & HMR on http://localhost:3000
```

Optional PostgreSQL stats setup (requires Docker):
```bash
docker compose up -d
npx prisma migrate deploy
npx prisma studio
```

See [testing.md](./testing.md) for the complete manual verification checklist.
