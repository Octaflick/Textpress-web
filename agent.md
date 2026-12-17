# agent.md: textpress-web

## What this is
A web app that showcases `textpress-wasm`, an npm library by the project owner. Users compress a text file with Huffman, LZ78 or a hybrid of the two, and decompress it again.

The current goal is the frontend, backed by a small API that does the compression.

## How to work with the owner
This is a learning project. The owner understanding the code matters more than finishing quickly.

- Do one build step at a time. Stop at its checkpoint and wait for the owner to confirm.
- Before coding, explain in a few sentences what the step does, why, and any new concept.
- Write code in small pieces and explain the parts that are not obvious.
- If the owner wants to write a piece, give hints and review it instead of writing it.
- Do not future-proof. Build only what the current step needs: no abstractions, options or libraries for later.
- Prefer plain functions and files over patterns. Say why before adding a dependency.

## Stack
- JavaScript only (no TypeScript), Node 22+
- MVC + React hybrid (`models/`, `views/`, `controllers/`, `routes/`, `public/`): Express 5, React 19 SSR + client hydration inside `views/`, Vite (middleware in dev, `dist/` in prod), Tailwind CSS v4 with `@theme` design tokens
- Compression & uploads: `multer` (memory storage), worker threads
- Database: PostgreSQL with Prisma 6, run locally through Docker Compose. Stay on 6: Prisma 7's `prisma-client` generator emits TypeScript.
- Tests: Vitest, Supertest
- No hosting provider is chosen. Read all configuration from environment variables and keep `.env.example` current.

```
controllers/
models/
routes/
views/{components,pages,styles}/
public/
vite.config.js
prisma/schema.prisma
Homepage.svg                  # original mockup
docker-compose.yml
```

## Hard rules
1. All compression and decompression runs on the server, never in the browser.
2. Files live in memory only. Never write them to disk, the database or logs.
3. Never store or log file names, contents or IP addresses.
4. Never tell the user that files stay on their device. They are uploaded.
5. Never return a compressed file without verifying its round trip (see below).

## Using textpress-wasm (pin 1.0.0)
The package README imports `@textpress/wasm`. That is wrong for the published package. It is CommonJS:

```js
import textpress from 'textpress-wasm';
const { createTextPress } = textpress;

const tp = await createTextPress();          // once per worker
const out = tp.compress(buffer, '.hlz');     // '.huff' | '.lz78' | '.hlz'
// { data, algorithm, originalSize, compressedSize, ratio }
const back = tp.decompress(out.data);
// { data, algorithm, originalSize, restoredSize }
```

`ratio` is the percentage saved. It is negative when the output is larger, and the server rejects that (see below).

### Known problems (tested on 1.0.0, Node 22)
- **LZ78 silently corrupts input that is not valid UTF-8** (random bytes, Latin-1, UTF-16). No error is thrown. `.huff` and `.hlz` round-tripped the same kinds of input.
- `decompress` does not enforce the size declared in the file header. Never trust that field as a memory limit.
- LZ78 can make ordinary text much larger (about 1.9x on a sample of license texts).
- `compress` and `decompress` are synchronous.
- At 25 MB, hybrid compression took 22 to 30 s, LZ78 13 to 15 s and Huffman about 1 s. Huffman decompression took 6 to 9 s. Process memory reached about 1.1 GB across repeated runs. These are sandbox figures, so measure on the target machine.

### Required guards
- Compress: reject empty files, and reject input where `isUtf8(buffer)` (from `node:buffer`) is false.
- Compress: if `compressedSize > originalSize`, return `NEGATIVE-RATIO` and no file. Check this before verifying.
- Compress: decompress the result in the same worker and compare bytes. On mismatch, return `VERIFY_FAILED` and no file.
- Decompress: require `restoredSize === originalSize`, valid UTF-8 output and output of 25 MB or less.
### Workers
- Start a new worker for each job and end it when the job finishes. There is no pool or queue.
- `WORKER_COUNT` in `.env` is the most workers that can run at once (default 2). Refuse to start if it is not a positive whole number.
- When that many are running, return 503.
- End a worker that runs for more than 90 s and return 504.

