# Device Transition Handoff (`textpress-web`)

Use this file alongside [agent.md](./agent.md) to resume work on another device without losing project context or architectural decisions.

## How to Resume (For the Next Session / Agent)
1. Read `agent.md` first—especially **How to work with the owner**, **Hard rules**, **Design**, and **Build order**.
2. Keep the learning-project workflow:
   - Explain what the current step does, why, and any new concepts before coding.
   - Say why before adding any dependency.
   - Do **one build step at a time**, keep changes minimal (no future-proofing), and stop at its checkpoint for confirmation.
3. Resume at **Step 7: Guards and errors** (after completing manual verification of Steps 4–6).

---

## Key Architectural Decisions Made in Chat
1. **Express MVC + React Hybrid (React inside `views/`):**
   - Converted the app from EJS + plain CSS to an **MVC + React hybrid** using **Express 5 + React 19 SSR & hydration + Vite + Tailwind CSS v4**.
   - All React source files, components, page views, Tailwind entry CSS, and SSR/hydration entrypoints live inside `views/`:
     - Express routes (`routes/homeRoutes.js`) and controllers (`controllers/homeController.js`) still own every page URL (`/`, `/decompress`, `/docs`, `/about`) and pass page props to `views/renderView.js`.
     - `views/entry-server.jsx` renders `<App page={page} pageProps={pageProps} />` on the server via `renderToString`, and `views/entry-client.jsx` hydrates `#root` in the browser via `hydrateRoot`.
     - In development (`npm run dev`), Express runs Vite in middleware mode (`configLoader: 'native'`) attached to the same HTTP server (`hmr: { server: httpServer }`), so SSR + HMR work on one port (`3000`) with no proxy.
     - In production (`npm run build` followed by `npm start`), Vite builds `dist/client/` and `dist/server/entry-server.js`, and Express serves static assets from `dist/client/`.
2. **Tailwind CSS v4 Migration & Design Tokens:**
   - Replaced `public/styles/tokens.css` and `public/styles/home.css` with Tailwind CSS v4 (`@tailwindcss/vite`) configured via `@theme` design tokens in `views/styles/app.css`.
   - Kept the exact layout, proportions, and refinements from `Homepage.svg` and `agent.md`: `#B4233A` logo mark, `"File utility"` badge removed, sentence case copy (`"Compress files"`, `"Drop a text file here"`, `"Choose file"`), and `25 MB` UTF-8 limit displayed.
   - Self-hosted fonts (`Bricolage Grotesque Variable` and `Instrument Sans Variable`) are imported directly via `@fontsource-variable/*` inside `views/styles/app.css` and served/bundled by Vite.
3. **Separated `/docs` and `/about`:**
   - Header nav has 4 links on the right: **Compress** (`/`), **Decompress** (`/decompress`), **Docs** (`/docs`), and **About** (`/about`).
   - `/docs` is reserved for `textpress-wasm` documentation; `/about` is reserved for project info. Both are currently placeholder pages.

---

## Current Project Structure & Stack
- **Runtime tested on current device:** Node `v26.15.0`, npm `11.21.3` (`engines.node: ">=22"`).
- **Dependencies (`package.json`):**
  - `express` (`^5.3.0`) — HTTP server & MVC routing
  - `multer` (`^2.5.0`) — in-memory multipart file upload parsing
  - `react` (`^19.3.1`), `react-dom` (`^19.3.1`) — UI views, SSR, and browser hydration
  - `textpress-wasm` (`1.0.0`, pinned) — WebAssembly compression/decompression library
  - `@fontsource-variable/bricolage-grotesque` (`^5.3.2`) — self-hosted heading font
  - `@fontsource-variable/instrument-sans` (`^5.3.1`) — self-hosted body/control font
- **DevDependencies (`package.json`):**
  - `vite` (`^8.4.4`), `@vitejs/plugin-react` (`^6.3.1`) — SSR dev middleware/HMR and client+SSR production builds
  - `tailwindcss` (`^4.3.5`), `@tailwindcss/vite` (`^4.3.5`) — Tailwind CSS v4 styling with `@theme` tokens
- **Scripts:**
  - `npm run dev` → `node --watch --env-file-if-exists=.env server.js` (Express + Vite SSR/HMR)
  - `npm run build` → `vite build` (builds `dist/client/` and `dist/server/`)
  - `npm start` → `node --env-file-if-exists=.env server.js --prod` (serves prebuilt `dist/`)
  - `node scripts/try-textpress.js` — Step 5 library smoke check (UTF-8 round-trip + LZ78 random-bytes check)
- **Current project files:**
  - `package.json`, `vite.config.js`, `.env.example` (`PORT=3000`), `.gitignore`
  - `app.js` (`createApp()` mounts `/api` before Vite/static middleware, then `homeRoutes`)
  - `server.js` (creates HTTP server, calls `createApp({ httpServer })`, listens on `PORT || 3000`)
  - `routes/homeRoutes.js` (`GET /`, `/decompress`, `/docs`, `/about`)
  - `routes/apiRoutes.js` (`GET /api/health`, `POST /api/compress` with `multer.memoryStorage()`, 25 MB limit)
  - `controllers/homeController.js` (`renderHome`, `renderDecompress`, `renderDocs`, `renderAbout`)
  - `controllers/apiController.js` (`getHealth`, `postCompress`)
  - `models/compressionModel.js` (caches `createTextPress()` instance on main thread, runs `compressBuffer()`)
  - `scripts/try-textpress.js` (Step 5 verification script)
  - `public/.gitkeep` (placeholder; no public static files needed while Vite serves/bundles assets)
  - `views/renderView.js`, `views/App.jsx`, `views/entry-client.jsx`, `views/entry-server.jsx`
  - `views/components/Header.jsx`, `views/components/Layout.jsx`, `views/components/ToolCard.jsx`, `views/components/InfoCard.jsx`
  - `views/pages/HomePage.jsx`, `views/pages/DecompressPage.jsx`, `views/pages/DocsPage.jsx`, `views/pages/AboutPage.jsx`
  - `views/styles/app.css`

