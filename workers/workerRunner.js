import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { ApiError } from '../models/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_WORKER_SCRIPT = path.join(__dirname, 'textpressWorker.js');
const DEFAULT_TIMEOUT_MS = 90_000;

/**
 * Validates WORKER_COUNT from env (default 2). Refuses non-positive or fractional values.
 */
export function parseWorkerCount(rawValue = process.env.WORKER_COUNT) {
  if (rawValue === undefined || String(rawValue).trim() === '') {
    return 2;
  }

  const trimmed = String(rawValue).trim();
  if (!/^[1-9]\d*$/.test(trimmed)) {
    throw new Error(`Invalid WORKER_COUNT "${rawValue}": must be a positive whole number.`);
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(`Invalid WORKER_COUNT "${rawValue}": must be a positive whole number.`);
  }

  return parsed;
}

/**
 * Creates a bounded per-job worker runner (no pool or queue; one worker per job).
 */
export function createWorkerRunner({
  maxWorkers = parseWorkerCount(),
  timeoutMs = DEFAULT_TIMEOUT_MS,
  workerScriptPath = DEFAULT_WORKER_SCRIPT,
} = {}) {
  let activeCount = 0;

  return {
    get maxWorkers() {
      return maxWorkers;
    },
    get activeCount() {
      return activeCount;
    },
    run(jobData) {
      if (activeCount >= maxWorkers) {
        return Promise.reject(
          new ApiError(
            503,
            'BUSY',
            'The server is currently at capacity processing other files. Please try again shortly.'
          )
        );
      }

      activeCount += 1;

      return new Promise((resolve, reject) => {
        const worker = new Worker(workerScriptPath, {
          workerData: {
            ...jobData,
            buffer: new Uint8Array(jobData.buffer),
          },
        });

        let settled = false;
        let timeoutId = null;

        async function settle(callback) {
          if (settled) {
            return;
          }
          settled = true;
          if (timeoutId !== null) {
            clearTimeout(timeoutId);
          }
          activeCount = Math.max(0, activeCount - 1);
          try {
            await worker.terminate();
          } catch {
            // Worker may already have exited cleanly.
          }
          callback();
        }

        timeoutId = setTimeout(() => {
          settle(() =>
            reject(
              new ApiError(
                504,
                'TIMEOUT',
                'Processing exceeded the 90-second time limit and was cancelled.'
              )
            )
          );
        }, timeoutMs);

        worker.on('message', (msg) => {
          // Node --watch emits internal messages (e.g. `{ 'watch:import': [...] }`) on parentPort.
          if (!msg || typeof msg.ok !== 'boolean') {
            return;
          }

          if (msg.ok) {
            settle(() =>
              resolve({
                ...msg.result,
                data: Buffer.from(msg.result.data),
              })
            );
            return;
          }

          const err = msg.error ?? {};
          settle(() =>
            reject(
              new ApiError(
                err.status || 500,
                err.code || 'INTERNAL_ERROR',
                err.message || 'Processing failed.'
              )
            )
          );
        });

        worker.on('error', () => {
          settle(() =>
            reject(new ApiError(500, 'WORKER_ERROR', 'Worker thread encountered an error.'))
          );
        });

        worker.on('exit', (code) => {
          if (!settled) {
            settle(() =>
              reject(
                new ApiError(
                  500,
                  'WORKER_ERROR',
                  `Worker thread exited unexpectedly (code ${code}).`
                )
              )
            );
          }
        });
      });
    },
  };
}