```
# .env.example
# Jobs that can run at once. A 25 MB job can need around 1 GB of memory.
WORKER_COUNT=2
DATABASE_URL=postgresql://textpress:textpress@localhost:5432/textpress
```

## API
| Route | Input (multipart) | Success |
|---|---|---|
| `POST /api/compress` | `file`, `format` (`huff`, `lz78`, `hlz`) | binary body |
| `POST /api/decompress` | `file` | binary body |
| `GET /api/health` | none | `{ "ok": true }` |

Success responses are `application/octet-stream` with these headers: `X-Algorithm`, `X-Input-Bytes`, `X-Output-Bytes`, `X-Duration-Ms`.

Errors are JSON: `{ "error": { "code", "message" } }`.

| Status | Codes |
|---|---|
| 400 | `NO_FILE`, `EMPTY_FILE`, `BAD_FORMAT` |
| 413 | `TOO_LARGE` |
| 422 | `NOT_UTF8`, `NEGATIVE-RATIO`, `INVALID_ARCHIVE`, `VERIFY_FAILED` |
| 503 / 504 | `BUSY` / `TIMEOUT` |

Upload limit: 25 MB (26,214,400 bytes) for both routes. The site never produces an archive larger than its source.

## Usage stats (Prisma)
```prisma
enum Kind   { COMPRESS DECOMPRESS }
enum Format { HUFF LZ78 HLZ }

model Operation {
  id          Int      @id @default(autoincrement())
  createdAt   DateTime @default(now())
  kind        Kind
  format      Format?
  inputBytes  Int
  outputBytes Int?
  durationMs  Int
  success     Boolean
  errorCode   String?
}
```
Write one row per job. A database failure must never fail the user's request. There is no stats dashboard in this version.

## Screens
The header on every screen has the logo on the left and Compress, Decompress, Docs and About on the right.

- `/`: compress
- `/decompress`: same layout; accepts `.huff`, `.lz78`, `.hlz`
- `/docs`: library documentation
- `/about`: project info

### Tool card states
The card changes in place. The result is not a separate route.

1. **Idle:** "Drop a text file here", a "Choose file" button and the size limit.
2. **Drag over:** the border and background change.
3. **Selected:** file name, size, remove button and, on compress, the format choice.
4. **Working:** real upload progress, then an indeterminate "Compressing…" or "Decompressing…". Offer Cancel.
5. **Result:** original size, new size, percentage saved, algorithm, time, "Download" and "Compress another file".
6. **Error:** what went wrong and what to do next. Keep the selected file when retrying makes sense.

For `NEGATIVE-RATIO`, say "This format would make your file larger." Suggest Hybrid or Huffman. If Hybrid was already chosen, say the file is too small or too varied to shrink.

Format choice (default Hybrid):
- **Hybrid (`.hlz`):** usually smallest, slowest
- **Huffman (`.huff`):** fastest
- **LZ78 (`.lz78`):** for repetitive text; often rejected on ordinary prose

File naming: compressing `notes.txt` downloads `notes.txt.hlz`. Decompressing strips that suffix. The archive does not store the original name.

### Docs page (`/docs`)
What the library does, `npm i textpress-wasm`, the corrected code sample above, the three formats, the `ZPCM` header (4-byte magic, 1-byte algorithm, 4-byte big-endian original size), the UTF-8 limitation of LZ78 and how this site handles uploaded files. Links: npm page. TODO: GitHub URL from the owner.

### About page (`/about`)
Project info (placeholder for now).

## Design
Keep the mockup's layout (header, centered title and subtitle, one card) and refine the look.

### Tokens
| Token | Value |
|---|---|
| ink | `#21191D` |
| muted | `#665861` |
| primary | `#B4233A` |
| soft | `#FBE8EB` |
| line | `#EDE3E7` |
| page background | `#FFF3F4` to `#FBFAFA`, top to bottom |
| surface | `#FFFFFF` |

Mockup sizes at 1920 px wide: header 88 px, content width 1568 px, card 664 x 332 px with 26 px radius, inner drop area radius 17 px, primary button 52 px high with 11 px radius.