---

## Build Order Status
- [x] **Step 1 — Project setup:** Express MVC + Vite SSR middleware + React inside `views/` + Tailwind CSS v4, `.env.example`, `.gitignore`.
- [x] **Step 2 — Static compress screen (`/`):** Implemented header, centered title/subtitle, idle upload card (`ToolCard`), Tailwind `@theme` design tokens, self-hosted fonts, keyboard focus rings, and `360px` responsive layout.
- [x] **Step 3 — Routing:** Implemented `/`, `/decompress`, `/docs`, and `/about` via Express routes/controllers rendering React SSR pages with shared `Layout` / `Header` and active nav state (`aria-current="page"`). Visually verified on device by owner.
- [x] **Step 4 — Card states with fake data:** Added interactive `useState`, drag-and-drop, hidden file input, format selection (`.hlz` default, `.huff`, `.lz78`), simulated upload/processing timer, placeholder `Blob` download, `aria-live` announcements, and all 6 in-place card states (`Idle`, `Drag over`, `Selected`, `Working`, `Result`, `Error`) in `views/components/ToolCard.jsx`, plus `input:focus-visible` in `views/styles/app.css`.
- [x] **Step 5 — Try the library:** Installed `textpress-wasm` (`1.0.0` exact) and verified `scripts/try-textpress.js`: UTF-8 text (ASCII, Hindi, emoji, CRLF) round-trips byte-for-byte in `.huff`, `.lz78`, and `.hlz`; random bytes under `.lz78` fail round-trip silently (`exactMatch=false`).
- [x] **Step 6 — First API route:** Installed `multer` (`^2.5.0`) and implemented `models/compressionModel.js`, `controllers/apiController.js`, `routes/apiRoutes.js`, and `/api` mounting in `app.js` for `GET /api/health` and `POST /api/compress` (main-thread compression, in-memory `multer`, binary body + `X-Algorithm`, `X-Input-Bytes`, `X-Output-Bytes`, `X-Duration-Ms` headers).
  - *Verification done:* `node --check` on all `.js` files, `npm run build` (`dist/client` + `dist/server`), `node scripts/try-textpress.js`, and live HTTP checks against both dev (`isProduction: false`) and prod (`isProduction: true`) confirming SSR pages, `/api/health`, `/api/compress` (`hlz`, `huff`, `lz78` with byte-for-byte decompression verification), `NO_FILE`, and `BAD_FORMAT`.
  - *Pending manual testing:* Owner manual UI walkthrough of Step 4 card states in browser and `curl` testing of Step 6 endpoints.
- [ ] **Step 7 — Guards and errors (NEXT):** Add compression guards (`EMPTY_FILE`, `TOO_LARGE` 413 handling, `NOT_UTF8`, `NEGATIVE-RATIO`, round-trip `VERIFY_FAILED`, unified error JSON middleware) + Vitest/Supertest tests.
- [ ] **Step 8 — Workers:** Move compression into worker threads with `WORKER_COUNT` (`503` when busy) and `90s` timeout (`504`).
- [ ] **Step 9 — Join UI and API:** Replace Step 4's fake timer with real `XMLHttpRequest` upload progress against `/api/compress`, binary Blob download, and Cancel.
- [ ] **Step 10 — Decompress:** `POST /api/decompress` + guards/tests, and connect `/decompress` card.
- [ ] **Step 11 — Usage stats:** Docker Compose PostgreSQL + Prisma 6 `Operation` model + non-blocking job logging.
- [ ] **Step 12 — Finish:** Result size comparison bars (animated once, respecting `prefers-reduced-motion`), full `/docs` and `/about` content, and full **Done when** + accessibility pass.

---

## Setup on a New Device
```bash
npm install
cp .env.example .env   # optional; defaults PORT=3000 if omitted
npm run dev            # development with Express + Vite SSR & HMR
```
Or for a production build:
```bash
npm run build
npm start
```
Then open `http://localhost:3000` in your browser.

---

## Development History Log
- **2026-12-17 (Steps 4–6):**
  - Owner confirmed manual visual verification of Steps 1–3.
  - **Step 4:** Updated `views/components/ToolCard.jsx`, `views/pages/HomePage.jsx`, `views/pages/DecompressPage.jsx`, and `views/styles/app.css` to support all 6 card states (`idle`, `dragover`, `selected`, `working`, `result`, `error`), format selection, drag-and-drop, fake timer progress/cancel, placeholder `Blob` download, and `aria-live` announcements.
  - **Step 5:** Pinned `textpress-wasm@1.0.0` in `package.json`; created and ran `scripts/try-textpress.js` confirming UTF-8 round-trip for `.huff`/`.lz78`/`.hlz` and silent data corruption on random bytes under `.lz78`.
  - **Step 6:** Added `multer@^2.5.0` (memory storage) and created `models/compressionModel.js`, `controllers/apiController.js`, and `routes/apiRoutes.js`, mounted at `/api` in `app.js` ahead of Vite/static middleware. Verified syntax, production build, and live dev/prod HTTP SSR + API round-trip checks.
