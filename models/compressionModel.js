import { normalizeFormat } from './textpressOperations.js';

export { normalizeFormat };

/**
 * Compresses an in-memory Buffer inside an isolated per-job worker thread.
 */
export function compressBuffer(buffer, format, workerRunner) {
  return workerRunner.run({
    kind: 'compress',
    buffer,
    format,
  });
}

/**
 * Decompresses an in-memory ZPCM archive inside an isolated per-job worker thread.
 */
export function decompressBuffer(buffer, workerRunner) {
  return workerRunner.run({
    kind: 'decompress',
    buffer,
  });
}