### Refinements
- Type: Bricolage Grotesque for headings, Instrument Sans for body and controls. Self-host both.
- Use `#B4233A` for the logo too, replacing the mockup's second red (`#FF383C`).
- Remove the "File utility" badge. Use sentence case, so "Upload file" in capitals becomes "Choose file".
- One signature element, on the result screen: two bars showing original and new size to scale. The second starts at the original length and squeezes to its true length once.
- No other decorative motion. Respect `prefers-reduced-motion`.

### Quality bar
- Works from 360 px wide; the card goes full width on phones.
- Everything works by keyboard with visible focus. Drag and drop is never the only way.
- Announce progress, results and errors with `aria-live`.
- Text contrast meets WCAG AA.

## Build order
The screens come first with fake data, then the API, then the two are joined. The database comes last.

### 1. Project setup
- **Build:** Express MVC project with Vite SSR middleware, React inside `views/`, and Tailwind CSS.
- **Learn:** Express + Vite middleware mode, React SSR + hydration, how Tailwind `@theme` tokens work.
- **Check:** `npm run dev` renders a styled page that hot-updates on save.

### 2. Static compress screen
- **Build:** header, title and upload card from the mockup, using the design tokens.
- **Learn:** splitting a page into React components, props, responsive classes.
- **Check:** it matches the mockup's layout and works at 360 px.

### 3. Routing
- **Build:** `/`, `/decompress`, `/docs` and `/about` with header links. Placeholders are fine for `/docs` and `/about`.
- **Learn:** server-side routing, controllers rendering React pages, and shared React layout/header components.
- **Check:** links, Back and refresh all work.

### 4. Card states with fake data
- **Build:** file picker, drag and drop, format choice and all six card states. Fake the job with a timer.
- **Learn:** `useState`, events, the `File` object, rendering by state.
- **Check:** every state can be reached, including error.

### 5. Try the library
- **Build:** a small Node script that compresses and decompresses a sample in all three formats.
- **Learn:** buffers, async setup, ES modules importing CommonJS.
- **Check:** UTF-8 text round-trips. Then try random bytes with LZ78 and see it fail.

### 6. First API route
- **Build:** Express with `/api/health` and `/api/compress`, compressing on the main thread for now.
- **Learn:** routes, middleware, multipart uploads, response headers.
- **Check:** `curl` uploads a file and saves the compressed result.

### 7. Guards and errors
- **Build:** every compress guard, including `NEGATIVE-RATIO`, and one error handler. Add tests.
- **Learn:** status codes, input validation, testing with Supertest.
- **Check:** each bad input returns its code.

### 8. Workers
- **Build:** first call `/api/health` during a large job and watch it stall. Then move the job into a worker, and add `WORKER_COUNT` and the timeout.
- **Learn:** the event loop, worker threads, environment variables.
- **Check:** health answers during a job. With `WORKER_COUNT=1`, a second job gets 503.

### 9. Join client and server
- **Build:** real upload with progress (`XMLHttpRequest`, since `fetch` does not report upload progress), download and Cancel directly against `/api/compress` on the same Express origin.
- **Learn:** HTTP from the browser, `FormData`, Blobs.
- **Check:** compress a file from the UI and download it.

### 10. Decompress
- **Build:** the API route with its guards and tests, then the screen, reusing the card.
- **Learn:** when sharing a component is worth it.
- **Check:** a file compressed on the site comes back identical.

### 11. Usage stats
- **Build:** Docker Compose for PostgreSQL, the Prisma schema, one migration and one insert per job.
- **Learn:** containers, schemas, migrations.
- **Check:** rows appear in Prisma Studio. With the database stopped, compression still works.

### 12. Finish
- **Build:** result size bars, the Docs and About pages and the quality bar items.
- **Learn:** CSS transitions, keyboard access, `aria-live`.
- **Check:** every item under "Done when" passes.

Provide `npm run dev`, `npm run build` and `npm test` at the root, adding each when it first has something to run.

## Done when
- Each format round-trips ASCII, Hindi, emoji and CRLF text byte for byte. Repeat each sample to about 100 KB so the output is smaller than the input.
- An output larger than its input returns `NEGATIVE-RATIO` and no file.
- Non-UTF-8, empty, oversized and malformed uploads return the codes above.
- A 25 MB job does not block `/api/health`.
- No file name or content appears in logs or the database.

## Out of scope
Accounts, rate limiting, file history, in-browser compression, batch uploads and a stats dashboard.
