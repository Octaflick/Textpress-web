# Device Transition Handoff (`textpress-web`)

Use this file alongside [agent.md](./agent.md) to resume work on another device without losing project context or architectural decisions.

## How to Resume (For the Next Session / Agent)
1. Read `agent.md` first—especially **How to work with the owner**, **Hard rules**, **Design**, and **Build order**.
2. Keep the learning-project workflow:
   - Explain what the current step does, why, and any new concepts before coding.
   - Say why before adding any dependency.
   - Do **one build step at a time**, keep changes minimal (no future-proofing), and stop at its checkpoint for confirmation.
3. Resume at **Step 4: Card states with fake data** (unless the owner asks to visually verify Steps 1–3 first).

---

## Key Architectural Decisions Made in Chat
1. **Express Server-Rendered MVC (Instead of React + Vite):**
   - The owner opted for server-rendered MVC (`models/`, `views/`, `controllers/`, `routes/`, `public/`) using **Express 5 + EJS + plain CSS** rather than React + Vite + Tailwind.
   - `agent.md` was updated under **Stack**, **Screens**, **Docs/About pages**, and **Build order** Steps 3 & 12 to reflect this.
   - Note: Build order Steps 4 (`useState`) and 9 (`Vite proxy`) in `agent.md` still carry React/Vite phrasing from the original template; adapt those to vanilla client-side JS served from `public/` (e.g., `XMLHttpRequest` directly to `/api/compress` and `/api/decompress` on the same Express origin, so no proxy is needed).
2. **Homepage Layout & Refinements:**
   - Kept the layout and proportions from `Homepage.svg` with `agent.md` refinements: `#B4233A` logo mark, `"File utility"` badge removed, sentence case copy (`"Compress files"`, `"Drop a text file here"`, `"Choose file"`), and `25 MB` UTF-8 limit displayed.
   - Fonts (`Bricolage Grotesque Variable` and `Instrument Sans Variable`) are self-hosted via `@fontsource-variable/*` packages mounted at `/fonts/...` in `app.js`.
3. **Separated `/docs` and `/about`:**
   - Header nav has 4 links on the right: **Compress** (`/`), **Decompress** (`/decompress`), **Docs** (`/docs`), and **About** (`/about`).
   - `/docs` is reserved for `textpress-wasm` documentation; `/about` is reserved for project info. Both are currently placeholder pages.

---

## Current Project Structure & Stack
- **Runtime tested on previous device:** Node `v26.13.1`, npm `11.20.0` (`engines.node: ">=22"`).
- **Dependencies installed (`package.json`):**
  - `express` (`^5.3.0`) — HTTP server & routing
  - `ejs` (`^7.0.2`) — server-rendered HTML templates
  - `@fontsource-variable/bricolage-grotesque` (`^5.3.2`) — self-hosted heading font
  - `@fontsource-variable/instrument-sans` (`^5.3.1`) — self-hosted body/control font
- **Scripts:**
  - `npm start` → `node --env-file-if-exists=.env server.js`
  - `npm run dev` → `node --watch --env-file-if-exists=.env server.js`
- **Files created so far:**
  - `package.json`, `.env.example` (`PORT=3000`), `.gitignore`
  - `app.js` (Express setup, EJS config, static `public/` + `/fonts/...`, routes)
  - `server.js` (reads `process.env.PORT || 3000` and starts server)
  - `routes/homeRoutes.js` (`GET /`, `/decompress`, `/docs`, `/about`)
  - `controllers/homeController.js` (`renderHome`, `renderDecompress`, `renderDocs`, `renderAbout`)
  - `models/.gitkeep` (empty placeholder; no model logic yet)
  - `views/partials/head.ejs`, `views/partials/header.ejs`, `views/partials/tool-card.ejs`
  - `views/pages/home.ejs`, `views/pages/decompress.ejs`, `views/pages/docs.ejs`, `views/pages/about.ejs`
  - `public/styles/tokens.css`, `public/styles/home.css`

---

## Build Order Status
- [x] **Step 1 — Project setup:** Initialized npm ESM project, Express + EJS MVC folders, `.env.example`, `.gitignore`.
- [x] **Step 2 — Static compress screen (`/`):** Implemented header, centered title/subtitle, idle upload card, design tokens, self-hosted fonts, keyboard focus rings, and `360px` responsive layout.
- [x] **Step 3 — Routing:** Implemented `/`, `/decompress`, `/docs`, and `/about` with shared EJS partials and active nav state (`aria-current="page"`).
  - *Verification done:* `node --check` passed on all JS files; HTTP `GET` checks against `app.js` returned `200` with expected HTML for all 4 routes.
  - *Pending visual check:* Automated browser verification could not run on the prior machine (Chrome remote debugging was inactive). Please open `http://localhost:3000` in a browser on the new device to visually verify desktop + `360px` mobile rendering and font loading.
- [ ] **Step 4 — Card states with fake data (NEXT):** Add client-side JS (e.g., `public/scripts/`) for file picker, drag-and-drop, format selection (`.hlz` default, `.huff`, `.lz78`), and all 6 in-place card states (`Idle`, `Drag over`, `Selected`, `Working`, `Result`, `Error`) using a fake timer and `aria-live` announcements.
- [ ] **Step 5 — Try the library:** Test `textpress-wasm` (`1.0.0`) with UTF-8 round-trips and verify LZ78 non-UTF-8 corruption.
- [ ] **Step 6 — First API route:** `GET /api/health` and `POST /api/compress` on main thread (`multer` memory storage).
- [ ] **Step 7 — Guards and errors:** Add compression guards (`NEGATIVE-RATIO`, UTF-8 check, round-trip verify, error JSON format) + Vitest/Supertest tests.
- [ ] **Step 8 — Workers:** Move compression into worker threads with `WORKER_COUNT` (`503` when busy) and `90s` timeout (`504`).
- [ ] **Step 9 — Join UI and API:** Replace Step 4's fake timer with real `XMLHttpRequest` upload progress, binary Blob download, and Cancel.
- [ ] **Step 10 — Decompress:** `POST /api/decompress` + guards/tests, and connect `/decompress` card.
- [ ] **Step 11 — Usage stats:** Docker Compose PostgreSQL + Prisma 6 `Operation` model + non-blocking job logging.
- [ ] **Step 12 — Finish:** Result size comparison bars (animated once, respecting `prefers-reduced-motion`), full `/docs` and `/about` content, and full **Done when** + accessibility pass.

---

## Setup on a New Device
```bash
npm install
cp .env.example .env   # optional; defaults PORT=3000 if omitted
npm run dev
```
Then open `http://localhost:3000` in your browser.
