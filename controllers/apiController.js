import multer from 'multer';
import {
  compressBuffer,
  decompressBuffer,
  normalizeFormat,
} from '../models/compressionModel.js';
import { ApiError } from '../models/errors.js';

function sendBinaryResult(res, result) {
  res.set({
    'X-Algorithm': result.algorithm,
    'X-Input-Bytes': String(result.inputBytes),
    'X-Output-Bytes': String(result.outputBytes),
    'X-Duration-Ms': String(result.durationMs),
  });
  res.status(200).type('application/octet-stream').send(result.data);
}

function requireUploadedBuffer(req) {
  if (!req.file) {
    throw new ApiError(400, 'NO_FILE', 'No file was uploaded under field "file".');
  }
  if (req.file.buffer.byteLength === 0) {
    throw new ApiError(400, 'EMPTY_FILE', 'Uploaded file is empty.');
  }
  return req.file.buffer;
}

async function safeRecordStat(req, payload) {
  const recorder = req.app.locals.statsRecorder;
  if (!recorder) {
    return;
  }
  try {
    await recorder.recordOperation(payload);
  } catch {
    // Database failures must never fail user compression/decompression requests.
  }
}

/**
 * Returns server health status.
 */
export function getHealth(req, res) {
  res.status(200).json({ ok: true });
}

/**
 * Compresses an uploaded in-memory file using the requested format.
 */
export async function postCompress(req, res) {
  const startedAt = performance.now();
  const rawFormat =
    req.body?.format === undefined || req.body.format === '' ? 'hlz' : req.body.format;
  const inputBytes = req.file?.buffer?.byteLength ?? 0;

  try {
    const buffer = requireUploadedBuffer(req);
    if (!normalizeFormat(rawFormat)) {
      throw new ApiError(400, 'BAD_FORMAT', 'Format must be one of: huff, lz78, hlz.');
    }

    const result = await compressBuffer(buffer, rawFormat, req.app.locals.workerRunner);
    await safeRecordStat(req, {
      kind: 'COMPRESS',
      format: rawFormat,
      inputBytes: result.inputBytes,
      outputBytes: result.outputBytes,
      durationMs: result.durationMs,
      success: true,
      errorCode: null,
    });
    sendBinaryResult(res, result);
  } catch (err) {
    if (req.file) {
      await safeRecordStat(req, {
        kind: 'COMPRESS',
        format: normalizeFormat(rawFormat) ? rawFormat : null,
        inputBytes,
        outputBytes: null,
        durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
        success: false,
        errorCode: typeof err?.code === 'string' ? err.code : 'INTERNAL_ERROR',
      });
    }
    throw err;
  }
}

/**
 * Decompresses an uploaded ZPCM archive back into UTF-8 text.
 */
export async function postDecompress(req, res) {
  const startedAt = performance.now();
  const inputBytes = req.file?.buffer?.byteLength ?? 0;

  try {
    const buffer = requireUploadedBuffer(req);
    const result = await decompressBuffer(buffer, req.app.locals.workerRunner);
    await safeRecordStat(req, {
      kind: 'DECOMPRESS',
      format: result.algorithm,
      inputBytes: result.inputBytes,
      outputBytes: result.outputBytes,
      durationMs: result.durationMs,
      success: true,
      errorCode: null,
    });
    sendBinaryResult(res, result);
  } catch (err) {
    if (req.file) {
      await safeRecordStat(req, {
        kind: 'DECOMPRESS',
        format: null,
        inputBytes,
        outputBytes: null,
        durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
        success: false,
        errorCode: typeof err?.code === 'string' ? err.code : 'INTERNAL_ERROR',
      });
    }
    throw err;
  }
}

/**
 * Normalizes API errors into `{ error: { code, message } }` JSON responses.
 */
export function apiErrorHandler(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: {
          code: 'TOO_LARGE',
          message: 'File exceeds the 25 MB upload limit.',
        },
      });
      return;
    }

    res.status(400).json({
      error: {
        code: err.code === 'LIMIT_UNEXPECTED_FILE' ? 'NO_FILE' : 'BAD_REQUEST',
        message: err.message,
      },
    });
    return;
  }

  if (err instanceof ApiError || (typeof err?.status === 'number' && typeof err?.code === 'string')) {
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
      },
    });
    return;
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
    },
  });
}
