import textpress from 'textpress-wasm';

const { createTextPress } = textpress;

const FORMAT_MAP = {
  huff: '.huff',
  lz78: '.lz78',
  hlz: '.hlz',
};

let textPressPromise = null;

function getTextPress() {
  if (!textPressPromise) {
    textPressPromise = createTextPress().catch((err) => {
      textPressPromise = null;
      throw err;
    });
  }
  return textPressPromise;
}

export function normalizeFormat(format) {
  return FORMAT_MAP[format] ?? null;
}

/**
 * Compresses an in-memory Buffer on the main thread using textpress-wasm.
 * Workers and compression guards are added in subsequent build steps.
 */
export async function compressBuffer(buffer, format) {
  const extension = normalizeFormat(format);
  if (!extension) {
    throw new TypeError(`Unsupported format: ${format}`);
  }

  const tp = await getTextPress();
  const startedAt = performance.now();
  const out = tp.compress(buffer, extension);
  const durationMs = Math.max(1, Math.round(performance.now() - startedAt));

  return {
    data: Buffer.from(out.data),
    algorithm: out.algorithm,
    originalSize: out.originalSize,
    compressedSize: out.compressedSize,
    durationMs,
  };
}
