import { describe, expect, it } from 'vitest';
import request from 'supertest';
import textpress from 'textpress-wasm';
import { createApp } from '../app.js';
import { MAX_FILE_BYTES } from '../models/textpressOperations.js';

const { createTextPress } = textpress;

function binaryParser(res, callback) {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

describe('Step 10: Decompress API & guards', () => {
  it('returns 400 NO_FILE when no archive is uploaded', async () => {
    const app = await createApp({ isProduction: true });
    const res = await request(app).post('/api/decompress');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_FILE');
  });

  it('returns 400 EMPTY_FILE for a 0-byte upload', async () => {
    const app = await createApp({ isProduction: true });
    const res = await request(app)
      .post('/api/decompress')
      .attach('file', Buffer.alloc(0), 'empty.hlz');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('EMPTY_FILE');
  });

  it('returns 413 TOO_LARGE when archive exceeds 25 MB', async () => {
    const app = await createApp({ isProduction: true });
    const oversized = Buffer.alloc(MAX_FILE_BYTES + 1, 0x41);
    const res = await request(app)
      .post('/api/decompress')
      .attach('file', oversized, 'huge.hlz');

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('TOO_LARGE');
  });

  it('returns 422 INVALID_ARCHIVE for truncated or non-ZPCM data', async () => {
    const app = await createApp({ isProduction: true });

    const shortRes = await request(app)
      .post('/api/decompress')
      .attach('file', Buffer.from('ZPCM', 'ascii'), 'short.hlz');
    expect(shortRes.status).toBe(422);
    expect(shortRes.body.error.code).toBe('INVALID_ARCHIVE');

    const badMagic = await request(app)
      .post('/api/decompress')
      .attach('file', Buffer.from('NOTZPCMDATA1234', 'ascii'), 'bad.hlz');
    expect(badMagic.status).toBe(422);
    expect(badMagic.body.error.code).toBe('INVALID_ARCHIVE');
  });

  it('returns 422 INVALID_ARCHIVE when ZPCM header declares > 25 MB', async () => {
    const app = await createApp({ isProduction: true });
    const forged = Buffer.alloc(16);
    forged.write('ZPCM', 0, 'ascii');
    forged[4] = 1; // Huffman
    forged.writeUInt32BE(MAX_FILE_BYTES + 1024, 5); // > 25 MB forged header size

    const res = await request(app)
      .post('/api/decompress')
      .attach('file', forged, 'forged.huff');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_ARCHIVE');
  });

  it('returns 422 INVALID_ARCHIVE when archive restores non-UTF-8 bytes', async () => {
    const app = await createApp({ isProduction: true });
    const tp = await createTextPress();
    const nonUtf8 = Buffer.from([0xff, 0xfe, 0x00, 0x80, 0x99, 0xaa].flatMap((b) => Array(30).fill(b)));
    const archive = Buffer.from(tp.compress(nonUtf8, '.huff').data);

    const res = await request(app)
      .post('/api/decompress')
      .attach('file', archive, 'binary.huff');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_ARCHIVE');
  });

  it.each(['huff', 'lz78', 'hlz'])(
    'round-trips ~100 KB ASCII, Hindi, emoji, and CRLF via /api/compress then /api/decompress (%s)',
    async (format) => {
      const app = await createApp({ isProduction: true });
      const sample = Buffer.from(
        'Textpress round-trip — हिंदी पाठ, emojis 😀🎉, CRLF!\r\n'.repeat(2000),
        'utf8'
      );
      expect(sample.byteLength).toBeGreaterThan(100_000);

      const compressRes = await request(app)
        .post('/api/compress')
        .attach('file', sample, 'sample.txt')
        .field('format', format)
        .buffer(true)
        .parse(binaryParser);

      expect(compressRes.status).toBe(200);
      expect(compressRes.body.byteLength).toBeLessThan(sample.byteLength);

      const decompressRes = await request(app)
        .post('/api/decompress')
        .attach('file', compressRes.body, `sample.txt.${format}`)
        .buffer(true)
        .parse(binaryParser);

      expect(decompressRes.status).toBe(200);
      expect(decompressRes.headers['content-type']).toContain('application/octet-stream');
      expect(decompressRes.headers['x-algorithm']).toBe(compressRes.headers['x-algorithm']);
      expect(Number(decompressRes.headers['x-input-bytes'])).toBe(compressRes.body.byteLength);
      expect(Number(decompressRes.headers['x-output-bytes'])).toBe(sample.byteLength);
      expect(Number(decompressRes.headers['x-duration-ms'])).toBeGreaterThanOrEqual(1);
      expect(Buffer.compare(sample, decompressRes.body)).toBe(0);
    }
  );
});
