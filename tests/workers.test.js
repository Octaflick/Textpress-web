import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { parseWorkerCount } from '../workers/workerRunner.js';

const tempFiles = [];

async function makeTempWorkerScript(source) {
  const filePath = path.join(
    os.tmpdir(),
    `textpress-test-worker-${Date.now()}-${Math.random().toString(16).slice(2)}.mjs`
  );
  await fs.writeFile(filePath, source, 'utf8');
  tempFiles.push(filePath);
  return filePath;
}

afterAll(async () => {
  await Promise.all(tempFiles.map((filePath) => fs.unlink(filePath).catch(() => {})));
});

describe('Step 8: Worker concurrency, health non-blocking, and timeouts', () => {
  it('validates WORKER_COUNT and rejects invalid values', () => {
    expect(parseWorkerCount(undefined)).toBe(2);
    expect(parseWorkerCount('')).toBe(2);
    expect(parseWorkerCount('1')).toBe(1);
    expect(parseWorkerCount('4')).toBe(4);

    expect(() => parseWorkerCount('0')).toThrow();
    expect(() => parseWorkerCount('-2')).toThrow();
    expect(() => parseWorkerCount('1.5')).toThrow();
    expect(() => parseWorkerCount('two')).toThrow();
  });

  it('refuses to start createApp when WORKER_COUNT is invalid', async () => {
    await expect(createApp({ isProduction: true, workerCount: '0' })).rejects.toThrow();
    await expect(createApp({ isProduction: true, workerCount: 'abc' })).rejects.toThrow();
  });

  it('answers /api/health while a worker is busy and returns 503 BUSY when at capacity', async () => {
    const slowWorker = await makeTempWorkerScript(`
      import { parentPort } from 'node:worker_threads';
      setTimeout(() => {
        parentPort.postMessage({
          ok: true,
          result: {
            data: new Uint8Array([0x5a, 0x50, 0x43, 0x4d, 1, 0, 0, 0, 5, 42]),
            algorithm: 'Huffman',
            originalSize: 5,
            compressedSize: 10,
            durationMs: 120,
          },
        });
      }, 140);
    `);

    const app = await createApp({
      isProduction: true,
      workerCount: 1,
      workerScriptPath: slowWorker,
    });

    const sample = Buffer.from('hello world '.repeat(20), 'utf8');

    const firstPromise = request(app)
      .post('/api/compress')
      .attach('file', sample, 'first.txt')
      .field('format', 'huff')
      .then((res) => res);

    // Allow first request to reach worker slot before checking health & second request
    await new Promise((r) => setTimeout(r, 40));

    const healthStart = Date.now();
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body).toEqual({ ok: true });
    expect(Date.now() - healthStart).toBeLessThan(100);

    const secondRes = await request(app)
      .post('/api/compress')
      .attach('file', sample, 'second.txt')
      .field('format', 'huff');
    expect(secondRes.status).toBe(503);
    expect(secondRes.body.error.code).toBe('BUSY');

    const firstRes = await firstPromise;
    expect(firstRes.status).toBe(200);

    // Slot is released after the first job ends
    const thirdRes = await request(app)
      .post('/api/compress')
      .attach('file', sample, 'third.txt')
      .field('format', 'huff');
    expect(thirdRes.status).toBe(200);
  });

  it('terminates a stalled worker after timeout and returns 504 TIMEOUT', async () => {
    const hangingWorker = await makeTempWorkerScript(`
      setInterval(() => {}, 1000);
    `);

    const app = await createApp({
      isProduction: true,
      workerCount: 1,
      workerTimeoutMs: 70,
      workerScriptPath: hangingWorker,
    });

    const sample = Buffer.from('stalled '.repeat(20), 'utf8');
    const res = await request(app)
      .post('/api/compress')
      .attach('file', sample, 'stall.txt')
      .field('format', 'hlz');

    expect(res.status).toBe(504);
    expect(res.body.error.code).toBe('TIMEOUT');
    expect(app.locals.workerRunner.activeCount).toBe(0);
  });

  it('ignores non-protocol worker messages such as Node --watch watch:import notifications', async () => {
    const watchLikeWorker = await makeTempWorkerScript(`
      import { parentPort } from 'node:worker_threads';
      parentPort.postMessage({ 'watch:import': ['file:///example.js'] });
      parentPort.postMessage({ 'watch:require': ['textpress-wasm'] });
      setTimeout(() => {
        parentPort.postMessage({
          ok: true,
          result: {
            data: new Uint8Array([0x5a, 0x50, 0x43, 0x4d, 1, 0, 0, 0, 5, 42]),
            algorithm: 'Huffman',
            inputBytes: 5,
            outputBytes: 10,
            durationMs: 12,
          },
        });
      }, 20);
    `);

    const app = await createApp({
      isProduction: true,
      workerCount: 1,
      workerScriptPath: watchLikeWorker,
    });

    const sample = Buffer.from('hello world '.repeat(20), 'utf8');
    const res = await request(app)
      .post('/api/compress')
      .attach('file', sample, 'watch-test.txt')
      .field('format', 'huff');

    expect(res.status).toBe(200);
    expect(res.headers['x-algorithm']).toBe('Huffman');
    expect(app.locals.workerRunner.activeCount).toBe(0);
  });
});
