# Manual Testing Guide (`textpress-web`)

Use this checklist to manually verify every screen, API route, guard, worker behavior, and database rule across Steps 1–12.

---

## 1. Prerequisites & Automated Baseline

1. Ensure Node.js `>= 22` is installed:
   ```bash
   node -v
   ```
2. Install dependencies and create `.env` from `.env.example`:
   ```bash
   npm install
   cp .env.example .env
   ```
3. Run the automated Vitest + Supertest suite (`32` tests across `5` files):
   ```bash
   npm test
   ```
   **Expected:** All 5 test files (`compress.test.js`, `decompress.test.js`, `workers.test.js`, `stats.test.js`, `pages.test.js`) pass.

4. Verify production build and start dev server:
   ```bash
   npm run build
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

---

## 2. Generate Sample Test Files

Create a temporary folder (outside the repo, or in `/tmp/textpress-test`) for manual UI and `curl` testing:

```bash
mkdir -p /tmp/textpress-test

# 1) ~100 KB UTF-8 file with ASCII, Hindi, emoji, and CRLF line endings
node -e "
const line = 'Textpress test line — हिंदी पाठ, emoji 😀🎉!\r\n';
process.stdout.write(line.repeat(2000));
" > /tmp/textpress-test/sample-100kb.txt

# 2) Tiny file (triggers NEGATIVE-RATIO)
printf "hi" > /tmp/textpress-test/tiny.txt

# 3) Empty file (0 bytes -> EMPTY_FILE)
: > /tmp/textpress-test/empty.txt

# 4) Non-UTF-8 binary file (triggers NOT_UTF8)
node -e "process.stdout.write(Buffer.from([0xff, 0xfe, 0x00, 0x80, 0x99, 0xaa]))" > /tmp/textpress-test/bad-utf8.bin

# 5) Oversized file (25 MB + 1 byte -> TOO_LARGE)
node -e "process.stdout.write(Buffer.alloc(26214401, 0x61))" > /tmp/textpress-test/oversized.txt

# 6) Corrupted archive (triggers INVALID_ARCHIVE)
printf "NOTZPCM12345" > /tmp/textpress-test/bad-archive.hlz

# 7) Forged ZPCM header claiming > 25 MB (triggers INVALID_ARCHIVE)
node -e "
const b = Buffer.alloc(16);
b.write('ZPCM', 0, 'ascii');
b[4] = 1;
b.writeUInt32BE(27000000, 5);
process.stdout.write(b);
" > /tmp/textpress-test/forged-huge.huff

# 8) Optional ~15 MB file for checking non-blocking /api/health and WORKER_COUNT=1
node -e "
process.stdout.write('Repetitive textpress block for worker load test.\n'.repeat(300000));
" > /tmp/textpress-test/large-15mb.txt
```

---

## 3. Navigation, Layout, Design & Accessibility Checks

### A. Routing & Header
- [ ] Visit `/` (**Compress**), `/decompress` (**Decompress**), `/docs` (**Docs**), and `/about` (**About**).
- [ ] Confirm the active nav pill uses soft pink highlight (`#FBE8EB` background, `#B4233A` text) and `aria-current="page"`.
- [ ] Click header links, use browser **Back / Forward**, and **Refresh** on each route — every page renders cleanly from the server without 404s.

### B. Responsive Layout (`360px` Mobile & `1920px` Desktop)
- [ ] Open DevTools device toolbar and test `360px` width:
  - Header nav wraps neatly into a 2×2 grid with no text clipping.
  - Upload card stretches full width inside `16px` margins.
  - `document.documentElement.scrollWidth <= window.innerWidth` (zero horizontal scroll).
- [ ] Test desktop (`1440px` / `1920px`):
  - Header is `88px` tall, `1568px` max container width; card is `664px` max width.
  - Fonts load locally (`Bricolage Grotesque Variable` for headings, `Instrument Sans Variable` for body/buttons) — check DevTools Network tab for 0 external Google Fonts requests.

### C. Keyboard Navigation & Reduced Motion
- [ ] Using **Tab** / **Shift+Tab** / **Enter** / **Space** only (no mouse):
  - Focus ring (`2px solid #B4233A`) is clearly visible on all nav links, `Choose file`, `Remove`, format radio buttons, `Compress file`, `Cancel`, `Download`, and `Compress another file`.
  - Pressing `Enter` or `Space` on `Choose file` opens the OS file picker.
