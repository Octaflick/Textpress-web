import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { createStatsRecorder, toPrismaFormat } from '../models/statsModel.js';

function binaryParser(res, callback) {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

describe('Step 11: Usage stats (Prisma Operation logging & DB failure resilience)', () => {
  it('maps format strings and algorithm headers to Prisma Format enum', () => {
    expect(toPrismaFormat('huff')).toBe('HUFF');
    expect(toPrismaFormat('Huffman')).toBe('HUFF');
    expect(toPrismaFormat('lz78')).toBe('LZ78');
    expect(toPrismaFormat('LZ78')).toBe('LZ78');
    expect(toPrismaFormat('hlz')).toBe('HLZ');
    expect(toPrismaFormat('Huffman-LZ78 Hybrid')).toBe('HLZ');
    expect(toPrismaFormat('unknown')).toBeNull();
  });

  it('skips DB writes cleanly when DATABASE_URL is not configured', async () => {
    const recorder = createStatsRecorder({ databaseUrl: '' });
    const res = await recorder.recordOperation({
      kind: 'COMPRESS',
      format: 'hlz',
      inputBytes: 100,
      outputBytes: 50,
      durationMs: 5,
      success: true,
    });
    expect(res).toEqual({ recorded: false });
  });

  it('records one row per compress/decompress job (success and error) without filenames or IPs', async () => {
    const rows = [];
    const mockClient = {
      operation: {
        create: vi.fn(async ({ data }) => {
          rows.push(data);
          return { id: rows.length, ...data };
        }),
      },
    };
    const statsRecorder = createStatsRecorder({ client: mockClient });
    const app = await createApp({ isProduction: true, statsRecorder });

    const sample = Buffer.from('Stats test sample line! '.repeat(200), 'utf8');
    const compRes = await request(app)
      .post('/api/compress')
      .attach('file', sample, 'secret-filename.txt')
      .field('format', 'hlz')
      .buffer(true)
      .parse(binaryParser);
    expect(compRes.status).toBe(200);

    const decompRes = await request(app)
      .post('/api/decompress')
      .attach('file', compRes.body, 'secret-filename.txt.hlz')
      .buffer(true)
      .parse(binaryParser);
    expect(decompRes.status).toBe(200);

    const badUtf8Res = await request(app)
      .post('/api/compress')
      .attach('file', Buffer.from([0xff, 0xfe, 0x00]), 'secret-bad.bin')
      .field('format', 'huff');
    expect(badUtf8Res.status).toBe(422);

    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      kind: 'COMPRESS',
      format: 'HLZ',
      inputBytes: sample.byteLength,
      outputBytes: compRes.body.byteLength,
      success: true,
      errorCode: null,
    });
    expect(rows[1]).toMatchObject({
      kind: 'DECOMPRESS',
      format: 'HLZ',
      inputBytes: compRes.body.byteLength,
      outputBytes: sample.byteLength,
      success: true,
      errorCode: null,
    });
    expect(rows[2]).toMatchObject({
      kind: 'COMPRESS',
      format: 'HUFF',
      inputBytes: 3,
      outputBytes: null,
      success: false,
      errorCode: 'NOT_UTF8',
    });

    const serialized = JSON.stringify(rows);
    expect(serialized).not.toContain('secret-filename');
    expect(serialized).not.toContain('secret-bad');
    expect(serialized).not.toContain('Stats test sample');
  });

  it('never fails compression or decompression when the database fails or is stopped', async () => {
    const failingClient = {
      operation: {
        create: vi.fn(async () => {
          throw new Error('ECONNREFUSED 127.0.0.1:5432');
        }),
      },
    };
    const statsRecorder = createStatsRecorder({ client: failingClient });
    const app = await createApp({ isProduction: true, statsRecorder });

    const sample = Buffer.from('Works without Postgres! '.repeat(200), 'utf8');
    const compRes = await request(app)
      .post('/api/compress')
      .attach('file', sample, 'notes.txt')
      .field('format', 'huff')
      .buffer(true)
      .parse(binaryParser);
    expect(compRes.status).toBe(200);

    const decompRes = await request(app)
      .post('/api/decompress')
      .attach('file', compRes.body, 'notes.txt.huff')
      .buffer(true)
      .parse(binaryParser);
    expect(decompRes.status).toBe(200);
    expect(Buffer.compare(sample, decompRes.body)).toBe(0);
    expect(failingClient.operation.create).toHaveBeenCalledTimes(2);
  });
});
