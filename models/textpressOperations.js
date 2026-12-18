import { isUtf8 } from 'node:buffer';
import { ApiError } from './errors.js';

export const MAX_FILE_BYTES = 25 * 1024 * 1024; // 26,214,400 bytes

const ZPCM_MAGIC = Buffer.from('ZPCM', 'ascii');
const VALID_ALGORITHM_IDS = new Set([1, 2, 3]);

export const FORMAT_MAP = {
  huff: '.huff',
  lz78: '.lz78',
  hlz: '.hlz',
};

export function normalizeFormat(format) {
  if (typeof format !== 'string') {
    return null;
  }
  return FORMAT_MAP[format] ?? null;
}

/**
 * Parses and validates the 9-byte ZPCM header before running WASM decompression.
 */
export function parseZpcmHeader(buffer) {
  if (buffer.byteLength < 9 || !buffer.subarray(0, 4).equals(ZPCM_MAGIC)) {
    throw new ApiError(422, 'INVALID_ARCHIVE', 'Not a valid Textpress ZPCM archive.');
  }

  const algorithmId = buffer[4];
  if (!VALID_ALGORITHM_IDS.has(algorithmId)) {
    throw new ApiError(422, 'INVALID_ARCHIVE', 'Archive specifies an unknown algorithm.');
  }

  const originalSize = buffer.readUInt32BE(5);
  if (originalSize === 0 || originalSize > MAX_FILE_BYTES) {
    throw new ApiError(
      422,
      'INVALID_ARCHIVE',
      'Archive header declares an invalid or oversized original length.'
    );
  }

  return { algorithmId, originalSize };
}

/**
 * Validates input and compresses a Buffer using the provided TextPress instance.
 * Enforces UTF-8, negative-ratio rejection (before verification), and byte-for-byte round-trip verification.
 */
export function runCompressWithGuards(tp, buffer, format) {
  if (buffer.byteLength === 0) {
    throw new ApiError(400, 'EMPTY_FILE', 'Uploaded file is empty.');
  }

  if (buffer.byteLength > MAX_FILE_BYTES) {
    throw new ApiError(413, 'TOO_LARGE', 'File exceeds the 25 MB limit.');
  }

  const extension = normalizeFormat(format);
  if (!extension) {
    throw new ApiError(400, 'BAD_FORMAT', 'Format must be one of: huff, lz78, hlz.');
  }

  if (!isUtf8(buffer)) {
    throw new ApiError(422, 'NOT_UTF8', 'Input file must be valid UTF-8 text.');
  }

  const startedAt = performance.now();
  const out = tp.compress(buffer, extension);

  if (out.compressedSize > out.originalSize) {
    throw new ApiError(
      422,
      'NEGATIVE-RATIO',
      'This format would make your file larger.'
    );
  }

  const restored = tp.decompress(out.data);
  const restoredBuffer = Buffer.from(restored.data);
  if (
    restored.restoredSize !== out.originalSize ||
    Buffer.compare(buffer, restoredBuffer) !== 0
  ) {
    throw new ApiError(
      422,
      'VERIFY_FAILED',
      'Compressed output failed round-trip verification.'
    );
  }

  const durationMs = Math.max(1, Math.round(performance.now() - startedAt));

  return {
    data: Buffer.from(out.data),
    algorithm: out.algorithm,
    inputBytes: out.originalSize,
    outputBytes: out.compressedSize,
    durationMs,
  };
}

/**
 * Validates a ZPCM archive, decompresses it, and enforces size/UTF-8 guards.
 */
export function runDecompressWithGuards(tp, buffer) {
  if (buffer.byteLength === 0) {
    throw new ApiError(400, 'EMPTY_FILE', 'Uploaded file is empty.');
  }

  if (buffer.byteLength > MAX_FILE_BYTES) {
    throw new ApiError(413, 'TOO_LARGE', 'File exceeds the 25 MB limit.');
  }

  const header = parseZpcmHeader(buffer);
  const startedAt = performance.now();

  let out;
  try {
    out = tp.decompress(buffer);
  } catch {
    throw new ApiError(
      422,
      'INVALID_ARCHIVE',
      'Archive could not be decompressed. It may be corrupted.'
    );
  }

  if (
    out.restoredSize !== header.originalSize ||
    out.restoredSize !== out.originalSize ||
    out.restoredSize > MAX_FILE_BYTES
  ) {
    throw new ApiError(
      422,
      'INVALID_ARCHIVE',
      'Decompressed size does not match the archive header or exceeds 25 MB.'
    );
  }

  const restoredBuffer = Buffer.from(out.data);
  if (!isUtf8(restoredBuffer)) {
    throw new ApiError(
      422,
      'INVALID_ARCHIVE',
      'Decompressed output is not valid UTF-8 text.'
    );
  }

  const durationMs = Math.max(1, Math.round(performance.now() - startedAt));

  return {
    data: restoredBuffer,
    algorithm: out.algorithm,
    inputBytes: buffer.byteLength,
    outputBytes: out.restoredSize,
    durationMs,
  };
}