- [ ] Enable `prefers-reduced-motion: reduce` (DevTools Rendering tab -> Emulate CSS media feature `prefers-reduced-motion: reduce`):
  - On the Compress Result screen, verify the second size bar immediately displays at its final scaled width with no squeeze animation.

---

## 4. UI Functional Test Cases (`/`: Compress)

### Case 1: Idle -> Drag-over -> Selected -> Remove
1. Open `/`. Confirm `"Drop a text file here"`, `"UTF-8 text files up to 25 MB"`, and `"Choose file"` button appear.
2. Drag `/tmp/textpress-test/sample-100kb.txt` over the card without dropping -> border turns dashed `#B4233A` with soft pink background and `"Drop file to select"`.
3. Drop the file -> card shows `sample-100kb.txt`, file size, `Remove` button, and format radio choices (`Hybrid (.hlz)` selected by default, `Huffman (.huff)`, `LZ78 (.lz78)`).
4. Click `Remove` -> returns to Idle state.

### Case 2: Round-trip Compress in All 3 Formats
For **each** format (`Hybrid`, `Huffman`, `LZ78`):
1. Select `/tmp/textpress-test/sample-100kb.txt` (also test non-`.txt` UTF-8 extensions like `.md` or `.json` to confirm any UTF-8 file is accepted).
2. Click **Compress file**.
3. Observe upload percentage (`Uploading… X%`) followed by `Compressing…` and `Cancel` button.
4. On Result screen:
   - Verify **Size comparison** shows **Original** bar at 100% and **Compressed** bar starting at full length and squeezing once to its scaled percentage.
   - Verify Original size, New size, Saved `%`, Algorithm, and duration (`ms`) appear.
5. Click **Download** -> saves `sample-100kb.txt.hlz` (or `.huff` / `.lz78`).

### Case 3: Cancel Mid-Job
1. Select `/tmp/textpress-test/large-15mb.txt`, choose **Hybrid (`.hlz`)**, and click **Compress file**.
2. Click **Cancel** while uploading or compressing.
3. **Expected:** Request aborts immediately, card returns to **Selected** with the file still chosen.

### Case 4: Client & Server Error Handling in UI
- **Empty file (`empty.txt`):** Selecting it shows `"File is empty"` error card (`Choose another file`).
- **Oversized file (`oversized.txt`):** Selecting it shows `"File is too large"` (`25 MB` limit).
- **Non-UTF-8 binary (`bad-utf8.bin`):** Selecting and clicking **Compress file** returns `"File is not valid UTF-8 text"`.
- **Negative ratio (`tiny.txt`):**
  1. Select `tiny.txt` with `LZ78` or `Huffman` and click **Compress file** -> shows `"Output larger than input"`, `"This format would make your file larger. Try Hybrid or Huffman."`, and keeps `tiny.txt` selected behind **Choose another format**.
  2. Click **Choose another format**, pick `Hybrid (.hlz)`, and compress again -> shows `"This format would make your file larger. The file is too small or too varied to shrink."`

---

## 5. UI Functional Test Cases (`/decompress`)

1. Open `/decompress`.
2. Try dragging `sample-100kb.txt` (non-archive) onto the card -> rejected with `"Unsupported archive file"`.
3. Upload the downloaded `sample-100kb.txt.hlz`, `.huff`, and `.lz78` files one by one and click **Decompress file**.
4. Click **Download** -> saves `sample-100kb.txt` (archive suffix stripped).
5. Verify exact byte-for-byte match in terminal:
   ```bash
   cmp /tmp/textpress-test/sample-100kb.txt ~/Downloads/sample-100kb.txt && echo "IDENTICAL!"
   ```
6. Upload `/tmp/textpress-test/bad-archive.hlz` and `/tmp/textpress-test/forged-huge.huff` -> both display `"Invalid or corrupted archive"`.

---

## 6. Docs (`/docs`) & About (`/about`) Verification

- [ ] On `/docs`: confirm `npm i textpress-wasm`, CommonJS import sample (`const { createTextPress } = textpress`), all 3 formats, 9-byte `ZPCM` header breakdown, LZ78 UTF-8 warning, server in-memory upload notice (no claim that files stay local), and npm link (`https://www.npmjs.com/package/textpress-wasm`).
- [ ] On `/about`: confirm project overview, worker/verification/privacy guarantees, and navigation links.

---

## 7. API `curl` Verification (Every Status & Error Code)

Run these against `http://localhost:3000`:

