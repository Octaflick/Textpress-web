import { describe, expect, it } from 'vitest';
import request from 'supertest';
import textpress from 'textpress-wasm';
import { createApp } from '../app.js';
import { MAX_FILE_BYTES, runCompressWithGuards } from '../models/textpressOperations.js';

const { createTextPress } = textpress;

function binaryParser(res, callback) {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

describe('Step 7: Compress API & guards', () => {
  it('GET /api/health returns { ok: true }', async () => {
    const app = await createApp({ isProduction: true });
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('returns 400 NO_FILE when no file is uploaded', async () => {
    const app = await createApp({ isProduction: true });
    const res = await request(app).post('/api/compress').field('format', 'hlz');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_FILE');
  });

  it('returns 400 EMPTY_FILE for a 0-byte file', async () => {
    const app = await createApp({ isProduction: true });
    const res = await request(app)
      .post('/api/compress')
      .attach('file', Buffer.alloc(0), 'empty.txt')
      .field('format', 'hlz');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('EMPTY_FILE');
  });

  it('returns 400 BAD_FORMAT for an unsupported format', async () => {
    const app = await createApp({ isProduction: true });
    const res = await request(app)
      .post('/api/compress')
      .attach('file', Buffer.from('hello '.repeat(100), 'utf8'), 'sample.txt')
      .field('format', 'zip');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_FORMAT');
  });

  it('returns 413 TOO_LARGE when upload exceeds 25 MB', async () => {
    const app = await createApp({ isProduction: true });
    const oversized = Buffer.alloc(MAX_FILE_BYTES + 1, 0x61);
    const res = await request(app)
      .post('/api/compress')
      .attach('file', oversized, 'huge.txt')
      .field('format', 'huff');

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('TOO_LARGE');
  });

  it('returns 422 NOT_UTF8 for invalid UTF-8 bytes', async () => {
    const app = await createApp({ isProduction: true });
    const badUtf8 = Buffer.from([0xff, 0xfe, 0x00, 0x80, 0x99, 0xaa]);
    const res = await request(app)
      .post('/api/compress')
      .attach('file', badUtf8, 'binary.bin')
      .field('format', 'hlz');

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('NOT_UTF8');
  });

  it('returns 422 NEGATIVE-RATIO when compressed output is larger than input', async () => {
    const app = await createApp({ isProduction: true });
    const tiny = Buffer.from('hi', 'utf8');
    const res = await request(app)
      .post('/api/compress')
      .attach('file', tiny, 'tiny.txt')
      .field('format', 'huff');

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('NEGATIVE-RATIO');
  });

  it('throws 422 VERIFY_FAILED when round-trip decompression mismatches', () => {
    const fakeTp = {
      compress(buf) {
        return {
          data: new Uint8Array([0x5a, 0x50, 0x43, 0x4d, 1, 0, 0, 0, 10, 1]),
          algorithm: 'Huffman',
          originalSize: buf.byteLength,
          compressedSize: 10,
        };
      },
      decompress() {
        return {
          data: new Uint8Array(Buffer.from('corrupted!!', 'utf8')),
          algorithm: 'Huffman',
          originalSize: 11,
          restoredSize: 11,
        };
      },
    };

    expect(() =>
      runCompressWithGuards(fakeTp, Buffer.from('hello world!', 'utf8'), 'huff')
    ).toThrowError(
      expect.objectContaining({ status: 422, code: 'VERIFY_FAILED' })
    );
  });

  it.each(['huff', 'lz78', 'hlz'])(
    'compresses and round-trips ASCII, Hindi, emoji, and CRLF with format=%s',
    async (format) => {
      const app = await createApp({ isProduction: true });
      const sample = Buffer.from(
        'Line with ASCII, हिंदी पाठ, and emoji 😀!\r\n'.repeat(2500),
        'utf8'
      );
      const res = await request(app)
        .post('/api/compress')
        .attach('file', sample, 'notes.md')
        .field('format', format)
        .buffer(true)
        .parse(binaryParser);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/octet-stream');
      expect(res.headers['x-algorithm']).toBeTruthy();
      expect(Number(res.headers['x-input-bytes'])).toBe(sample.byteLength);
      expect(Number(res.headers['x-output-bytes'])).toBe(res.body.byteLength);
      expect(Number(res.headers['x-duration-ms'])).toBeGreaterThanOrEqual(1);
      expect(res.body.byteLength).toBeLessThan(sample.byteLength);

      const tp = await createTextPress();
      const restored = tp.decompress(res.body);
      expect(Buffer.compare(sample, Buffer.from(restored.data))).toBe(0);
    }
  );
});
