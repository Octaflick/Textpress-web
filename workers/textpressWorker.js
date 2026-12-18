import { parentPort, workerData } from 'node:worker_threads';
import textpress from 'textpress-wasm';
import {
  runCompressWithGuards,
  runDecompressWithGuards,
} from '../models/textpressOperations.js';

const { createTextPress } = textpress;

async function main() {
  const tp = await createTextPress();
  const inputBuffer = Buffer.from(workerData.buffer);

  let result;
  if (workerData.kind === 'compress') {
    result = runCompressWithGuards(tp, inputBuffer, workerData.format);
  } else if (workerData.kind === 'decompress') {
    result = runDecompressWithGuards(tp, inputBuffer);
  } else {
    throw new Error(`Unsupported worker job kind: ${workerData.kind}`);
  }

  parentPort.postMessage({
    ok: true,
    result: {
      ...result,
      data: new Uint8Array(result.data),
    },
  });
}

main().catch((err) => {
  parentPort.postMessage({
    ok: false,
    error: {
      status: typeof err?.status === 'number' ? err.status : 500,
      code: typeof err?.code === 'string' ? err.code : 'INTERNAL_ERROR',
      message: err?.message || 'Worker processing failed.',
    },
  });
});