```bash
# 1) Health check -> 200 {"ok":true}
curl -i http://localhost:3000/api/health

# 2) Compress valid ~100 KB UTF-8 file -> 200 + X-Algorithm/X-Input-Bytes/X-Output-Bytes/X-Duration-Ms
curl -i -F "file=@/tmp/textpress-test/sample-100kb.txt" -F "format=hlz" \
  http://localhost:3000/api/compress --output /tmp/textpress-test/out.hlz

# 3) Decompress back and compare bytes -> 200 + exact match
curl -i -F "file=@/tmp/textpress-test/out.hlz" \
  http://localhost:3000/api/decompress --output /tmp/textpress-test/restored.txt
cmp /tmp/textpress-test/sample-100kb.txt /tmp/textpress-test/restored.txt && echo "BYTE-FOR-BYTE MATCH"

# 4) 400 NO_FILE
curl -s -X POST http://localhost:3000/api/compress | jq .

# 5) 400 EMPTY_FILE
curl -s -F "file=@/tmp/textpress-test/empty.txt" -F "format=hlz" \
  http://localhost:3000/api/compress | jq .

# 6) 400 BAD_FORMAT
curl -s -F "file=@/tmp/textpress-test/sample-100kb.txt" -F "format=zip" \
  http://localhost:3000/api/compress | jq .

# 7) 413 TOO_LARGE
curl -s -F "file=@/tmp/textpress-test/oversized.txt" -F "format=huff" \
  http://localhost:3000/api/compress | jq .

# 8) 422 NOT_UTF8
curl -s -F "file=@/tmp/textpress-test/bad-utf8.bin" -F "format=hlz" \
  http://localhost:3000/api/compress | jq .

# 9) 422 NEGATIVE-RATIO
curl -s -F "file=@/tmp/textpress-test/tiny.txt" -F "format=huff" \
  http://localhost:3000/api/compress | jq .

# 10) 422 INVALID_ARCHIVE (corrupted + forged > 25 MB header)
curl -s -F "file=@/tmp/textpress-test/bad-archive.hlz" http://localhost:3000/api/decompress | jq .
curl -s -F "file=@/tmp/textpress-test/forged-huge.huff" http://localhost:3000/api/decompress | jq .
```

---

## 8. Worker Concurrency (`503 BUSY`), Non-Blocking `/api/health`, and Startup Guard

1. **Refuse invalid `WORKER_COUNT`:**
   ```bash
   WORKER_COUNT=0 npm start    # Expected: exits with error
   WORKER_COUNT=abc npm start  # Expected: exits with error
   ```
2. **Non-blocking `/api/health` & `503 BUSY` with `WORKER_COUNT=1`:**
   Start server with `WORKER_COUNT=1`:
   ```bash
   WORKER_COUNT=1 npm run dev
   ```
   In another terminal:
   ```bash
   # Start a slow 15 MB hybrid job in the background
   curl -s -F "file=@/tmp/textpress-test/large-15mb.txt" -F "format=hlz" \
     http://localhost:3000/api/compress --output /tmp/textpress-test/large.hlz &

   sleep 1
   # Health responds immediately while worker runs
   curl -i http://localhost:3000/api/health

   # Second concurrent job gets 503 BUSY
   curl -i -F "file=@/tmp/textpress-test/sample-100kb.txt" -F "format=huff" \
     http://localhost:3000/api/compress
   wait
   ```
3. **`504 TIMEOUT`:** Covered automatically in `tests/workers.test.js` using a simulated stalled worker; in production, any worker exceeding `90` seconds is terminated and returns `504 { "error": { "code": "TIMEOUT" } }`.

---

## 9. PostgreSQL + Prisma 6 Usage Stats & Resilience

1. **Start Postgres & apply migration** (requires Docker Desktop / Engine):
   ```bash
   docker compose up -d
   npx prisma migrate deploy
   ```
2. Run a couple of successful and failed compress/decompress operations in the UI or via `curl`.
3. Open Prisma Studio:
   ```bash
   npx prisma studio
   ```
   - Confirm one row appears per job in `Operation` (`kind`, `format`, `inputBytes`, `outputBytes`, `durationMs`, `success`, `errorCode`).
   - Confirm **no filename, file content, or IP address** appears anywhere in the database or terminal logs.
4. **Stop Postgres and verify resilience:**
   ```bash
   docker compose stop
   curl -i -F "file=@/tmp/textpress-test/sample-100kb.txt" -F "format=hlz" \
     http://localhost:3000/api/compress --output /tmp/textpress-test/no-db.hlz
   ```
   **Expected:** Returns `200 OK` and a valid compressed file even while PostgreSQL is stopped.
